> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

# Gateway role routing change (v0.9)

**Supersedes:** former RSSI boundary 22/30, test-station min RSSI setting, and assumption that all packets with prefix 24E are registered tags.

- Assign real full gateway MACs at installation: G1-A = OUTSIDE, G1-B = INSIDE, G1-C = TEST. Do not infer role from token RSSI or the token MAC.
- Gateway onboard filters may be different across token models. They are configured outside GateKeeper and reduce traffic to AWS.
- Preserve received RSSI for troubleshooting only; remove all application RSSI threshold inputs and direction/battery-test routing based on RSSI.
- Verify full token MAC against the 75 active registered E8 tokens and decode the correct model.
- A/B: timestamp-based passage inference, 3 m spacing. C: token ID and battery test only.
- 1000 RFID cards: independent Wi-Fi native Kotlin PDA entry/exit workflow.
- Complete field testing before relying on automatic occupancy for emergency accountability.

**Migration:** migrate existing PostgreSQL schema and register gateway MACs/roles; do not confuse physical G1 filtering with backend business validation.
