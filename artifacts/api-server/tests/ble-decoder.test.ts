import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyBattery,
  decodeBleRawData,
  decodeMinewInfoRawData,
  decodePcResiRawData,
  extractGatewayMacFromTopic,
  normalizeMinewG1Payload,
} from "../src/lib/gatekeeper/ble-decoder";

function buildPcResiE8Hex(batteryPercent: number): string {
  const batHex = batteryPercent.toString(16).padStart(2, "0").toUpperCase();
  const base = "00".repeat(20) + "23AC";
  return base.slice(0, -26) + batHex + base.slice(-24);
}

function buildPcResiP1Hex(batteryPercent: number): string {
  const batHex = batteryPercent.toString(16).padStart(2, "0").toUpperCase();
  const base = "00".repeat(20) + "5031";
  return base.slice(0, -18) + batHex + base.slice(-16);
}

function buildMinewFfe1InfoHex(batteryPercent: number, mac = "AC233FAA64FC"): string {
  const batHex = batteryPercent.toString(16).padStart(2, "0").toUpperCase();
  // Reverse 6-byte MAC for Minew Info frame payload
  const revMac = mac
    .match(/.{2}/g)!
    .reverse()
    .join("");
  // Flags AD (02 01 06) + Complete 16-bit UUID (03 03 E1 FF) + Service Data AD:
  // len=0x0E (14 bytes): type=16, uuid=E1FF, frame=A1, ver=08, bat, 6-byte revMac, name "E8" (45 38)
  const flags = "020106";
  const uuidList = "0303E1FF";
  const serviceData = `0E16E1FFA108${batHex}${revMac}4538`;
  return flags + uuidList + serviceData;
}

test("decodePcResiRawData preserves Sabeah E8 and P1 offsets and retains 0% battery", () => {
  const e8 = decodePcResiRawData(buildPcResiE8Hex(87));
  assert.deepEqual(e8, { tokenType: "E8", battery: 87, source: "pc_resi_e8" });

  const e8Lower = decodePcResiRawData(buildPcResiE8Hex(64).toLowerCase());
  assert.deepEqual(e8Lower, { tokenType: "E8", battery: 64, source: "pc_resi_e8" });

  const e8Zero = decodePcResiRawData(buildPcResiE8Hex(0));
  assert.deepEqual(e8Zero, { tokenType: "E8", battery: 0, source: "pc_resi_e8" });

  const p1 = decodePcResiRawData(buildPcResiP1Hex(100));
  assert.deepEqual(p1, { tokenType: "P1", battery: 100, source: "pc_resi_p1" });

  // Battery > 100 (0xFF = 255) must be rejected as invalid
  assert.equal(decodePcResiRawData(buildPcResiE8Hex(255)), null);
});

test("decodeMinewInfoRawData parses standard Minew 0xFFE1 Info AD structure", () => {
  const hex = buildMinewFfe1InfoHex(92, "AC233FAA64FC");
  const decoded = decodeMinewInfoRawData(hex);
  assert.deepEqual(decoded, {
    tokenType: "MINEW_INFO",
    battery: 92,
    source: "minew_ffe1_info",
  });

  // Also reachable via unified decodeBleRawData when ending is neither 5031 nor 23AC
  assert.deepEqual(decodeBleRawData(hex), decoded);
});

test("real lab Minew G1 iBeacon payload keeps direction observation without false 0% battery", () => {
  const realLabPayload = [
    {
      timestamp: "2026-12-07T21:14:28.404Z",
      type: "iBeacon",
      mac: "AC233FAA64FC",
      bleName: "",
      ibeaconUuid: "E2C56DB5DFFB48D2B060D0F5A71096E0",
      ibeaconMajor: 0,
      ibeaconMinor: 0,
      rssi: -44,
      ibeaconTxPower: -59,
      battery: 0,
    },
  ];

  const out = normalizeMinewG1Payload(realLabPayload, {
    topic: "/gw/ac233fc0e233/status",
  });

  assert.equal(out.length, 1);
  assert.equal(out[0].tagMac, "AC233FAA64FC");
  assert.equal(out[0].gatewayCode, "AC233FC0E233");
  assert.equal(out[0].rssi, -44);
  assert.equal(out[0].observedAt, "2026-12-07T21:14:28.404Z");
  assert.equal(out[0].tokenType, "IBEACON");
  assert.equal(out[0].battery, null);
  assert.equal(out[0].batteryStatus, "BATTERY_UNKNOWN");
  assert.equal(out[0].batterySource, "none");
});

