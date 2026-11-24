> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

> **v0.9 gateway-routing correction (overrides any older RSSI/allowlist passages below):** Gateway full MAC uniquely identifies OUTSIDE, INSIDE or TEST role. Do not use RSSI cutoffs to determine packet purpose or route in the app; gateway-side RSSI/prefix filters reduce AWS traffic and vary by token model. Validate full token MAC in the database. See `docs/GATEWAY_ROLE_CHANGE_V0_9.md` and `docs/GATEWAY_MQTT_FILTERING.md`.

# BuildUp! GateKeeper — staged development and acceptance plan (v0.7)

**Operating principle:** One phase at a time. Keep deployment running after every phase. Do not merge unfinished or simulator-only work into a supposedly approved site release. Use the owner-approved specifications in `SITE_BASELINE_V0_7.md`.

## Working method for Replit Agent
For each phase, FIRST inventory existing source and database/API contracts, then implement only the specified increment, add unit/integration tests, run `npm test`, `npm run build`, apply reversible migrations to a test DB, demonstrate the UI/API and record date, environment, sample events, logs, failures and a **PASS / FAIL / BLOCKED** signoff in `docs/TEST_RESULTS.md`. Do not advance on a FAIL. Preserve Sabeah's decoder and the AWS IoT Core G1 live feed. Do not overwrite working code or change hardware topics without explicit validation.

### Phase 0 — Bootstrap, security and database integrity (no hardware needed)
**Build:** Replit Reserved VM web/API, production-style PostgreSQL on test instance, site admin login under Thingsfactory, explicit roles/site membership, migrations, environment-secret handling, global search. Ensure no default lab password in prod.
**Test:** authorized admin login; unauthorized Google account blocked; site segregation; create 2 sites and validate tenant isolation; database migration twice without data loss; test APIs and dashboard after restart; backup/restore dry run.
**PASS:** all tests and account isolation verified; setup instructions reproducible. **Blocked:** production Google OAuth configuration not available.

### Phase 1 — Worker and credentials registry (no hardware needed)
**Build:** worker list (plan >=2,000 records), employer, required employee/emergency fields, 1,000 RFID card inventory and 75 BLE token inventory, unique active assignments, audit trail, enrollment from web, CSV import/export if agreed. Keep token/card IDs as text, preserve zeros.
**Test:** 1,000 unique test cards and 75 tags imported; duplicate identifiers rejected; active reassignment history; required fields enforced; role-restricted enrollment; search by name/employee ID/MAC/card.
**PASS:** exact counts, audit and form/API parity; simulator records distinguished from production.

### Phase 2 — Real AWS IoT MQTT BLE ingestion (one G1 first)
**Build:** persistent TLS subscriber using its own AWS IoT Core certificate and permission-scoped topic subscription; preserve existing Sabeah PC-RESI decoder; adapt gateway batches (process all observations), battery=0, timestamps, raw/decoded record, dedupe and reconnection.
**Test:** observe real sample on `/gw/ac233fc0e245/action`; compare raw/decoded fields to expected E8 output; test 2 or more tokens in one message; deliberate MQTT disconnect/reconnect and replay; confirm gateway IDs/topic mapping.
**PASS:** correct stored observations with no silent drop; never treat one observation as a confirmed passage. **Blocked:** actual G1 feed cannot be accessed with approved cert/policy or message schema cannot be confirmed.

### Phase 3 — Two-G1 timestamp ingress/egress (3 metres)
**Build:** register G1-A OUTSIDE and G1-B INSIDE spaced **3 metres**; event-time ordering engine, per-token last-valid-observation state (B1=INSIDE, A1=OUTSIDE), timestamp precision/skew check, repeated-same-gateway deduplication, tie/UNKNOWN state, bounded out-of-order buffering; no fixed crossing window; record source evidence. No RSSI direction inference.
**Test:** at least 20 normal A->B walks and 20 B->A walks per checkpoint (different walking speeds), plus pauses, turnarounds, simultaneous workers, gateway outage, duplicate and reversed MQTT arrival order; compare actual direction to logged result. Verify a single reader establishes last-observed side but does not fabricate a prior passage. Record success/false-positive/unknown counts.
**PASS:** sign off measured performance and any acceptable UNKNOWN rate before allowing automatic occupancy updates. Owner's earlier successful 3 m test is baseline evidence, not replacement for this release's physical acceptance.

### Phase 4 — Indoor G1-C token test station
**Build:** add third G1 `TEST_ONLY`, separate web Token Test view with MAC, assigned worker, RSSI, observed time, E8/P1, battery %, freshness, PASS/REVIEW; manufacturer gateway-side filtering only (no app-side RSSI cutoff); battery warning threshold configurable; isolate test observations from passage/relay rules.
**Test:** known tag at -25 dBm, weak tag at -45 dBm, unassigned tag, 0 and low battery payloads, no message, two tags in range; verify never changes occupancy or Pi status.
**PASS:** identifies the right tag, battery decoded as telemetry (not capacity measurement), no false passage.

