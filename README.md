> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

> **v0.9 gateway-routing correction (overrides any older RSSI/allowlist passages below):** Gateway full MAC uniquely identifies OUTSIDE, INSIDE or TEST role. Do not use RSSI cutoffs to determine packet purpose or route in the app; gateway-side RSSI/prefix filters reduce AWS traffic and vary by token model. Validate full token MAC in the database. See `docs/GATEWAY_ROLE_CHANGE_V0_9.md` and `docs/GATEWAY_MQTT_FILTERING.md`.

# BuildUp! GateKeeper — standalone Replit MVP (v0.7 specification update)

**Deliverable:** Replit-importable source project with a React dashboard, Node/Express API, PostgreSQL schema, Google authentication, RFID scan ingestion, existing PC-RESI Minew E8/P1 decoder + batch adapter, AWS MQTT subscriber worker, passage/occupancy database and basic alert loop.

**Deployment:** Replit **Reserved VM** (always-on Node process serving both web UI and persistent MQTT subscriber); PostgreSQL managed separately in Replit or externally; AWS IoT Core remains the existing broker; Raspberry Pi 4 handles local lights/buzzer. No AWS EC2 required for lab/MVP.

**Status:** Functional code foundation and simulator, **not** production-certified. Physical Rayfine SDK, exact G1 MQTT payload, Pi Sequent HAT driver, outgoing SMS/email and full field security validation are pending.

## Import into Replit

1. Create a Node.js Replit project from this folder/ZIP. Set Node 20+.
2. Run `npm install`.
3. Provision a PostgreSQL database and set Replit Secrets `DATABASE_URL`, `SESSION_SECRET` (64+ random chars), `GOOGLE_CLIENT_ID`, `ADMIN_GOOGLE_EMAIL` (the owner/first admin). Copy relevant defaults from `.env.example` but **never** commit credentials.
4. Run `npm run db:migrate` to create tables.
5. Run `npm test`; `npm run build` to build the UI.
6. For dev preview use `npm run dev`. For production deploy a **Reserved VM** using `npm start` after `npm run build`. Set `NODE_ENV=production`, trusted HTTPS proxy, production database and strong cookie secret.
7. Navigate to the Replit URL; sign in using the configured Google account; create first Site in Administration, then register Workers, Checkpoints and Devices. Other users may be approved via Users screen.
8. Register G1 device with code `ac233fc0e245`, kind `G1`; register `ANDROID-001` and `RPI-001` separately.
9. For Android bench scans, set `LAB_DEVICE_TOKEN` (>=24 chars) and call `POST /api/v1/rfid/scans`. Before field use, replace with per-device tokens. Legacy Android example in `android-reference` must be adapted to the new request contract; it is **not** a built APK.
10. When AWS certificate material is available, configure `MQTT_ENABLED=true`, `MQTT_HOST`, `MQTT_TOPIC`, `MQTT_CA_FILE`, `MQTT_CERT_FILE`, `MQTT_KEY_FILE`. Ensure private files are outside the repo. MQTT is disabled until configured.

## Lab mode (not for deployment)

If Google OAuth credentials are not yet configured, use `ENABLE_LAB_LOGIN=true`, `LAB_ADMIN_PASSWORD=<strong password>` and `NODE_ENV=development`. This mode is deliberately disabled when `NODE_ENV=production`. The lab admin may create the first site and test data; this is NOT a production authentication option.

## Test RFID HTTP ingestion

After creating a site `LAB-001`, Android device code `ANDROID-001` and an ENTRY checkpoint, run:

```bash
node simulator/send.js LAB-001 ANDROID-001 YOUR_CHECKPOINT_UUID 0001234567 ENTRY
```

The token is loaded from `LAB_DEVICE_TOKEN`. To register card as a worker, create a worker in the dashboard, copy worker UUID and add an RFID credential. For faster batch enrollment, use the PostgreSQL schema / a future CSV import interface.

## Lab vs implemented features

**Implemented:** Google ID token verification; one initial admin + authorized users; role & site restrictions for web queries; admin CRUD for sites, workers, cards/tags, checkpoints/devices; RFID ingest and raw event storage; passage session entry/exit; unknown-card handling; dedupe by event ID; BLE MQTT ingestion, PC-RESI decoder and batch adapter; BLE storage and worker MAC linkage; Pi status message ingest; dashboard, worker/passages/alerts/equipment pages; after-closing/device-offline alert scheduler; simulator and tests.

**Not implemented / not fully validated:** Native Rayfine SDK integration; Android updated app and APK; actual G1 JSON fixture; production per-device provisioned keys; outgoing email/SMS; worker-specific expected exit/departure scheduling; full hardware Pi Sequent I2C driver; local MQTT bridge for loss-of-Internet operations; audit of security, scaling, data residency, backups and acceptance tests; robust role/site-scoped device provisioning; full BLE token battery alerts; advanced filtering/export; shift/holiday configuration UI.

**Critical note:** This source is a useful end-to-end lab foundation, but must not be used as a safety-critical access or evacuation system without additional engineering. BLE loss never means confirmed exit.

## Files

