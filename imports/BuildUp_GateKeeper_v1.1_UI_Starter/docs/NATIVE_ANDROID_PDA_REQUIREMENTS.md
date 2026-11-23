# MANDATORY: BuildUp! GateKeeper PDA is a native Android Kotlin app

## Non-negotiable architecture

GateKeeper comprises **two independently deployed user-facing apps** and shared backend services:

1. **GateKeeper Web**: React web dashboard deployed to Replit Production.
2. **GateKeeper PDA**: a separate native Android application written in **Kotlin**, with Android Studio/Gradle project files and an installable APK as the eventual deliverable.
3. **GateKeeper API**: Replit-hosted Node.js backend and PostgreSQL database, shared by both apps; AWS IoT Core MQTT ingestion runs as a separate persistent worker.
4. **Checkpoint Pi**: Raspberry Pi 4 with Sequent relay HAT; MQTT GREEN command -> red off, green on, one short buzz -> after 5 seconds revert to red. Mechanical override is outside the software.

**Do not** replace the Kotlin app with a PWA, WebView, responsive website or Expo/React Native project. The mobile-responsive web enrollment UI is an interim convenience, not a substitute for GateKeeper PDA.

Replit Agent can author and revise Kotlin source and Gradle files, but a successful local/cloud Kotlin Android build is not guaranteed in Replit's standard environment. The project must be independently buildable in Android Studio (or an explicitly configured Android SDK/Gradle CI runner), with the APK signed for distribution. Android device acceptance tests require a physical phone/PDA.

## Repository directory and deliverables

Create `android-gatekeeper/` as a standalone Android Studio Gradle project, including:
- `settings.gradle.kts`, root and application `build.gradle.kts`, Gradle wrapper, `gradle.properties` and AndroidManifest.
- Kotlin application with Jetpack Compose UI, a versioned API client, local encrypted credential storage, Room persistence for offline events, background sync using WorkManager, and tests.
- Flavor/build-time API base URL, no committed secrets, a unique applicationId such as `com.thingsfactory.gatekeeper.pda` (confirm before release).
- `README-ANDROID.md` documenting minimum Android version, Android Studio build, USB/reader setup, APK installation, permissions, signing and troubleshooting.
- A hardware abstraction `RfidReader` with `SimulatorReader`, `KeyboardWedgeReader` and **placeholder** `RayfineSdkReader`. Do not fabricate proprietary SDK methods. Only complete the Rayfine adapter after inspecting the manufacturer's actual SDK and sample code.

## Required PDA workflow

- Operator signs in; site/checkpoint permissions are verified by the server.
- Home screen has **two large high-contrast persistent buttons**, `IN / ENTRY` and `OUT / EXIT`, with unambiguous visible state, usable with gloves. Mode stays selected until deliberately changed.
- Scan RFID card; capture card ID as a string (preserve leading zeros), PDA scan timestamp in UTC, time zone for display, stable device ID, checkpoint ID, operator identity, selected direction and unique event ID.
- Submit over **Wi-Fi using HTTPS** to GateKeeper API. Do not require a SIM card. Receive server-authoritative validation and display worker name/photo/status where available.
- If direction conflicts with worker's current occupancy, show **WRONG DIRECTION — already IN / already OUT** and do not record a passage. For uncertain or stale status display **REVIEW REQUIRED**, not an unsupported definitive decision.
- Debounce repeated scans and provide clear audible/visual feedback distinct from Pi traffic lights.
- Offline: queue events locally with idempotency keys and retry when connectivity is restored; show `OFFLINE — PENDING SYNC`. Avoid claiming a definitive authorized passage without server validation. Timestamps and ordering remain auditable.
- PDA worker enrollment: scan card and enter mandatory first name, last name, employer, employee ID, emergency contact name, emergency phone number and RFID card ID. Confirm all fields before committing. Authorized operators only.
- BLE token enrollment: select recent unassigned token/MAC (from backend) or manually enter identifier and assign to worker using the same mandatory identity/emergency fields.
- Neither the PDA nor the web app maintains an independent worker database. All authoritative records live on the Replit PostgreSQL backend.

## BLE direction and passage contract (backend; NOT Android)

Each checkpoint uses **two Minew G1 gateways approximately 3 metres apart**, A outside and B inside. Direction is determined from synchronized gateway **observation timestamps** for the same E8 token:
- A timestamp before B -> INGRESS.
- B timestamp before A -> EGRESS.
- One gateway only or indistinguishable timestamps -> UNKNOWN/INCONCLUSIVE.

Do not infer direction from RSSI. Account for duplicate observations, timestamp precision, synchronization, an event-time matching window, out-of-order MQTT deliveries and crossing conflicts. Test with actual walking sequences before enabling occupancy-changing auto-passages. Preserve the existing PC-RESI E8/P1 decoder and implement batching/normalization in an adapter.

## Shared backend API contracts

Reuse existing API endpoints where available. Define versioned contracts and tests for:
- Operator identity and assigned site/checkpoint.
- `POST /api/v1/rfid/scans` or existing equivalent: immutable scan event, idempotency key, RFID ID, device/checkpoint, selected IN/OUT direction and captured timestamp.
- Worker lookup and authoritative occupancy response, including explicit error codes for `ALREADY_IN`, `ALREADY_OUT`, `STATUS_UNCERTAIN`, `UNKNOWN_CARD`, `INACTIVE_CARD`, `OFFLINE`.
- Authenticated enrollment: create worker + assign RFID or BLE credential **in a database transaction**, with duplicate prevention.
- Read-only available unassigned BLE token list for enrollment.
- Sync status and acknowledgment of queued event IDs.

Do not invent endpoint contracts which conflict with the repository. Inspect current source first and version any necessary changes.

## Explicit Replit Agent implementation order

1. Inspect the current Replit web/backend project and document current APIs, schema and authentication.
2. Add this document to the canonical README and Agent prompt. Preserve all existing web/backend functions.
3. Generate independent `android-gatekeeper/` Kotlin/Gradle project and mock reader test implementation.
4. Implement Compose scanner screen and enrollment form; share server schemas through documented JSON contracts (not a shared Android/web runtime).
5. Implement API calls, server-authoritative direction validation, offline queue and sync.
6. Add unit tests and Android instrumentation test instructions.
7. Compile with Android SDK/Gradle in Android Studio or supported CI; if unavailable, report **NOT COMPILED** clearly and provide complete build instructions. Never claim an APK exists unless built.
8. Connect Rayfine hardware only after receiving and inspecting actual SDK; test with physical cards and PDA.

## Acceptance tests

- Two distinct app source trees: `web/` (React) and `android-gatekeeper/` (Kotlin).
- Kotlin source exists and project imports into Android Studio; successful Gradle build must be independently verified.
- IN on OFF_SITE -> server records ingress; OUT on ON_SITE -> records egress.
- IN on ON_SITE and OUT on OFF_SITE -> visible wrong-direction error, no passage.
- Enrollment validates all mandatory fields; duplicate credential or employee ID rejected.
- Wi-Fi loss -> visible offline queue; reconnection -> no duplicated passages.
- Mobile app and web UI display same authoritative worker records and passage history.
- BLE gateway timestamp direction logic is separate from PDA direction selection.
- No proprietary Rayfine SDK calls fabricated; hardware functionality not claimed until physical test.