test("Minew G1 batch with Gateway header, rawData E8, Minew Info JSON, and low battery", () => {
  const batch = [
    {
      timestamp: "2026-12-07T21:30:00.000Z",
      type: "Gateway",
      mac: "AC233FC0E233",
      gatewayFree: 96,
      gatewayLoad: 0.25,
    },
    {
      timestamp: "2026-12-07T21:30:01.100Z",
      type: "Unknown",
      mac: "AC:23:3F:AA:64:FC",
      rssi: -24,
      rawData: buildPcResiE8Hex(82),
    },
    {
      timestamp: "2026-12-07T21:30:02.200Z",
      type: "Info",
      mac: "AC233FAA64F6",
      rssi: -22,
      battery: 15,
    },
    {
      timestamp: "2026-12-07T21:30:03.300Z",
      type: "Unknown",
      mac: "AC233FAA64F9",
      rssi: -25,
      rawData: buildMinewFfe1InfoHex(74, "AC233FAA64F9"),
    },
  ];

  const out = normalizeMinewG1Payload(batch, {
    topic: "/gw/ac233fc0e245/status",
    lowBatteryThreshold: 20,
  });

  assert.equal(out.length, 3);

  assert.equal(out[0].tagMac, "AC233FAA64FC");
  assert.equal(out[0].tokenType, "E8");
  assert.equal(out[0].battery, 82);
  assert.equal(out[0].batteryStatus, "OK");
  assert.equal(out[0].lowBatteryAlarm, false);
  assert.equal(out[0].batterySource, "pc_resi_e8");

  assert.equal(out[1].tagMac, "AC233FAA64F6");
  assert.equal(out[1].tokenType, "MINEW_INFO");
  assert.equal(out[1].battery, 15);
  assert.equal(out[1].batteryStatus, "LOW_BATTERY");
  assert.equal(out[1].lowBatteryAlarm, true);
  assert.equal(out[1].batterySource, "gateway_json");

  assert.equal(out[2].tagMac, "AC233FAA64F9");
  assert.equal(out[2].tokenType, "MINEW_INFO");
  assert.equal(out[2].battery, 74);
  assert.equal(out[2].batteryStatus, "OK");
  assert.equal(out[2].lowBatteryAlarm, false);
  assert.equal(out[2].batterySource, "minew_ffe1_info");
});

test("extractGatewayMacFromTopic and classifyBattery 20% alarm threshold", () => {
  assert.equal(
    extractGatewayMacFromTopic("/gw/ac233fc0e22b/status"),
    "AC233FC0E22B",
  );
  assert.equal(extractGatewayMacFromTopic("/other/topic"), null);
  assert.equal(classifyBattery(null), "BATTERY_UNKNOWN");
  assert.equal(classifyBattery(0), "LOW_BATTERY");
  assert.equal(classifyBattery(19), "LOW_BATTERY");
  assert.equal(classifyBattery(20), "LOW_BATTERY");
  assert.equal(classifyBattery(21), "OK");
});

test("real lab G3 (ac233fc0e245) capture decodes E8 battery 100% and ignores Eddystone-UID/URL battery", () => {
  const realG3Batch = [
    {
      timestamp: "2026-12-09T18:10:00.480Z",
      type: "Unknown",
      mac: "AC233FAA64FC",
      bleName: "",
      rssi: -24,
      rawData: "0201060303AAFE1516AAFE00E800112233445566778899ABCDE4D7021E",
    },
    {
      timestamp: "2026-12-09T18:10:00.488Z",
      type: "Unknown",
      mac: "AC233FAA64FC",
      bleName: "",
      rssi: -23,
      rawData: "0201060303E1FF1216E1FFA10364FFA20080FF48FC64AA3F23AC",
    },
    {
      timestamp: "2026-12-09T18:10:00.793Z",
      type: "Unknown",
      mac: "AC233FAA64FC",
      bleName: "",
      rssi: -14,
      rawData: "0201060303AAFE0C16AAFE10E8016D696E657700",
    },
  ];

  const out = normalizeMinewG1Payload(realG3Batch, {
    topic: "/gw/ac233fc0e245/status",
  });

  assert.equal(out.length, 3);
  assert.equal(out[0].gatewayCode, "AC233FC0E245");
  assert.equal(out[0].battery, null);
  assert.equal(out[0].batteryStatus, "BATTERY_UNKNOWN");

  assert.equal(out[1].tagMac, "AC233FAA64FC");
  assert.equal(out[1].tokenType, "E8");
  assert.equal(out[1].battery, 100);
  assert.equal(out[1].batteryStatus, "OK");
  assert.equal(out[1].batterySource, "pc_resi_e8");

  assert.equal(out[2].battery, null);
  assert.equal(out[2].batteryStatus, "BATTERY_UNKNOWN");
});
