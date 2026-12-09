export type BleTokenModel = "E8" | "P1" | "MINEW_INFO" | "IBEACON" | "UNKNOWN";

export type BleBatteryStatus = "OK" | "LOW_BATTERY" | "BATTERY_UNKNOWN";

export type BleBatterySource =
  | "pc_resi_p1"
  | "pc_resi_e8"
  | "minew_ffe1_info"
  | "gateway_json"
  | "none";

export interface DecodedRawBattery {
  tokenType: "E8" | "P1" | "MINEW_INFO";
  battery: number;
  source: "pc_resi_p1" | "pc_resi_e8" | "minew_ffe1_info";
}

export interface NormalizedBleObservation {
  tagMac: string;
  gatewayCode: string;
  rssi: number;
  observedAt: string;
  tokenType: BleTokenModel;
  frameType: string;
  battery: number | null;
  batteryStatus: BleBatteryStatus;
  lowBatteryAlarm: boolean;
  batterySource: BleBatterySource;
  rawData?: string;
  raw: Record<string, unknown>;
}

export interface NormalizeBleOptions {
  gatewayCode?: string;
  topic?: string;
  lowBatteryThreshold?: number;
}

export const LOW_BATTERY_ALARM_THRESHOLD = 20;

export function normalizeMac(value: unknown): string {
  return String(value ?? "")
    .replace(/[^a-fA-F0-9]/g, "")
    .toUpperCase();
}

