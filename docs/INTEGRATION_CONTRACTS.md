> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

# Integration contracts

## Android → Replit

`POST https://YOUR_GATEKEEPER_HOST/api/v1/rfid/scans`

Headers: `Authorization: Bearer <LAB_DEVICE_TOKEN>`, `Content-Type: application/json`

```json
{"eventId":"4a077171-ffbf-4330-b85c-d94c3f73e0be","siteCode":"LAB-001","deviceCode":"ANDROID-001","checkpointId":"REPLACE_WITH_CHECKPOINT_UUID","cardId":"0001234567","direction":"ENTRY","occurredAt":"2026-11-23T17:00:00Z"}
```

Direction is honored only for a checkpoint configured `OPERATOR`, otherwise checkpoint's own `ENTRY`/`EXIT` overrides it. `eventId` is a client-created UUID persisted across offline retries. `cardId` is an opaque string. Reply: `ENTRY_ACCEPTED`, `EXIT_ACCEPTED`, `UNKNOWN_CARD`, `ALREADY_ON_SITE`, `NO_OPEN_ENTRY`, `ALREADY_PROCESSED`.

**Security:** starter uses one shared lab device token. Production needs per-device credentials tied to site/checkpoint and server-side clock/recency validation; phone-supplied `occurredAt` should not be treated as trusted unconditionally.

## Existing AWS BLE feed

Topic stated by owner: `/gw/ac233fc0e245/action`. Subscribe using own X.509 certificate. Raw message shape **not yet confirmed**. Existing decoder is `server/decoder-pc-resi.js`. The new adapter `server/ble-adapter.js` applies it to all token observations, including zero battery, while preserving original implementation. The Cloud MQTT worker expects registration in `devices.code` matching G1 source.

Normalized BLE record:

```json
{"tagMac":"AABBCCDDEE01","rssi":-65,"battery":82,"tokenType":"E8","gatewayCode":"ac233fc0e245","observedAt":"2026-11-23T17:00:00Z"}
```

This is a **normalized target format**, not a captured G1 message.

## Raspberry Pi MQTT status

Proposed `gatekeeper/<siteCode>/<controllerCode>/status` topic:

```json
{"controllerId":"RPI-001","siteCode":"LAB-001","result":"HEARTBEAT","relayState":{"green":false,"red":false,"buzzer":false}}
```

Subscriber parsing uses the `controllerId` field; it must match a registered device in `devices` with kind `RPI`. The original RPi starter publishes a different status shape and topic, so Replit and Pi adapters must be aligned during hardware integration. The Replit backend does not command relays directly.

## MQTT security

AWS IoT Core TLS on TCP/8883 with distinct cert/key and IoT policy scoped to `iot:Connect`, `iot:Subscribe`, `iot:Receive` (and if required `iot:Publish` only to authorized topics). Keep key outside Replit repository. Replit secrets can store base64 certificate data, or write secure files on startup; current example expects absolute file paths.

## Site roles assignment

After the Super Admin has added a new user's Google email and role, assign a site using `POST /api/v1/users/:id/sites` with `{"siteId":"<site UUID>"}`. This route requires the Super Admin's authenticated web session. Non-super-admin users without any site assignments cannot view site data. The initial admin can view all sites.
