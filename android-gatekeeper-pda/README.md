# BuildUp! GateKeeper PDA v1.2

Android Studio application, based on v1.1, with the supplier's **125 kHz reader adapter**. Open **this folder** in Android Studio. Android Gradle Plugin 8.13.0 / Gradle 8.13 / JDK 17 / compile SDK 35. Reader hardware acceptance and a full Android build remain pending; see [125 kHz setup and verification](docs/LF125_READER.md).

## New features
- Settings gear: persistent dark/light mode, PDA name, PDA asset number and EN/FR choice.
- New-worker card assignment: the 125 kHz adapter fills the UID field from physical reads; USB-C keyboard-wedge input remains available. Simulation buttons appear only in debug preview, never authenticated operations. Server-side registration still requires the existing PDA backend endpoint.
- Reader variants: **pdaDebug** packages the supplier's ARM64 libraries; **previewDebug** keeps emulator UI builds free of native hardware dependencies. Reading starts only when the operator presses Start and stops when the screen closes or the activity pauses.
- Google Credential Manager UI configured with Thingsfactory Web OAuth client ID. Android OAuth client registered separately. Google ID token exchange with an authorized Replit backend is implemented **but requires an HTTPS base URL and matching backend route**.
- Top-right hard logoff icon after authentication or debug preview; confirmation, clears session from memory and returns to login.

## Google configuration
Android OAuth Client ID: `692227456733-p1ihhm9fustt88f2trjviual3qhb6pro.apps.googleusercontent.com`
Web OAuth Client ID / ID token audience: `692227456733-b54n153n7dgs13iuuhajnb4n6ae3bl8i.apps.googleusercontent.com`
Package name: `com.thingsfactory.gatekeeper.pda`. SHA-1 in Google Cloud must match your debug signing key for emulator builds and Play signing for release.

Set API endpoint using a Gradle project property (no client secret):
```
GATEKEEPER_API_BASE_URL=https://YOUR-REPLIT-PRODUCTION-DOMAIN
```
You can place that in your local `~/.gradle/gradle.properties`, NOT in a committed project file, or pass `-PGATEKEEPER_API_BASE_URL=...` to Gradle. HTTPS required.

Expected backend endpoint: `POST /api/pda/auth/google` request JSON `{ "idToken": "...", "pdaName": "...", "assetNumber": "..." }`. Backend must verify Google signature, issuer, expiry and Web client `aud`; check approved user status, assign site/operator roles and return `{ "sessionToken": "...", "operatorName": "..." }`. For production the backend must provide a session revoke endpoint, enforce device authorization and permissions on every API request, and support audit logging. **These backend pieces are not provided in this Android UI update.**

## Emulator and real app distinction
The debug build has a **Preview UI (debug only)** button to allow visual review without backend. In `pdaDebug`, it also permits explicitly labeled, manually started **hardware diagnostics**. This does not authenticate an operator, register a passage, or save data. The button does not appear in release builds. Authenticated operations must never bypass login. Sessions are kept only in memory (not persisted).

The card UID field can receive USB HID keyboard-wedge keystrokes or supplier 125 kHz reader events. Full 40-bit uppercase HEX is the default, preserving all ID bits and leading zeroes. Device Settings offers the supplier's 10-digit decimal convention (lower 32 bits) for confirmed compatibility with an existing registry. Choose one format consistently before enrolling cards; switching the setting does not migrate existing assignments.

Reader events alone never change occupancy or confirm a passage. Physical PDA verification, duplicate checks through the PDA API, worker/card atomic create, offline sync, the actual passage API and backend device authorization remain separate work. No fake confirmation of saving.

## Run
Open `android-gatekeeper-pda` → wait for Gradle sync → select **previewDebug** in Build Variants for an emulator, or **pdaDebug** for the supplier ARM64 PDA → Run `app`. Select `Preview UI (debug only)` for no-save UI/hardware diagnostics. Real Google sign-in still requires the matching PDA backend endpoint and configured API URL.

An authenticated operator may submit new worker + card to POST `/api/pda/workers/enroll` once implemented in backend; a 409 response reports duplicate. No backend registration currently exists in this bundle.
