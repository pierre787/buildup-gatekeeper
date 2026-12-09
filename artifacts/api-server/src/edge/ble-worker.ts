import { execFile } from "node:child_process";
import mqtt from "mqtt";
import { and, eq } from "drizzle-orm";
import { db, credentials, gateways, presenceEvents, sites, workerPresence } from "@workspace/db";
import {
  extractGatewayMacFromTopic,
  normalizeMinewG1Payload,
} from "../lib/gatekeeper/ble-decoder";

const MQTT_URL = process.env.MQTT_URL || "mqtt://127.0.0.1:1883";
const MQTT_USER = process.env.MQTT_USER || "";
const MQTT_PASS = process.env.MQTT_PASS || "";
const MQTT_TOPIC = process.env.MQTT_TOPIC || "#";

// Verified Pi 5 4-channel Relay HAT (Active-LOW: dl = ON/GREEN, dh = OFF/RED on NC)
const RELAY_IN_GPIO = Number(process.env.RELAY_IN_GPIO || 26); // CH1 = Entrée (G1 -> G2)
const RELAY_OUT_GPIO = Number(process.env.RELAY_OUT_GPIO || 19); // CH2 = Sortie (G2 -> G1)
const RELAY_DRY_RUN = process.env.RELAY_DRY_RUN === "true";

const TRANSITION_WINDOW_MS = Number(process.env.BLE_TRANSITION_WINDOW_MS || 12_000);
const TOKEN_DEBOUNCE_MS = Number(process.env.BLE_TOKEN_DEBOUNCE_MS || 4_000);

type GatewayCache = {
  id: string;
  siteId: string;
  mac: string;
  name: string;
  role: "OUTSIDE" | "INSIDE" | "TEST_ONLY";
};

type SiteSettingsCache = {
  id: string;
  code: string;
  greenLightResetSeconds: number;
  lowBatteryAlarmPercent: number;
};

type CredentialCache = {
  id: string;
  siteId: string;
  workerId: string;
  identifier: string;
};

const gatewayByMac = new Map<string, GatewayCache>();
const siteById = new Map<string, SiteSettingsCache>();
const bleCredBySiteAndMac = new Map<string, CredentialCache>();

// Last seen zone per (siteId:tokenMac)
const lastZoneByToken = new Map<string, { role: "OUTSIDE" | "INSIDE"; ts: number }>();
const lastPassageByToken = new Map<string, number>();

// Multi-passenger 1st-token latch: while any relay is latched GREEN, additional passengers
// still update workerPresence in PostgreSQL without re-triggering or mixing Relay 1 / Relay 2.
let relayLatchedUntil = 0;

function runPinctrl(gpio: number, active: boolean): Promise<void> {
  if (RELAY_DRY_RUN) {
    console.log(`[relay:dry-run] GPIO ${gpio} -> ${active ? "GREEN (ON/dl)" : "RED (OFF/dh)"}`);
    return Promise.resolve();
  }
  const mode = active ? "dl" : "dh";
  return new Promise((resolve) => {
    execFile("pinctrl", ["set", String(gpio), "op", mode], (err) => {
      if (err) {
        console.error(`[relay] pinctrl GPIO ${gpio} (${mode}) failed:`, err.message);
      }
      resolve();
    });
  });
}

async function resetRelaysToRed(): Promise<void> {
  await Promise.all([
    runPinctrl(RELAY_IN_GPIO, false),
    runPinctrl(RELAY_OUT_GPIO, false),
  ]);
}

function triggerRelay(direction: "IN" | "OUT", greenSeconds: number, tokenMac: string): void {
  const now = Date.now();
  if (now < relayLatchedUntil) {
    console.log(`[relay] ${direction} (${tokenMac}) counted in DB; relay latch active, skipping re-trigger`);
    return;
  }
  const gpio = direction === "IN" ? RELAY_IN_GPIO : RELAY_OUT_GPIO;
  const durationMs = Math.max(1, Math.min(30, greenSeconds)) * 1000;
  relayLatchedUntil = now + durationMs;
  console.log(`[relay] ${direction} (${tokenMac}) -> GPIO ${gpio} GREEN for ${greenSeconds}s`);
  void runPinctrl(gpio, true);
  setTimeout(() => {
    void runPinctrl(gpio, false);
    console.log(`[relay] GPIO ${gpio} reset to RED`);
  }, durationMs);
}

