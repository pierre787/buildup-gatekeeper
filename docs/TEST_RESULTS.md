> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

# GateKeeper v0.7 acceptance log — to be completed in Replit and lab

| Phase | Initial status | Run date | Evidence / test log | Owner sign-off |
|---|---|---|---|---|
| 0. Bootstrap/auth | NOT REVERIFIED | | | |
| 1. Worker/card/token registry | NOT REVERIFIED | | | |
| 2. AWS BLE ingest | LAB CODE ONLY | | | |
| 3. A/B 3m timestamp direction | NOT IMPLEMENTED | | | |
| 4. G1-C test station | CODE PRESENT, LIVE TEST PENDING | | | |
| 5. RFID HTTP flow | STARTER CODE, E2E PENDING | | | |
| 6. Kotlin PDA APK | NOT IMPLEMENTED | | | |
| 7. Pi4 Sequent physical relay | SIMULATION ONLY | | | |
| 8. Alerts/monitoring | PARTIAL CODE | | | |
| 9. Site commissioning | NOT STARTED | | | |

Replit Agent must update this log after each phase and attach reproducible command output and (where needed) physical test recordings. Do not replace these initial statuses with PASS without evidence.
