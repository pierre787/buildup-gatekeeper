# GateKeeper v0.4 — Shared RFID / BLE Worker Enrollment

## Scope
Authenticated enrollment works in the GateKeeper React web app **and in the browser on the Android PDA** (same responsive `/` application, select **Enroll Worker / PDA**). This is not yet an installed native Android enrollment screen. The PDA's physical RFID interface requires manufacturer keyboard-wedge or SDK integration.

## Required fields
First name, last name, employer, employee ID (unique per site), emergency contact name, emergency contact telephone, and RFID card number **or** BLE tag MAC (unique per site and type). All are mandatory.

## Procedure
1. Sign in with an approved Google account in a permitted enrollment role (Super Admin / Site Admin / Gate Operator).
2. Select site, open **Enroll Worker / PDA**, choose RFID CARD or BLE TOKEN.
3. Tap RFID card with configured keyboard-wedge reader, or enter ID; for BLE choose an **unassigned** MAC from observations in last 10 minutes or scan/enter the printed MAC.
4. Complete worker and emergency-contact details.
5. Confirm. Backend transaction creates worker, credential and audit entry together. If duplicate employee ID or credential, nothing is partially saved.

## Important
- BLE MAC discovery requires the G1 MQTT ingestion running and cannot prove which person owns a tag. Verify physical label / isolate one tag for registration.
- Use personal data retention and restricted access procedures for emergency contacts.
- Physical scanner-to-app interaction remains untested pending Rayfine SDK/keyboard mode.
- The existing legacy worker form is retained for compatibility but full enrollment uses the new unified route.
- Android browser must maintain the scan input's focus for keyboard-wedge reads; a future native screen can use the same authenticated enrollment endpoint after an appropriate operator auth flow is implemented.
- Production should add CSRF protection, role refresh from the database, and per-operator authorization auditing before real deployment.
