> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

# Token Test Station - v0.9

The indoor Minew G1-C is registered by its **full gateway MAC** with role `TEST`. Its MQTT packets are routed to token diagnostics, never to passage inference or Raspberry Pi signal control.

When a token is touched to G1-C, the gateway's own configured filters determine whether the packet is published. GateKeeper does **not** configure or enforce an RSSI threshold; token model characteristics vary.

The web screen shows complete token MAC, registered worker, model (E8/P1), decoded battery (if valid), observation timestamp, gateway identity and optional RSSI diagnostic. `PASS` requires a fresh event, an active registered credential, assigned active worker, and a valid battery value meeting the configured **battery health limit**; otherwise show `UNKNOWN_TOKEN`, `UNASSIGNED`, `BATTERY_UNKNOWN`, `LOW_BATTERY`, or `STALE`. The battery limit is unrelated to RSSI.

Endpoint `GET /api/v1/token-test?siteId=...&gatewayCode=...` and `POST /api/v1/token-test/stations` retain battery/freshness configuration only. Configure each G1's filters on the G1 itself.
