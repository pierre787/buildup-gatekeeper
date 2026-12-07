# GateKeeper — BLE Battery Decoding & Lab Findings

## 1. Why today's lab captures showed `"battery": 0`

Across all **167 frames** captured today from A1 (`ac233fc0e22b`) and B1 (`ac233fc0e233`), every message arrived in this shape:

```json
{
  "timestamp": "2026-12-07T21:14:28.404Z",
  "type": "iBeacon",
  "mac": "AC233FAA64FC",
  "bleName": "",
  "ibeaconUuid": "E2C56DB5DFFB48D2B060D0F5A71096E0",
  "ibeaconMajor": 0,
  "ibeaconMinor": 0,
  "rssi": -44,
  "ibeaconTxPower": -59,
  "battery": 0
}
```

Two things explain why battery was `0`:

1. **Standard Apple iBeacon packets do not contain a battery field.** The Minew G1 gateway always emits `"battery": 0` as a placeholder on `type: "iBeacon"` frames.
2. **Sabeah's decoder (`imports/BuildUp_GateKeeper_v1.1_UI_Starter/server/decoder-pc-resi.js`) decodes `rawData` hex strings from Minew Info frames — not parsed `iBeacon` JSON:**
   - `P1` token: `rawData` ending in `5031` (`"P1"`), battery byte at `rawData.slice(-18, -16)`.
   - `E8` token: `rawData` ending in `23AC`, battery byte at `rawData.slice(-26, -24)`.
   - Because today's G1 messages had **no `rawData` field** and only `type: "iBeacon"`, the starter `ble-adapter.js` would actually drop all 167 lab frames.

---

## 2. What was implemented in the API server

Added `artifacts/api-server/src/lib/gatekeeper/ble-decoder.ts` (with unit tests in `artifacts/api-server/tests/ble-decoder.test.ts`):

1. **Sabeah's PC-RESI decoder preserved (`decodePcResiRawData`):** keeps the exact `5031` (P1) and `23AC` (E8) hex byte offsets, normalizes hex to uppercase, and retains `0%` battery instead of dropping it as falsy.
2. **Standard Minew `0xFFE1` Info AD-structure fallback (`decodeMinewInfoRawData`):** parses standard Minew Device Info raw BLE advertising packets (`16 E1 FF A1 <ver> <battery> <revMAC>`) even if a token was renamed so it no longer ends in `5031` or `23AC`.
3. **Minew G1 parsed JSON support (`normalizeMinewG1Payload`):**
   - `type: "iBeacon"` without `rawData`: **kept** for A1/B1 direction tracking, with `battery: null` and `batteryStatus: "BATTERY_UNKNOWN"` (never misread as a 0% dead battery).
   - `type: "Info"` / `"DeviceInfo"` / `"Minew"` / sensor frames with a valid gateway-decoded integer `battery` (`0..100`): accepted directly as `battery` (`OK` or `LOW_BATTERY` against the configurable threshold, default `20%`).
   - `type: "Gateway"` headers skipped cleanly; gateway MAC extracted from `/gw/<mac>/status`.

---

## 3. What to turn on in the lab tomorrow to get real battery readings

To see actual battery percentages (especially on **G3 / C1 TEST ONLY** in the shack):

### A. On the Minew G1 web UI (Data / Filter settings)
1. Under **BLE Filter / Data Type**, make sure **Info / Unknown / Raw** frames are **allowed** (do not restrict the gateway to `iBeacon` only).
2. If your G1 firmware has a **"Raw Data" (`rawData`)** upload toggle or **JSON-Long** format option, enable it on **G3 (C1)** so the gateway includes `rawData` hex strings.

### B. On the BLE 5.0 tokens (Minew BeaconSET+ app)
1. Connect to one test token (`AC233FAA64FC`) in **BeaconSET+**.
2. Confirm that **Slot 2 = Info** (Minew Device Info frame) is **enabled** alongside Slot 1 (`iBeacon`). Most Minew tokens already ship with an Info slot enabled, so step A alone often immediately reveals `Info` or `Unknown` (`rawData`) frames.

### C. Quick 10-second verification on the Pi 5
Hold `AC233FAA64FC` within 5–10 cm of **G3 (C1)** and run:

```bash
mosquitto_sub -h localhost -p 1883 -u g1lab -P 'abc123' -t '/gw/+/status' -v | grep -i 'AC233FAA64FC' | grep -vi '"type":"iBeacon"' | head -n 5
```

Paste 1–2 lines from that output when you're back in the lab and we'll confirm the exact battery byte against `ble-decoder.ts`.