async function refreshCache(): Promise<void> {
  try {
    const [siteRows, gwRows, credRows] = await Promise.all([
      db.select().from(sites),
      db.select().from(gateways),
      db.select().from(credentials).where(eq(credentials.kind, "BLE")),
    ]);

    siteById.clear();
    for (const s of siteRows) {
      siteById.set(s.id, {
        id: s.id,
        code: s.code,
        greenLightResetSeconds: s.greenLightResetSeconds,
        lowBatteryAlarmPercent: s.lowBatteryAlarmPercent,
      });
    }

    gatewayByMac.clear();
    for (const g of gwRows) {
      gatewayByMac.set(g.mac.toLowerCase(), {
        id: g.id,
        siteId: g.siteId,
        mac: g.mac.toLowerCase(),
        name: g.name,
        role: g.role as GatewayCache["role"],
      });
    }

    bleCredBySiteAndMac.clear();
    for (const c of credRows) {
      const normalized = c.identifier.replace(/[^a-fA-F0-9]/g, "").toLowerCase();
      bleCredBySiteAndMac.set(`${c.siteId}:${normalized}`, {
        id: c.id,
        siteId: c.siteId,
        workerId: c.workerId,
        identifier: c.identifier,
      });
    }
  } catch (err) {
    console.error("[ble-worker] Failed to refresh PostgreSQL cache:", err);
  }
}

const lastHeartbeatWrite = new Map<string, number>();

async function touchGatewayHeartbeat(gw: GatewayCache): Promise<void> {
  const now = Date.now();
  const prev = lastHeartbeatWrite.get(gw.id) ?? 0;
  if (now - prev < 5_000) return;
  lastHeartbeatWrite.set(gw.id, now);
  try {
    await db.update(gateways).set({ lastSeenAt: new Date(now) }).where(eq(gateways.id, gw.id));
  } catch (err) {
    console.error(`[ble-worker] Heartbeat update failed for ${gw.mac}:`, err);
  }
}

async function recordPassage(
  gw: GatewayCache,
  site: SiteSettingsCache,
  tokenMac: string,
  direction: "IN" | "OUT",
  batteryPercent: number | null,
): Promise<void> {
  const cred = bleCredBySiteAndMac.get(`${gw.siteId}:${tokenMac}`);
  const lowBatteryAlarm = batteryPercent !== null && batteryPercent <= site.lowBatteryAlarmPercent;
  const now = new Date();

  try {
    await db.transaction(async (tx) => {
      await tx.insert(presenceEvents).values({
        siteId: gw.siteId,
        workerId: cred?.workerId ?? null,
        credentialId: cred?.id ?? null,
        identifier: cred?.identifier ?? tokenMac.toUpperCase(),
        source: "BLE",
        direction,
        gatewayMac: gw.mac,
        batteryPercent,
        lowBatteryAlarm,
        occurredAt: now,
      });

      if (cred) {
        await tx.insert(workerPresence).values({
          siteId: gw.siteId,
          workerId: cred.workerId,
          status: direction,
          lastSource: "BLE",
          lastDirection: direction,
          lastIdentifier: cred.identifier,
          lastBatteryPercent: batteryPercent,
          lowBatteryAlarm,
          lastEventAt: now,
          updatedAt: now,
        }).onConflictDoUpdate({
          target: [workerPresence.siteId, workerPresence.workerId],
          set: {
            status: direction,
            lastSource: "BLE",
            lastDirection: direction,
            lastIdentifier: cred.identifier,
            ...(batteryPercent !== null ? { lastBatteryPercent: batteryPercent, lowBatteryAlarm } : {}),
            lastEventAt: now,
            updatedAt: now,
          },
        });
      }
    });

    console.log(
      `[ble-worker] ${direction} site=${site.code} token=${tokenMac} worker=${cred ? cred.workerId : "UNASSIGNED"} bat=${batteryPercent ?? "?"}% alarm=${lowBatteryAlarm}`,
    );

    if (cred) {
      triggerRelay(direction, site.greenLightResetSeconds, tokenMac);
    }
  } catch (err) {
    console.error(`[ble-worker] Failed to persist passage for ${tokenMac}:`, err);
  }
}

