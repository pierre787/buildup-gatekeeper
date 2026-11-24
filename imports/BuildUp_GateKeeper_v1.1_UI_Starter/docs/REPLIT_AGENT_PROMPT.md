> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

> **v0.9 gateway-routing correction (overrides any older RSSI/allowlist passages below):** Gateway full MAC uniquely identifies OUTSIDE, INSIDE or TEST role. Do not use RSSI cutoffs to determine packet purpose or route in the app; gateway-side RSSI/prefix filters reduce AWS traffic and vary by token model. Validate full token MAC in the database. See `docs/GATEWAY_ROLE_CHANGE_V0_9.md` and `docs/GATEWAY_MQTT_FILTERING.md`.

# Instructions for Replit Agent — BuildUp! GateKeeper

**Import this repository as-is. Do not regenerate the project from scratch.** Preserve the code and schema, including the PC-RESI Minew decoder supplied by the owner (`server/decoder-pc-resi.js`). Treat the decoder as trusted existing business logic; fix upstream batching and downstream normalization in the wrapper rather than replacing it.

## Immediate goal

Deploy a usable GateKeeper MVP on a **Replit Reserved VM** with React web frontend, Node API, PostgreSQL, Google sign-in, RFID HTTPS ingestion, BLE MQTT ingestion and basic alerts. Standalone, no BuildUp! 2.9 / 3.0 / Enterprise dependencies.

## Ordered actions

1. Read `README.md`, `docs/ARCHITECTURE.md`, `docs/INTEGRATION_CONTRACTS.md`.
2. Install dependencies and run `npm test`, `npm run build`.
3. Provision production PostgreSQL; configure secrets; run `npm run db:migrate`.
4. Add GOOGLE_CLIENT_ID and ADMIN_GOOGLE_EMAIL. Confirm signed Google admin login, then create first site, checkpoint, worker and credential.
5. Register Android terminal (`kind=ANDROID`) with `deviceCode`; validate sample RFID scan with a registered checkpoint.
6. Register G1 (`kind=G1`, `code=ac233fc0e245`) and Pi (`kind=RPI`) in devices.
7. Configure MQTT_HOST, client X.509 certificate, private key, CA and subscribe policy; keep `MQTT_ENABLED=false` until sample payload and credentials are available. Test with payload simulator first.
8. Show BLE observation records and link tag MACs to workers; implement A/B timestamp-based directional passage detection only in the later controlled milestone, with evidence and UNKNOWN cases.
9. Validate closing-time and device-offline alerts. Add notification provider integration and independent health checker as a separate milestone.
10. Review every security item in `docs/ARCHITECTURE.md` before deployment for real workers.

## Design constraints

- BuildUp! visual style: primary red #FF0012, black, white, greys; do not use blue.
- Independent application hosted on Replit; Pi 4 controls only local relays.
- AWS IoT Core already hosts the Minew BLE gateway stream.
- The Pi MUST NOT evaluate BLE RSSI. Cloud publishes valid MQTT `GREEN` commands; Pi turns GREEN on for 5 seconds, sounds one short buzz, then returns to RED. Mechanical switch handles override independently.
- Card and token IDs must be strings with leading zeros preserved.
- No false assumption that BLE proves entry or exit.
- No physical relay operation from Replit simulators.
- Use separate AWS IoT client certificates for G1, Pi and cloud subscriber.

## Acceptance criteria

- Google admin login works; unauthorized Google email is refused.
- One site, worker, active RFID card and Android device can be registered.
- First ENTRY scan opens presence session; EXIT scan closes it; duplicate event ID does not double count.
- Unknown card produces raw event and no passage.
- G1 batch containing 2 tokens produces 2 BLE observations.
- Dashboard displays stored passages, occupancy, BLE and device health; alerts are visible.
- MQTT disconnect causes reconnect without memory-only event loss.
- No live relay claimed unless verified on actual Sequent HAT.

**Never claim complete production readiness based solely on simulator tests.**


## Mandatory v0.3 additions
- Preserve the header Global Search, server-side site authorization and its category routing. Verify search SQL and UI in Replit with realistic records.
- Display cloud/API internet reachability separately from Pi heartbeat status, and distinguish site Internet outage from cloud egress failure. Implement independent alerting for missing site heartbeats.
- `rpi-gatekeeper/` is the Pi4 installer; use MQTT `GREEN` command, one beep, 5 seconds green, automatic red; no local BLE RSSI analysis; physical override is a mechanical switch outside software. Verify actual Sequent I2C relay API before activation.
- Cloud must publish periodic `ping` with pingId; monitor `pong` and heartbeat status topics with timeout-driven offline alerts. Current starter has Pi response and status ingestion but cloud ping scheduling and PONG correlation are still pending.

## MANDATORY: Native PDA application (new architectural clarification)

