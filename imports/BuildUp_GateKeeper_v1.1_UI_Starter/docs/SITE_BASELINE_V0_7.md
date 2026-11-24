> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

> **v0.9 gateway-routing correction (overrides any older RSSI/allowlist passages below):** Gateway full MAC uniquely identifies OUTSIDE, INSIDE or TEST role. Do not use RSSI cutoffs to determine packet purpose or route in the app; gateway-side RSSI/prefix filters reduce AWS traffic and vary by token model. Validate full token MAC in the database. See `docs/GATEWAY_ROLE_CHANGE_V0_9.md` and `docs/GATEWAY_MQTT_FILTERING.md`.

# BuildUp! GateKeeper — approved hardware & product baseline (v0.7)

## Purpose and product boundaries
Standalone multi-site GateKeeper MVP hosted in Replit Production (Reserved VM web/API and persistent MQTT ingestion + PostgreSQL). AWS IoT Core remains the existing MQTT broker. Pi 4 operates only light/buzzer relays. Separate true native Kotlin GateKeeper PDA for Android, **not** a responsive website. Commercial public Google Play listing by **Thingsfactory Inc.**, initially use internal testing and approved Google-authenticated operators only.

## Inventory and capacity
| Item | Qty | Connection / role |
|---|---:|---|
| Minew E8 BLE tokens | **75** | 125? No: BLE identification tokens, assigned to workers |
| White 125 kHz EM4100/TK4100 RFID cards | **1,000** | Identifiers via Rayfine PDA (verify exact reader protocol) |
| Minew G1-A | 1 | CAT6, OUTSIDE directional checkpoint |
| Minew G1-B | 1 | CAT6, INSIDE directional checkpoint, **3 metres from G1-A** |
| Minew G1-C | 1 | CAT6, indoors, **TEST_ONLY** token identification/battery test |
| Raspberry Pi 4 + Sequent SM-I-010 | 1 each | CAT6 + I2C relay HAT; purchase/validate HAT |
| Signal lamps and buzzer | 1 set | Existing red/green lights and buzzer, separately powered |
| Rayfine Android PDA | 1 | Wi-Fi only, native Kotlin, manufacturer EM4100 reader/SDK confirmation pending |
| Smart TV + laptop | 1 each | Wi-Fi dashboard and administration |
| Starlink/router/switch | 1 site network | Wired router/switch interconnect; exact Starlink dish cable model-dependent |

The worker table must support >=2,000 worker records as a planning growth target, not a hard cap. 75 tokens are not 75 workers present and 1,000 unassigned cards are not 1,000 enrolled workers.

## Timestamp-based BLE directional logic — 3 metres
- Gateway A is outside, B inside; **3 metres separation**, owner-tested previously. For the same token, A observation timestamp followed by B -> INGRESS; B then A -> EGRESS. Do not use MQTT arrival order. Do not use RSSI to determine direction.
- Use NTP-synchronized gateway observation timestamps; B1 latest = INSIDE, A1 latest = OUTSIDE, even when the worker pauses for minutes. No fixed crossing-time window or suppressive passage cooldown. Keep duplicate/reorder/tie safeguards and event provenance.
- A lone validated A1/B1 observation sets last-observed side but does not fabricate a historical passage; identical cross-gateway timestamps are AMBIGUOUS. A side change produces a passage. Stale readings are visibly marked. Distinguish observed-at vs server-received-at, handle out-of-order batches and dedupe.
- For workers with both credentials, reconcile concurrent RFID and BLE evidence to prevent double entry/exit. Record disagreements and allow audited correction.
- Prior owner experience at 3 m is useful, but current installation still needs multi-speed / multi-worker acceptance walk tests.

## G1-C Token Test Station
- Indoor fixed reader used to identify and test E8 tags only; `TEST_ONLY` flag enforced server-side on all event handling.
- Owner-configured gateway-side radio filtering only; app checks freshness, assigned full MAC, decoded battery, token type and duplicate candidates, with no server-side RSSI threshold.
- Distinguish telemetry battery percentage from a measured battery-capacity test; no ingress, egress or green light from G1-C.

## Native PDA RFID
- Two large IN and OUT buttons with persistent selected direction and clear wrong-button messages based on server occupancy; manual supervisor review if ambiguous.
- Scan card ID (string preserving zeros), device scan timestamp and UUID, checkpoint and operator identity. Wi-Fi via shack to HTTPS API on Replit. No SIM/cellular dependency. Encrypted offline queue with idempotent later sync; no false online authorization when offline.
- Registration on native PDA and web for RFID or BLE: first/last name, employer, employee ID, emergency name/phone and credential identifier mandatory; enforce uniqueness and authorized roles.

## Raspberry Pi (final, overrides older rules)
- **No RSSI thresholds or identity logic on Pi.** Subscribes to authenticated, non-retained, non-expired `GREEN` MQTT commands only. In standby RED on, GREEN off, buzzer off. On valid GREEN: RED off, GREEN on, ONE short beep, 5 seconds later GREEN off, RED on. Mechanical override by independent shack switch. Respect switch wiring and electrical fail-safe test.
- Pi sends heartbeat and PONG with command status and fault information. Main app issues PING periodically and flags offline after a configurable timeout. The cloud cannot receive faults during a complete Starlink outage, so infer loss from heartbeat expiry; report site vs cloud Internet reachability separately.

## Network and cloud
- Wi-Fi: smart TV, RFID PDA, laptop. CAT6: all 3 G1s, Pi, router and switch, Starlink Ethernet handoff. Ensure power/PoE budgets and grounding.
- Existing confirmed AWS IoT Core test feed topic: `/gw/ac233fc0e245/action`. Actual observation content and topics for G1-B/C must be verified, and each source authenticated/mapped; do not invent topic names or credentials.
- Replit Production web/API/PostgreSQL + persistent MQTT worker and alert scheduler, with independent health checks, global search, audit logs, secure role/site-scoped authorization, alert delivery and backups.

## Safety and readiness
RFID IDs may be cloned. Worker presence is *operationally estimated*, not a guaranteed emergency muster system. Release to production only after physical relay tests, direction acceptance tests, cloud/RPi outage tests, authorization review, privacy and backup validation.
