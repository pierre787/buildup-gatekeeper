# BuildUp! GateKeeper PDA v1.2

Complete Android Studio UI starter, based on v1.1. Open **this folder** in Android Studio. Android Gradle Plugin 8.13.0 / Gradle 8.13 / JDK 17 / compile SDK 35.

## New features
- Settings gear: persistent dark/light mode, PDA name, PDA asset number and EN/FR choice.
- New-worker card assignment: editable UID input accepts keyboard-wedge USB-C RFID readers, plus a simulated card button. **No actual database registration or duplicate verification is implemented.** Preview only.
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
The debug build has a **Preview UI (debug only)** button to allow visual review without backend. It is not Google login, it cannot register a passage, and has no server database access. The button does not appear in release builds. Real operation must never bypass login. Sessions are kept only in memory (not persisted).

The card UID field can receive USB HID keyboard-wedge keystrokes, but Rayfine SDK integration, normalizer for decimal/hex UIDs, duplicate checks, worker/card atomic create, offline sync, actual passage API and backend authorization are not implemented. No fake confirmation of saving.

## Run
Open `android-gatekeeper-pda` → wait for Gradle sync → select Android Emulator → Run `app`. Select `Preview UI (debug only)` to explore v1.2. After Replit implements the endpoint and you add the API URL, you can test actual Google sign-in.

An authenticated operator may submit new worker + card to POST `/api/pda/workers/enroll` once implemented in backend; a 409 response reports duplicate. No backend registration currently exists in this bundle.
