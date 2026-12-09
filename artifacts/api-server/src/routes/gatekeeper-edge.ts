import { Router } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, credentials, gateways, presenceEvents, sites, workerPresence, workers } from "@workspace/db";
import { currentUser, requireUser, roles } from "../lib/gatekeeper/session";
import { HttpError, normalizeIdentifier } from "../lib/gatekeeper/domain";
import { allowSite } from "../lib/gatekeeper/registry";

const router = Router();

const GATEWAY_ONLINE_WINDOW_MS = 35_000;

function normalizeMac(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-fA-F0-9]/g, "").toLowerCase();
  if (cleaned.length !== 12) {
    throw new HttpError(400, "INVALID_MAC", "Gateway MAC must be 12 hexadecimal characters (e.g. ac233fc0e22b).");
  }
  return cleaned;
}

function parseGatewayBody(body: unknown): { mac: string; name: string; role: "OUTSIDE" | "INSIDE" | "TEST_ONLY" } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const mac = typeof b.mac === "string" ? b.mac : "";
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const role = b.role;
  if (!name || name.length > 80) throw new HttpError(400, "INVALID_NAME", "Gateway name is required (1–80 chars).");
  if (role !== "OUTSIDE" && role !== "INSIDE" && role !== "TEST_ONLY") {
    throw new HttpError(400, "INVALID_ROLE", "Gateway role must be OUTSIDE, INSIDE, or TEST_ONLY.");
  }
  return { mac: normalizeMac(mac), name, role };
}

function parseRfidScanBody(body: unknown): { identifier: string; direction: "AUTO" | "IN" | "OUT" } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const identifier = typeof b.identifier === "string" ? b.identifier.trim() : "";
  const dir = b.direction === undefined ? "AUTO" : b.direction;
  if (!identifier || identifier.length > 64) {
    throw new HttpError(400, "INVALID_IDENTIFIER", "RFID card identifier is required.");
  }
  if (dir !== "AUTO" && dir !== "IN" && dir !== "OUT") {
    throw new HttpError(400, "INVALID_DIRECTION", "Direction must be AUTO, IN, or OUT.");
  }
  return { identifier, direction: dir };
}

function formatGateway(g: typeof gateways.$inferSelect, nowMs: number) {
  const online = !!g.lastSeenAt && nowMs - g.lastSeenAt.getTime() <= GATEWAY_ONLINE_WINDOW_MS;
  return {
    id: g.id,
    siteId: g.siteId,
    mac: g.mac,
    name: g.name,
    role: g.role as "OUTSIDE" | "INSIDE" | "TEST_ONLY",
    online,
    lastSeenAt: g.lastSeenAt ? g.lastSeenAt.toISOString() : null,
  };
}

