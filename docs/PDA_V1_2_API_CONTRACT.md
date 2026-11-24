# GateKeeper PDA v1.2 — Proposed backend contract (not yet implemented in Replit)

Production host MUST use HTTPS. Enforce authentication and authorization on server, never trust an Android-side check.

## POST /api/pda/auth/google
Request:
```json
{"idToken":"GOOGLE_ID_TOKEN","pdaName":"GateKeeper PDA 01","assetNumber":"TF-PDA-001"}
```
Backend validates Google ID token **issuer, signature, expiration and audience** (`692227456733-b54n153n7dgs13iuuhajnb4n6ae3bl8i.apps.googleusercontent.com`), looks up authorized operator by Google `sub`, verifies active account and role, and returns:
```json
{"sessionToken":"BACKEND_SESSION","operatorName":"Authorized Operator"}
```
Unauthorized operator -> 403. No app data without authorized session. Device registration/approval and audit events are additional backend requirements. Avoid storing raw Google ID tokens.

## POST /api/pda/workers/enroll
Header: `Authorization: Bearer BACKEND_SESSION`
Request:
```json
{"firstName":"Marc","lastName":"Tremblay","employer":"Contractor","employeeId":"EMP-01","emergencyContactName":"Jane","emergencyContactPhone":"555-0101","cardUidRaw":"0008471932"}
```
Backend: validate required fields and authorized operator/site, normalize UID consistently across USB-C wedge and Rayfine SDK, check duplicate UID and worker conflicts transactionally, create worker and card assignment **atomically**, attach operator/PDA audit metadata. Respond 200/201 with `{ "workerId":"..." }` or 409 for duplicate; implement idempotency before allowing retries. This initial Android build sends an HTTPS request after successful operator login; no offline registration queue yet.

## Hard logoff
Current Android UI discards its backend token in memory, closes protected UI and returns to sign-in. Add a backend session revocation endpoint and call it before release; logout must invalidate server-side session to be a full hard logoff. Pending offline queue storage must be encrypted and preserved when implemented.

## RFID boundaries
USB-C reader in Android HID keyboard mode can type into focused UID field; automatic scanner detection, length/format validation, noise suppression and genuine Rayfine 125 kHz SDK integration require hardware testing. Do not claim unverified cards are available. C1 BLE TEST role and A1/B1 last-timestamp logic are **unchanged**.
