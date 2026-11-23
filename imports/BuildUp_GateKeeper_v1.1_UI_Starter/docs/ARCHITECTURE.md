> **v1.0 AUTHORITATIVE BLE LOGIC:** Last valid NTP-synchronized observation timestamp from B1 means INSIDE; from A1 means OUTSIDE. Workers may pause indefinitely between readers. No compulsory pairing window, and no cooldown that suppresses genuine reversals. Sort by observation time and protect against duplicates, late data and equal-time ambiguity. `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` overrides earlier conflicting direction/window rules. Actual engine implementation remains pending.

> **v0.9 gateway-routing correction (overrides any older RSSI/allowlist passages below):** Gateway full MAC uniquely identifies OUTSIDE, INSIDE or TEST role. Do not use RSSI cutoffs to determine packet purpose or route in the app; gateway-side RSSI/prefix filters reduce AWS traffic and vary by token model. Validate full token MAC in the database. See `docs/GATEWAY_ROLE_CHANGE_V0_9.md` and `docs/GATEWAY_MQTT_FILTERING.md`.

# BuildUp! GateKeeper — Deployment architecture (MVP)

```
Minew E8/P1 -> three G1s (A outside / B inside / C test-only) -> AWS IoT Core
                                  |                  |
                              MQTT/TLS           MQTT/TLS
                                  v                  v
                      Replit Reserved VM        Pi 4 subscriber
                     (single Node process)      (existing Pi software)
                         BLE decoder                 |
                          database               I2C relay HAT
                          rules                   GREEN/RED/BUZZ
                            ^                        |
Android phone/Rayfine -> Wi-Fi HTTPS RFID scan       | MQTT status
                            |                         v
                    API / PostgreSQL         AWS IoT Core
                            |
                      React dashboard
                       Google login
```

## Three data flows

1. **RFID:** Android terminal calls authenticated POST `/api/v1/rfid/scans` over Wi-Fi/HTTPS with unique `eventId`, `siteCode`, `deviceCode`, `checkpointId`, `cardId`, `occurredAt`; backend validates registered terminal, maps enabled RFID credential to worker, records raw scan, generates passage and updates open presence session when appropriate.
2. **BLE:** G1 publishes to existing AWS IoT Core topic; Replit Reserved VM opens TLS MQTT connection using its *own certificate* and subscribes. The adapter processes each observation in a batch, preserving Sabeah's `Decoder()` and mapping MAC -> worker; it stores raw/decoded observations, with a new **not-yet-implemented** timestamp-sequence direction engine capable of generating passage candidates from A/B gateways 3 metres apart (never from test-only C).
3. **Pi signalling:** The Pi 4 is a command-only MQTT actuator. On a fresh, authenticated, unexpired `GREEN` command it switches RED off, GREEN on, sounds one short buzzer pulse, waits 5 seconds, and returns to RED. It never evaluates RSSI or worker direction. Mechanical override is independent physical wiring; the Pi reports heartbeat and responds to PING with PONG. Physical Sequent I2C relay driver must be verified on hardware.

## Important MQTT integration gap

The **G1 original JSON payload has not been supplied**. The topic name `/gw/ac233fc0e245/action` is supplied by the user, but its role as BLE observation topic must be verified by observing actual messages. The adapter accepts arrays and common object wrappers as provisional forms. Gateway code registration must match the gatewayCode derived from the message. No assumptions should be made about AWS IoT Core commands, topic direction or metadata schema.

## Raspberry Pi deployable package

`rpi-reference/previous-config.example.json` is a reference from earlier Pi installer. The standalone Pi installer is delivered separately as `BuildUp_GateKeeper_RPi_Installer_v0.1.zip`, and **does not yet implement Sequent SM-I-010 I2C driver**. DO NOT connect relays using this package as-is. Implement Pi HAT adapter after confirming voltage, pin mapping, and receiving relay HAT. Do not reuse AWS IoT private keys between G1, Pi and Replit.

## Security

- Google sign-in via Google Identity Services ID token verified by Google library on server; initial Super Admin account constrained by `ADMIN_GOOGLE_EMAIL`; subsequent users require explicit admin registration.
- Session cookie httpOnly, SameSite Lax, HTTPS-only in production.
- API device token is **one shared pilot token**, not field-production device provisioning. Rotate and move to per-device credentials, rate limiting and revocation before public installation.
- UIDs (EM4100) are clonable and are not an authentication factor adequate for door unlocking or life-safety-critical occupancy.
- Site authorization must be enforced on every API and data operation.
- No secrets included in ZIP. Configure all values as Replit Secrets. Store AWS certificates in secure deployment secrets/files outside source control.

## Limitations explicitly deferred

- Live Rayfine hardware SDK, as supplier docs pending. `android-reference` retains old USB keyboard wedge example but is not a compiled phone app.
- G1 MQTT message fixture; raw payload needed to verify decoding and timestamp details.
- Site Internet outage monitoring needs independent observer; backend cannot know whether app or entire site is offline from one telemetry source.
- Accurate overdue worker expected exit needs individual schedules or shift assignments; current MVP implements after-closing and device heartbeat alerts, not per-worker expected exit.
- Email/SMS provider dispatch and escalation not implemented; `notification_outbox` is schema only.
- Sequent physical relay driver is not included here.
- Security hardening, tenancy audits, backups, privacy policy, rate limiting and field acceptance must precede production use.

## Updated site capacity and LAN

- Planning baseline: **75 BLE E8 tokens and 1,000 RFID cards**, with a database growth allowance of at least **2,000 worker records** (not a hard system limit). Do not claim all cards/tokens are assigned or simultaneously present.
- G1-A outside and G1-B inside are **3 metres apart**, based on the owner's earlier successful test; direction by synchronized observation timestamps, not RSSI. Verify current hardware payload clocks and timing in a walk-through acceptance test.
- G1-C is inside the shack, **TEST_ONLY**, for touch-range identification and decoded battery assessment; owner-verified touching RSSI ~-20 to -25 dBm with configured gateway threshold >= -30 dBm, plus gateway-side 75-token MAC allowlist mirrored and enforced in GateKeeper.
- Wi-Fi: smart TV, native Android PDA, laptop. Wired CAT6 Ethernet: G1-A/B/C, Raspberry Pi 4, router/switch uplinks, Starlink router Ethernet handoff (Starlink dish cable depends on hardware).
- AWS IoT Core remains the MQTT broker; Replit Reserved VM hosts web/API/persistent subscriber and rules; Pi runs only relay signalling.
- Native Android Kotlin PDA is **not yet implemented** in this repo; the mobile web enrollment page does not satisfy the native requirement.

See `docs/DEVELOPMENT_PLAN.md` for staged hardware validation and release gates.