async function buildLiveSnapshot(site: typeof sites.$inferSelect, includeInternal: boolean) {
  const nowMs = Date.now();
  const [gwRows, totalRows, onSiteRows, eventRows] = await Promise.all([
    db.select().from(gateways).where(eq(gateways.siteId, site.id)).orderBy(gateways.name),
    db.select({ count: sql<number>`count(*)::int` }).from(workers).where(eq(workers.siteId, site.id)),
    db.select({
      workerId: workerPresence.workerId,
      firstName: workers.firstName,
      lastName: workers.lastName,
      employer: workers.employer,
      employeeId: workers.employeeId,
      lastSource: workerPresence.lastSource,
      lastDirection: workerPresence.lastDirection,
      lastIdentifier: workerPresence.lastIdentifier,
      lastBatteryPercent: workerPresence.lastBatteryPercent,
      lowBatteryAlarm: workerPresence.lowBatteryAlarm,
      lastEventAt: workerPresence.lastEventAt,
    })
      .from(workerPresence)
      .innerJoin(workers, eq(workers.id, workerPresence.workerId))
      .where(and(eq(workerPresence.siteId, site.id), eq(workerPresence.status, "IN")))
      .orderBy(desc(workerPresence.lastEventAt)),
    db.select({
      id: presenceEvents.id,
      workerId: presenceEvents.workerId,
      firstName: workers.firstName,
      lastName: workers.lastName,
      employer: workers.employer,
      identifier: presenceEvents.identifier,
      source: presenceEvents.source,
      direction: presenceEvents.direction,
      gatewayMac: presenceEvents.gatewayMac,
      batteryPercent: presenceEvents.batteryPercent,
      lowBatteryAlarm: presenceEvents.lowBatteryAlarm,
      occurredAt: presenceEvents.occurredAt,
    })
      .from(presenceEvents)
      .leftJoin(workers, eq(workers.id, presenceEvents.workerId))
      .where(eq(presenceEvents.siteId, site.id))
      .orderBy(desc(presenceEvents.occurredAt))
      .limit(25),
  ]);

  const formattedGateways = gwRows.map((g) => formatGateway(g, nowMs));
  const workersOnSite = onSiteRows.map((row) => ({
    workerId: row.workerId,
    firstName: row.firstName,
    lastName: row.lastName,
    employer: row.employer,
    ...(includeInternal ? { employeeId: row.employeeId, lastIdentifier: row.lastIdentifier } : {}),
    lastSource: row.lastSource,
    lastDirection: row.lastDirection,
    batteryPercent: row.lastBatteryPercent,
    lowBatteryAlarm: row.lowBatteryAlarm,
    lastEventAt: row.lastEventAt.toISOString(),
  }));

  const recentEvents = eventRows.map((ev) => ({
    id: ev.id,
    workerName: ev.firstName && ev.lastName ? `${ev.firstName} ${ev.lastName}` : "Unknown tag",
    employer: ev.employer ?? "",
    ...(includeInternal ? { identifier: ev.identifier, gatewayMac: ev.gatewayMac } : {}),
    source: ev.source,
    direction: ev.direction,
    batteryPercent: ev.batteryPercent,
    lowBatteryAlarm: ev.lowBatteryAlarm,
    occurredAt: ev.occurredAt.toISOString(),
  }));

  const lowBatteryWorkers = workersOnSite.filter((w) => w.lowBatteryAlarm);

  return {
    site: {
      id: site.id,
      code: site.code,
      name: site.name,
      timezone: site.timezone,
      greenLightResetSeconds: site.greenLightResetSeconds,
      lowBatteryAlarmPercent: site.lowBatteryAlarmPercent,
    },
    onSiteCount: workersOnSite.length,
    totalWorkers: totalRows[0]?.count ?? 0,
    lowBatteryAlarmsCount: lowBatteryWorkers.length,
    gateways: formattedGateways,
    workersOnSite,
    recentEvents,
    serverTime: new Date(nowMs).toISOString(),
  };
}

// Public read-only live TV board endpoint for the shack Windows 11 TV PC (no emergency PII, no credentials)
router.get("/tv/live", async (req, res): Promise<void> => {
  const siteCode = typeof req.query.siteCode === "string" ? req.query.siteCode.trim() : "";
  const [site] = siteCode
    ? await db.select().from(sites).where(eq(sites.code, siteCode)).limit(1)
    : await db.select().from(sites).orderBy(sites.createdAt).limit(1);
  if (!site) {
    res.json({
      site: null,
      onSiteCount: 0,
      totalWorkers: 0,
      lowBatteryAlarmsCount: 0,
      gateways: [],
      workersOnSite: [],
      recentEvents: [],
      serverTime: new Date().toISOString(),
    });
    return;
  }
  res.json(await buildLiveSnapshot(site, false));
});

router.use("/v1/sites/:siteId", requireUser);

router.get("/v1/sites/:siteId/gateways", async (req, res): Promise<void> => {
  const siteId = String(req.params.siteId);
  await allowSite(currentUser(req), siteId);
  const rows = await db.select().from(gateways).where(eq(gateways.siteId, siteId)).orderBy(gateways.name);
  const nowMs = Date.now();
  res.json(rows.map((g) => formatGateway(g, nowMs)));
});