export function extractGatewayMacFromTopic(topic: unknown): string | null {
  if (typeof topic !== "string") return null;
  const match = topic.match(/\/gw\/([a-fA-F0-9:_-]+)\//i);
  if (!match) return null;
  const mac = normalizeMac(match[1]);
  return mac.length === 12 ? mac : null;
}

function isValidBatteryPercent(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

/**
 * Preserves Sabeah's original PC-RESI decoder offsets (decoder-pc-resi.js):
 * - P1: hex ending in 5031 ("P1"), battery byte at slice(-18, -16)
 * - E8: hex ending in 23AC, battery byte at slice(-26, -24)
 * Fixes two edge cases without changing the byte offsets:
 * - Normalizes hex to uppercase so lowercase G1 output still matches.
 * - Retains 0% battery as 0 (original `if (type && battery)` treated 0 as falsy).
 */
export function decodePcResiRawData(rawData: unknown): DecodedRawBattery | null {
  if (typeof rawData !== "string") return null;
  const hex = rawData.trim().toUpperCase();
  if (hex.length < 18 || hex.length % 2 !== 0 || !/^[0-9A-F]+$/.test(hex)) {
    return null;
  }

  if (hex.endsWith("5031")) {
    const battery = Number.parseInt(hex.slice(-18, -16), 16);
    if (isValidBatteryPercent(battery)) {
      return { tokenType: "P1", battery, source: "pc_resi_p1" };
    }
    return null;
  }

  if (hex.endsWith("23AC") && hex.length >= 26) {
    const battery = Number.parseInt(hex.slice(-26, -24), 16);
    if (isValidBatteryPercent(battery)) {
      return { tokenType: "E8", battery, source: "pc_resi_e8" };
    }
    return null;
  }

  return null;
}

/**
 * Parses standard Minew Device Info BLE advertising frames (Service Data 0x16,
 * UUID 0xFFE1 little-endian E1 FF, frame type 0xA1, version, battery %, 6-byte MAC).
 * Walks BLE AD structures [len][type][payload] to avoid false matches.
 */
export function decodeMinewInfoRawData(rawData: unknown): DecodedRawBattery | null {
  if (typeof rawData !== "string") return null;
  const hex = rawData.trim().toUpperCase();
  if (hex.length < 14 || hex.length % 2 !== 0 || !/^[0-9A-F]+$/.test(hex)) {
    return null;
  }

  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(Number.parseInt(hex.slice(i, i + 2), 16));
  }

  let offset = 0;
  while (offset < bytes.length) {
    const adLen = bytes[offset];
    if (adLen === 0) break;
    if (offset + 1 + adLen > bytes.length) break;

    const adType = bytes[offset + 1];
    // 0x16 = Service Data - 16-bit UUID; Minew Info = UUID 0xFFE1 (LE: 0xE1, 0xFF), Frame Type 0xA1
    // Layout after adType: [0xE1, 0xFF, 0xA1, version, battery, mac0..mac5, ...name]
    if (
      adType === 0x16 &&
      adLen >= 12 &&
      bytes[offset + 2] === 0xe1 &&
      bytes[offset + 3] === 0xff &&
      bytes[offset + 4] === 0xa1
    ) {
      const battery = bytes[offset + 6];
      if (isValidBatteryPercent(battery)) {
        return { tokenType: "MINEW_INFO", battery, source: "minew_ffe1_info" };
      }
    }

    offset += 1 + adLen;
  }

  return null;
}

export function decodeBleRawData(rawData: unknown): DecodedRawBattery | null {
  return decodePcResiRawData(rawData) ?? decodeMinewInfoRawData(rawData);
}

export function classifyBattery(
  battery: number | null,
  lowBatteryThreshold = LOW_BATTERY_ALARM_THRESHOLD,
): BleBatteryStatus {
  if (battery === null || !isValidBatteryPercent(battery)) {
    return "BATTERY_UNKNOWN";
  }
  return battery <= lowBatteryThreshold ? "LOW_BATTERY" : "OK";
}

function parseTimestamp(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) {
      const num = Number(trimmed);
      const ms = num < 1e12 ? num * 1000 : num;
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

/**
 * Normalizes a Minew G1 MQTT payload (array or wrapper object) into GateKeeper observations.
 *
 * Battery decoding priority per observation:
 * 1. Sabeah's PC-RESI rawData decoder (P1 ending 5031, E8 ending 23AC).
 * 2. Standard Minew 0xFFE1 Info AD-structure rawData decoder.
 * 3. Gateway-parsed JSON `battery` field ONLY on frame types that actually carry battery
 *    (e.g. `Info`, `DeviceInfo`, `S1`, `Sensor`, `Minew`).
 *    Standard `iBeacon` frames do NOT carry battery; Minew G1 populates `"battery": 0`
 *    as a placeholder on iBeacon frames, so iBeacon frames without valid `rawData`
 *    are kept for A1/B1 timestamp direction with `battery: null` (`BATTERY_UNKNOWN`).
 */
export function normalizeMinewG1Payload(
  input: unknown,
  options: NormalizeBleOptions = {},
): NormalizedBleObservation[] {
  const lowBatteryThreshold =
    options.lowBatteryThreshold ?? LOW_BATTERY_ALARM_THRESHOLD;
  const topicGw = extractGatewayMacFromTopic(options.topic);
  const gatewayCode =
    (options.gatewayCode ? options.gatewayCode.trim() : "") ||
    topicGw ||
    "G1-UNKNOWN";

  let messages: unknown[];
  if (Array.isArray(input)) {
    messages = input;
  } else if (
    input &&
    typeof input === "object" &&
    Array.isArray((input as { data?: unknown }).data)
  ) {
    messages = (input as { data: unknown[] }).data;
  } else if (
    input &&
    typeof input === "object" &&
    Array.isArray((input as { devices?: unknown }).devices)
  ) {
    messages = (input as { devices: unknown[] }).devices;
  } else {
    messages = [input];
  }

  const out: NormalizedBleObservation[] = [];

  for (const entry of messages) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;

    const frameType =
      typeof item.type === "string" && item.type.trim()
        ? item.type.trim()
        : "Unknown";
    if (frameType.toLowerCase() === "gateway") continue;

    const tagMac = normalizeMac(item.mac);
    if (tagMac.length !== 12) continue;

    const rssi = Number(item.rssi);
    if (!Number.isInteger(rssi) || rssi > 0 || rssi < -125) continue;

    const observedAt = parseTimestamp(item.timestamp);
    if (!observedAt) continue;

    const rawData =
      typeof item.rawData === "string" && item.rawData.trim()
        ? item.rawData.trim().toUpperCase()
        : undefined;

    const decodedRaw = rawData ? decodeBleRawData(rawData) : null;

    let tokenType: BleTokenModel = "UNKNOWN";
    let battery: number | null = null;
    let batterySource: BleBatterySource = "none";

    if (decodedRaw) {
      tokenType = decodedRaw.tokenType;
      battery = decodedRaw.battery;
      batterySource = decodedRaw.source;
    } else if (frameType.toLowerCase() === "ibeacon") {
      // Apple iBeacon has no battery field; G1 emits battery: 0 as a placeholder.
      tokenType = "IBEACON";
      battery = null;
      batterySource = "none";
    } else {
      // Gateway-parsed Info / sensor / Minew frames that include a decoded battery integer.
      const parsedBattery =
        typeof item.battery === "number" ? item.battery : Number.NaN;
      const isInfoLike =
        /^(info|deviceinfo|minew|s1|ht|acc|sensor|eddystone-tlm)$/i.test(
          frameType,
        );
      if (isInfoLike && isValidBatteryPercent(parsedBattery)) {
        tokenType = "MINEW_INFO";
        battery = parsedBattery;
        batterySource = "gateway_json";
      } else if (
        frameType.toLowerCase() === "unknown" &&
        isValidBatteryPercent(parsedBattery) &&
        parsedBattery > 0
      ) {
        tokenType = "MINEW_INFO";
        battery = parsedBattery;
        batterySource = "gateway_json";
      }
    }

    const batteryStatus = classifyBattery(battery, lowBatteryThreshold);

    out.push({
      tagMac,
      gatewayCode,
      rssi,
      observedAt,
      tokenType,
      frameType,
      battery,
      batteryStatus,
      lowBatteryAlarm: batteryStatus === "LOW_BATTERY",
      batterySource,
      ...(rawData ? { rawData } : {}),
      raw: item,
    });
  }

  return out;
}