async function handleMqttMessage(topic: string, payloadBuf: Buffer): Promise<void> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payloadBuf.toString("utf8"));
  } catch {
    return;
  }

  const topicMac = extractGatewayMacFromTopic(topic);
  let headerMac: string | null = null;
  if (Array.isArray(parsed)) {
    const gwEntry = parsed.find((x) => x && typeof x === "object" && (x as Record<string, unknown>).type === "Gateway") as Record<string, unknown> | undefined;
    if (gwEntry && typeof gwEntry.mac === "string") headerMac = gwEntry.mac;
  }
  const gwMac = (headerMac || topicMac || "").replace(/[^a-fA-F0-9]/g, "").toLowerCase();
  if (!gwMac) return;

  const gw = gatewayByMac.get(gwMac);
  if (!gw) return;

  void touchGatewayHeartbeat(gw);
  const site = siteById.get(gw.siteId);
  if (!site) return;

  const observations = normalizeMinewG1Payload(parsed, {
    gatewayCode: gw.mac,
    topic,
    lowBatteryThreshold: site.lowBatteryAlarmPercent,
  });

  if (gw.role === "TEST_ONLY") {
    for (const obs of observations) {
      if (obs.battery !== null && obs.lowBatteryAlarm) {
        console.log(`[ble-worker][TEST_ONLY ${gw.name}] LOW_BATTERY token=${obs.tagMac} bat=${obs.battery}%`);
      }
    }
    return;
  }

  const now = Date.now();
  for (const obs of observations) {
    const tokenMac = obs.tagMac.replace(/[^a-fA-F0-9]/g, "").toLowerCase();
    if (tokenMac.length !== 12) continue;

    const key = `${gw.siteId}:${tokenMac}`;
    const prev = lastZoneByToken.get(key);
    lastZoneByToken.set(key, { role: gw.role, ts: now });

    if (!prev || prev.role === gw.role) continue;
    if (now - prev.ts > TRANSITION_WINDOW_MS) continue;

    const lastPass = lastPassageByToken.get(key) ?? 0;
    if (now - lastPass < TOKEN_DEBOUNCE_MS) continue;

    const direction: "IN" | "OUT" = prev.role === "OUTSIDE" && gw.role === "INSIDE" ? "IN" : "OUT";
    lastPassageByToken.set(key, now);
    await recordPassage(gw, site, tokenMac, direction, obs.battery);
  }
}

async function main(): Promise<void> {
  console.log(`[ble-worker] Starting GateKeeper Edge BLE/Relay worker (MQTT=${MQTT_URL}, topic=${MQTT_TOPIC})`);
  await resetRelaysToRed();
  await refreshCache();
  setInterval(() => void refreshCache(), 5_000);

  const client = mqtt.connect(MQTT_URL, {
    ...(MQTT_USER ? { username: MQTT_USER, password: MQTT_PASS } : {}),
    reconnectPeriod: 3_000,
  });

  client.on("connect", () => {
    console.log(`[ble-worker] Connected to Mosquitto (${MQTT_URL}), subscribing to '${MQTT_TOPIC}'`);
    client.subscribe(MQTT_TOPIC);
  });

  client.on("error", (err) => {
    console.error("[ble-worker] MQTT error:", err.message);
  });

  client.on("message", (topic, payload) => {
    void handleMqttMessage(topic, payload);
  });

  const shutdown = async () => {
    console.log("[ble-worker] Shutting down, resetting relays to RED...");
    client.end(true);
    await resetRelaysToRed();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("[ble-worker] Fatal error:", err);
  process.exit(1);
});
