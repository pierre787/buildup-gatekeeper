> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

# GateKeeper lab test plan

## Available devices

- Raspberry Pi **4**
- Minew **G1** publishing MQTT into AWS IoT Core at `/gw/ac233fc0e245/action` (verify that it contains BLE observations)
- Minew E8 BLE tags
- Lights, buzzer and their existing power supply
- Android phone with Wi-Fi

## Missing / pending

- Sequent Microsystems **SM-I-010 four-channel relay HAT** (GPIO-less I2C design); compatible driver not in this Replit backend
- Rugged Rayfine Android handheld/SDK confirmation
- Optional inexpensive EM4100 reader for temporary Android phone

## Bring-up sequence

1. Register LAB site, G1 device (`ac233fc0e245`), Pi (`RPI-001`) and Android (`ANDROID-001`) on Replit.
2. Verify AWS MQTT payload in IoT Core Test MQTT Client; export an anonymized raw payload with 2+ tags. Confirm whether topic is BLE data stream and whether gateway metadata appears at index 0.
3. Test BLE decoder with actual captured frame; compare output MAC and RSSI against gateway; verify battery offset on E8.
4. Check Replit ingestion with `MQTT_ENABLED=true` using a **separate** AWS IoT certificate with scoped read access.
5. Test red/green/buzzer decisions *in simulator* at -80, -70, -60 dBm. Confirm that broadcasts do not cause repeated relay pulses.
6. On Pi 4, enable I2C, install SM-I-010 driver and safely wire low-voltage outputs after checking power supply/light/buzzer voltage and contact rating. Use local fail-safe state.
7. Compare Pi MQTT decisions to Replit observations.
8. Simulate Android RFID scan over Wi-Fi using `simulator/send.js`. Add phone hardware after card/reader arrives.
9. Disconnect gateway/site Wi-Fi and independently measure outage detection. Verify no false OFF_SITE inference.
10. Test after-closing notification rules using a test site. Outbound email/SMS service must be implemented separately.

**Safe wiring:** Do not power lights or buzzer from Raspberry Pi 3.3V GPIO; use separate rated power supply through isolated relay contacts, appropriate fuse and common-ground only where required by board design. For mains voltage, use qualified electrical installation.