router.post("/v1/sites/:siteId/gateways", roles("SUPER_ADMIN", "SITE_ADMIN"), async (req, res): Promise<void> => {
  const siteId = String(req.params.siteId);
  await allowSite(currentUser(req), siteId);
  const input = parseGatewayBody(req.body);
  const [saved] = await db.insert(gateways)
    .values({ siteId, mac: input.mac, name: input.name, role: input.role })
    .onConflictDoUpdate({
      target: [gateways.siteId, gateways.mac],
      set: { name: input.name, role: input.role },
    })
    .returning();
  res.status(201).json(formatGateway(saved, Date.now()));
});

router.delete("/v1/sites/:siteId/gateways/:gatewayId", roles("SUPER_ADMIN", "SITE_ADMIN"), async (req, res): Promise<void> => {
  const siteId = String(req.params.siteId);
  const gatewayId = String(req.params.gatewayId);
  await allowSite(currentUser(req), siteId);
  await db.delete(gateways).where(and(eq(gateways.id, gatewayId), eq(gateways.siteId, siteId)));
  res.sendStatus(204);
});

router.get("/v1/sites/:siteId/live", async (req, res): Promise<void> => {
  const siteId = String(req.params.siteId);
  await allowSite(currentUser(req), siteId);
  const [site] = await db.select().from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) throw new HttpError(404, "SITE_NOT_FOUND", "Site not found.");
  res.json(await buildLiveSnapshot(site, true));
});

router.post(
  "/v1/sites/:siteId/rfid-scan",
  roles("SUPER_ADMIN", "SITE_ADMIN", "SUPERVISOR", "GATE_OPERATOR"),
  async (req, res): Promise<void> => {
    const siteId = String(req.params.siteId);
    await allowSite(currentUser(req), siteId);
    const input = parseRfidScanBody(req.body);
    // Preserve leading zeros verbatim (e.g. 10-digit 000xxxxxxx EM4100/TK4100 cards)
    const identifier = normalizeIdentifier("RFID", input.identifier);

    const [match] = await db.select({
      credential: credentials,
      worker: workers,
    })
      .from(credentials)
      .innerJoin(workers, eq(workers.id, credentials.workerId))
      .where(and(eq(credentials.siteId, siteId), eq(credentials.kind, "RFID"), eq(credentials.identifier, identifier)))
      .limit(1);

    if (!match) {
      throw new HttpError(404, "CREDENTIAL_NOT_FOUND", `No worker is assigned RFID card ${identifier} on this site.`);
    }

    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const [current] = await tx.select()
        .from(workerPresence)
        .where(and(eq(workerPresence.siteId, siteId), eq(workerPresence.workerId, match.worker.id)))
        .limit(1);

      const direction: "IN" | "OUT" = input.direction === "AUTO"
        ? (current?.status === "IN" ? "OUT" : "IN")
        : input.direction;

      const [event] = await tx.insert(presenceEvents).values({
        siteId,
        workerId: match.worker.id,
        credentialId: match.credential.id,
        identifier,
        source: "RFID",
        direction,
        occurredAt: now,
      }).returning();

      await tx.insert(workerPresence).values({
        siteId,
        workerId: match.worker.id,
        status: direction,
        lastSource: "RFID",
        lastDirection: direction,
        lastIdentifier: identifier,
        lastEventAt: now,
        updatedAt: now,
      }).onConflictDoUpdate({
        target: [workerPresence.siteId, workerPresence.workerId],
        set: {
          status: direction,
          lastSource: "RFID",
          lastDirection: direction,
          lastIdentifier: identifier,
          lastEventAt: now,
          updatedAt: now,
        },
      });

      return { event, direction };
    });

    res.status(201).json({
      eventId: result.event.id,
      direction: result.direction,
      status: result.direction,
      identifier,
      occurredAt: now.toISOString(),
      worker: {
        id: match.worker.id,
        firstName: match.worker.firstName,
        lastName: match.worker.lastName,
        employer: match.worker.employer,
        employeeId: match.worker.employeeId,
      },
    });
  },
);

export default router;