- `server/index.js` — Express API + auth + routes
- `server/decoder-pc-resi.js` — Sabeah's existing decoder (logic kept)
- `server/ble-adapter.js` — wrapper to process all tokens in a batch
- `server/mqtt-worker.js` — AWS IoT Core subscriber
- `server/alerts.js` — periodic alert rules
- `server/store.js` — database transaction processing
- `db/schema.sql` — SQL schema
- `web/src` — React UI, BuildUp! branding
- `simulator` — sample payload and RFID CLI
- `docs/REPLIT_AGENT_PROMPT.md` — Agent instructions
- `docs/ARCHITECTURE.md` — system breakdown and limitations
- `docs/INTEGRATION_CONTRACTS.md` — Android, BLE and Pi wire formats

Do not treat the old RPi installer as Sequent-ready; it currently uses GPIO driver and requires a separate updated deployment.

## Update v0.3 — Global Search, Internet monitoring and Raspberry Pi controller package

- Global search in the main top bar searches workers, RFID card IDs, BLE MACs, passages, gateways, checkpoints, and alerts within the selected authorized site. Results link to the relevant section. Minimum 2 characters; 60-result limit.
- `GET /api/v1/network-status?siteId=UUID` tests the main API and fixed cloud outbound Internet target; it also reports Raspberry Pi heartbeat staleness from the devices table. This does **not** independently prove site Internet health.
- `rpi-gatekeeper/` contains a separate Pi 4 Python/Paho MQTT service with systemd auto-start configuration, periodic heartbeat, PING/PONG, cloud reachability test and five-second GREEN/red fallback command logic. It defaults to simulation; Sequent physical relay API is not hardware verified. See its README.
- Run `npm install && npm test && npm run build` in Replit. Do not reuse old deploys without reviewing new code/config.

## v0.4 enrollment
See `docs/ENROLLMENT.md`. Responsive **Enroll Worker / PDA** screen supports RFID and BLE worker enrollment, mandatory fields, duplicate validation and atomic insert. Run `npm run db:migrate` for added worker fields. The PDA can use the browser interface pending native Rayfine SDK integration.

## Native Android PDA — separate application (mandatory)

The Replit Web interface is NOT the native PDA app. GateKeeper PDA must be a separate Kotlin Android Studio/Gradle project (`android-gatekeeper/`) and use the shared GateKeeper HTTPS API. The current repository includes only legacy Kotlin reference code and a mobile-friendly web form, NOT a compiled APK. Read `docs/NATIVE_ANDROID_PDA_REQUIREMENTS.md` and give Replit Agent `docs/REPLIT_AGENT_PROMPT.md`. Kotlin/Gradle build and real Rayfine SDK verification must be done with Android Studio or a confirmed Android build runner. The manufacturer SDK is pending.


## v0.6: G1-C indoor token test station
A third wired Minew G1 is dedicated to close-contact token identification and battery testing in the web app. Its default test minimum is RSSI >= -30 dBm; minimum decoded battery is configurable (default 20%). It is never used for passage direction or light activation. See `docs/TOKEN_TEST_STATION.md` for setup, MQTT mapping limitations and test procedure.

## v0.7 latest owner-approved setup and phased test plan

**IMPORTANT: Read `docs/SITE_BASELINE_V0_7.md` and `docs/DEVELOPMENT_PLAN.md` first.** This release incorporates the owner's already-tested **3-metre** spacing between G1-A and G1-B, **75 Minew E8 BLE tokens** and **1,000 EM4100/TK4100 RFID cards**. G1-C indoor test station remains strictly TEST_ONLY, initially RSSI >= -30 dBm. The Pi4 is a GREEN-command-only actuator (one beep, green for 5 seconds then red). Wi-Fi is used for PDA, TV and laptop; CAT6 for 3 G1s, Pi, switch and router; cloud remains Replit + AWS IoT Core. The PDA must be separately compiled native Kotlin, public Google Play by Thingsfactory Inc. eventually, after internal testing.

**Phase-by-phase tests and acceptance gates:** `docs/DEVELOPMENT_PLAN.md`. Track results in `docs/TEST_RESULTS.md`. Current package is a partially implemented prototype, NOT a complete validated installation. In particular BLE A/B automatic direction inference, compiled Android APK, official Sequent relay driver, cloud PING scheduling, notification delivery, and hardware tests still require development.

## v0.8 — owner-confirmed G1-C near-contact testing and allowlist

At the indoor token-test G1-C, owner-observed E8 RSSI is roughly **-20 to -25 dBm when touching the gateway**. Configure the G1 gateway RSSI filter to accept **>= -30 dBm**. Configure a MAC allowlist for the **75 approved E8 tags**. GateKeeper should mirror and enforce the allowlist server-side, with an audited tag replacement/enrollment workflow. **These are owner-verified physical settings; backend enforcement and live integration still require implementation/verification.** See `docs/TOKEN_TEST_STATION.md` and `docs/DEVELOPMENT_PLAN.md`.

### Gateway-side MQTT filtering clarification (v0.8.1)
The Minew G1 gateways filter authorized MACs and RSSI BEFORE publishing to AWS IoT Core. Received packets are qualified observations; GateKeeper does not repeat their radio admission filter. See `docs/GATEWAY_MQTT_FILTERING.md`.


## GateKeeper v1.2 Android release
See `README_v1.2.md`, `android-gatekeeper-pda/ANDROID_STUDIO_IMPORT.md` and `CHANGELOG.md`. Web/TV remain v1.1 baselines.