### Phase 5 — RFID HTTPS flow and passage reconciliation (simulate before device)
**Build:** PDA scanner API with event UUID/idempotency, scan timestamp and receive timestamp, operator IN/OUT mode, worker/card mapping, duplicate/wrong-direction alert, shared passage engine, BLE+RFID event correlation. Start via simulator, then inexpensive keyboard-wedge reader if available.
**Test:** known IN then OUT; already-IN IN and already-OUT OUT -> no new passage; unknown card, duplicate upload, clock skew, offline replay, same worker with BLE+RFID, audited correction.
**PASS:** no double count, consistent occupancy, error codes and API contract frozen for native Kotlin app.

### Phase 6 — Native Kotlin Android PDA (Android Studio build required)
**Build:** separate `android-gatekeeper/` Kotlin/Gradle/Jetpack Compose project (NOT WebView/PWA/Expo), two huge visible IN/OUT controls, warning/status screen, scan/worker enrollment, BLE assignment, Wi-Fi-only HTTPS, Room encrypted offline sync and operator login. Reader abstraction: simulator/keyboard wedge/Rayfine placeholder until SDK supplied.
**Test:** build signed internal-test APK/AAB in Android Studio or verified CI; install on real Android phone, test Wi-Fi only with cellular disabled, entry/exit scan simulation, enrollment, wrong mode, disconnect/reconnect; then test actual Rayfine SDK and physical EM4100 cards when hardware arrives.
**PASS:** actual successful APK install plus live API tests; hardware-ready classification only AFTER Rayfine validation. Public Google Play release under Thingsfactory Inc. is a separate launch step.

### Phase 7 — Raspberry Pi 4 light/buzzer + monitoring
**Build:** Pi OS Lite 64-bit; full scripted systemd install, MQTT TLS/Paho, official Sequent SM-I-010 I2C relay driver after physical verification, status/heartbeat/PING/PONG, separate cloud-side PING scheduler and expiry alarms. Local Pi logic **ONLY**: MQTT `GREEN` -> red OFF, green ON, one short beep -> after 5 seconds red ON. Physical override wired independently.
**Test:** simulation first; HAT bench individual channels; correct 5-second duration, repeated/expired/retained command rejection, boot default red, restart and MQTT disconnect, mechanical override, Pi off/on alarms and recovery. Validate relays/power with qualified technician.
**PASS:** bench video/log with timed signal and live cloud health status; no Pi RSSI processing.

### Phase 8 — Site health, alerts and reporting
**Build:** distinguish browser->Replit, Replit outbound Internet, Pi->AWS, G1->AWS, and site Starlink connectivity using timestamped heartbeats. Worker after-closing, missing exit, device/Pi offline, token low battery, notification outbox with actual email/SMS provider, dedupe/escalation/ACK, printable emergency roster with timestamps and uncertainty, global search cross-domain.
**Test:** starlink outage, gateway unplug, Pi unplug, cloud probe failed, AWS mqtt disconnect, notification delivery to real test contacts, time-zone/closing calendar, alert ack/escalation and dashboard stale data; check alert arrival through independent cloud observer for site outage.
**PASS:** every alarm delivered and explainable with outage/event log; no false assertion that absent telemetry means worker exit.

### Phase 9 — End-to-end lab commissioning & controlled site pilot
**Build:** install all 3 wired G1s (A/B 3 m apart, C indoor test only), Pi/Sequent/light/buzzer, Wi-Fi smart TV/laptop/PDA, Starlink router+switch. Verify access and role permissions and database retention/backup policy.
**Test:** complete scenario: assign card+E8 to worker, token close-test, A->B ingress, RFID IN conflict/reconciliation, GREEN command and one buzz, OUT via PDA, device restart, outage, alerts and recovery; repeat with multiple workers and real timing. Re-check 75 BLE / 1,000 RFID inventory handling.
**PASS:** signed acceptance record, incident rollback runbook and known limitations. Only then mark field-pilot-ready. Production safety claims require independent review.

## Release guardrails
- Stage status options: NOT STARTED, IMPLEMENTED (untested), SIMULATOR PASS, HARDWARE PASS, FIELD PASS, BLOCKED.
- A test simulator does not constitute a production feature. A code file does not prove a compiled Android APK. A proposed Sequent driver is not a tested relay driver.
- **No integration is complete unless the API, DB update, UI feedback and logs agree** on the same event ID.
- Any delay or technical issue should be fixed within its phase; future-phase mocks must be clearly labeled.
