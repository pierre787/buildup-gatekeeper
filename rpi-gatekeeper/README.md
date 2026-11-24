# BuildUp! GateKeeper Raspberry Pi 4 — controller package (v0.3 draft)

Target: Raspberry Pi OS Lite 64-bit, Python 3, AWS IoT Core MQTT over mTLS on TCP 8883.

## Setup
1. Flash a current 64-bit Raspberry Pi OS Lite image; enable SSH and update the system.
2. Unzip the project on the Pi and run `sudo bash install.sh` from this folder.
3. Replace `/etc/gatekeeper/config.json` placeholders. Place device-specific AWS IoT certificate, private key, and Amazon Root CA in `/etc/gatekeeper/certs/`. Configure a least-privilege AWS IoT policy for the command/ping subscriptions and status/pong publications. Never commit keys to Replit or the ZIP.
4. Start with `relay_driver: simulation`. Run `sudo systemctl enable --now gatekeeper-rpi`, inspect `journalctl -u gatekeeper-rpi -f`.
5. Send a valid JSON command: `{"command":"GREEN","commandId":"<unique-UUID>","issuedAt":"<UTC-ISO-8601>"}` to command topic. Expected: simulated GREEN, short beep, RED after 5 seconds.
6. Send `{"pingId":"<UUID>"}` to ping topic. Check the `pong` topic, and status heartbeats every 30 seconds.

## Hardware warning
Before setting `relay_driver` to `sequent`, install and verify the official Sequent Microsystems SM-I-010 4-relay driver and its actual Python API. The adapter currently assumes a `lib4rel4in.set_relay(stack,channel,state)` function and is **unverified**. Do not energize real relays until confirmed against the hardware and wired with proper low-voltage protection. A physical override is external to software. Default state is RED on normal boot and MQTT loss, subject to powered, correctly wired relays; the software cannot guarantee red if power is lost.

## Behaviour
- Pi never calculates BLE RSSI, worker identity or direction.
- Pi accepts only non-expired unique GREEN commands, lights green for 5 seconds, buzzes once, then returns to RED.
- During an active cycle additional commands are ignored. Commands should be non-retained MQTT messages.
- Sends MQTT heartbeat with relay state, MQTT state, Internet probe status, and responds to cloud PING with PONG.
- Local probe is informational. If broadband fails, the Pi cannot publish a new status via AWS IoT; the cloud must detect missing heartbeat independently.
- For reliable field safety, a physical override and wiring/fail-safe specification must be validated by qualified personnel.

## MQTT example topics
- `gatekeeper/site-001/rpi-gate-001/commands` cloud → Pi
- `gatekeeper/site-001/rpi-gate-001/ping` cloud → Pi
- `gatekeeper/site-001/rpi-gate-001/pong` Pi → cloud
- `gatekeeper/site-001/rpi-gate-001/status` Pi → cloud

## Internet/cloud distinction
`internetReachable` in the Pi status is its last successful external HTTPS test. Cloud-side independent API probes must report cloud egress health separately; HTTP from a browser can only show browser → API connectivity, not full site Internet health.