**READ `docs/NATIVE_ANDROID_PDA_REQUIREMENTS.md` BEFORE WRITING ANY NEW MOBILE CODE.** GateKeeper has TWO independent user-facing applications: a Replit-hosted React Web application and a **native Android Kotlin PDA application** in its own `android-gatekeeper/` Android Studio/Gradle project. Both use the same Replit backend/database. A mobile web page, PWA, WebView or Expo app is NOT the PDA deliverable. Replit Agent may write Kotlin source, but must disclose if Android SDK/Gradle compilation is unavailable; build and physical PDA testing can be performed using Android Studio or compatible CI. Do not claim that the existing `android-reference/MainActivity-legacy.kt` is a complete app. Preserve the built-in Rayfine reader SDK as a future hardware adapter pending real manufacturer docs. Implement visible IN/OUT buttons, wrong-direction messages, authenticated enrollment for RFID/BLE, Wi-Fi HTTPS, durable offline sync and correct event timestamps. The BLE two-gateway A/B timestamp-based ingress/egress processing is a distinct backend flow; do NOT use RSSI to determine direction. The Raspberry Pi only responds to MQTT GREEN with one beep and five seconds green, then red.


## Mandatory v0.6 third G1 test station
Maintain 3 Minew G1 devices per checkpoint/site: A outside, B inside (3 m apart, timestamp-based direction), C indoors (TEST_ONLY). Implement/retain Token Test Station in web UI and secured API. C uses decoded MAC, battery %, token type, timestamps and owner-tested close-touch RSSI around -20 to -25 dBm with gateway-side filter >= -30 dBm. Configure the gateway MAC filter for exactly 75 approved E8 token MACs, maintain worker-token associations in backend and flag unexpected/off-list payloads as diagnostics; do not repeat gateway-side radio filtering. It must never drive ingress/egress, occupancy or RPi GREEN. Preserve Sabeah decoder. Verify per-gateway AWS MQTT topic mapping and authenticate G1-C messages. See `docs/TOKEN_TEST_STATION.md`.

## MANDATORY v0.7 owner-approved baseline

Read `docs/DEVELOPMENT_PLAN.md` and `docs/SITE_BASELINE_V0_7.md` BEFORE modifying code. Follow each independent phase in order. Never mark a phase complete without recorded acceptance evidence. Exactly **75 E8 BLE tokens** and **1,000 125 kHz EM4100/TK4100 RFID cards** are the starting inventory; capacity target >= 2,000 worker records.

Directional gateways **G1-A outside / G1-B inside are 3 metres apart** (owner has successfully used this distance). Use event timestamps for A->B ingress and B->A egress; synchronize clocks, order within a bounded crossing window, handle ambiguous matches and out-of-order MQTT. Direction detection from BLE A/B is a REQUIRED NEW FEATURE, not implemented in the present starter. Never infer direction from RSSI. G1-C is a separate wired TEST_ONLY indoor reader using initial RSSI >= -30 dBm and E8 battery decoding; it may not affect passages or send GREEN.

PDA is separate **native Kotlin Android** app, public Google Play release eventually under Thingsfactory Inc. (internal testing first), **Wi-Fi only**, no SIM/cellular dependency. In/out buttons persist, wrong-direction message, scan ID and timestamp, worker enrollment and BLE assignment, offline queue. SDK-specific reader module cannot be completed until Rayfine sample SDK is supplied.

Pi 4 MQTT ONLY: GREEN command -> RED off, GREEN on, **one** beep -> 5 seconds -> RED on. No RSSI and no direction computation on Pi. Site Internet, Pi health and Replit cloud probe statuses must be independently displayed. MQTT PING/PONG with expiry and heartbeat, secure AWS IoT Core connection. Mechanical override is electrically independent.

Local networking: Wi-Fi TV/PDA/laptop; CAT6 three G1s, Pi, switch/router/Starlink Ethernet handoff. Preserve the existing AWS topic `/gw/ac233fc0e245/action` and verify real role/topic for each gateway before routing.

REQUIRED: implement + verify each milestone in `docs/DEVELOPMENT_PLAN.md`, maintain a TEST_RESULTS log, clearly identify simulated vs physically validated features.

## Authoritative G1 Filtering Clarification
G1 gateways apply MAC/RSSI filtering before their MQTT packets are published to AWS IoT Core. A packet arriving via the gateway MQTT topic has passed the gateway filtering. For G1-C close-touch testing, the threshold is RSSI >= -30 dBm; observed touching is approximately -20 to -25 dBm; only 75 allowlisted E8 MACs are transmitted. GateKeeper must decode, attribute, persist and display these qualifying packets without reimplementing the gateway RSSI filter. Still authenticate the source, validate syntax, match MAC to worker and handle bad/unexpected packets. G1-C must never create passages or traffic light commands.

## MANDATORY v0.9 correction
The old signalForRssi helper and test were removed. Do not restore them. The TEST gateway is identified by its registered 12-hex MAC and role, not by RSSI. MQTT ingestion must subscribe to each configured G1 topic and use the authenticated source gateway MAC for mapping; current worker uses a single MQTT_TOPIC and needs multi-topic enhancement before the three-gateway acceptance milestone.
