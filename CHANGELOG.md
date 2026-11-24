# Changelog

## v1.2.0 — PDA UI and sign-in integration starter
- Added Settings gear and persistent dark-mode, PDA name, PDA asset number and language settings.
- Added RFID UID scan/assignment field to new-worker registration; simulated scan plus keyboard-wedge input; proposed secure HTTPS save endpoint for authenticated operators.
- Added Google Credential Manager sign-in configuration with supplied OAuth client IDs; sign-in is gated on Replit backend verification.
- Added confirmation-based logout, wiping in-memory session; backend revocation pending.
- Added debug-only preview mode for emulator UI reviews; no data writes in preview mode.
- Pinned Android Gradle Plugin 8.13.0 and Gradle distribution 8.13 (JDK 17).
- Unchanged: Web, TV, BLE direction and physical Pi architecture from v1.1.

## Limitations
Cannot verify Android compile from this container because Android SDK, Gradle download and emulator are unavailable. Android Studio sync/build and actual Google/RFID/Replit E2E tests required. Original project lacked complete Gradle wrapper executable and JAR; import guide explains how to reuse those from the user's working v1.1 local project.
