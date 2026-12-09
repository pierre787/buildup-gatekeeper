# GateKeeper — current lab setup

## Reported status

The user reports that the equipment is powered, connected and reachable on the lab LAN. This is a user-reported physical setup, not an independent connectivity check or completed software/hardware acceptance test.

Keep this lab inventory separate from the planned field installation. The lab SSID is **`Tfactory`**; the previously specified site SSID **`Gatekeeper`** has not been cancelled.

## Inventory

| Equipment | Lab configuration / status |
| --- | --- |
| Primary controller | **Raspberry Pi 5, 4 GB RAM, 32 GB SSD**, verified OS **Debian GNU/Linux 13 (trixie)** (`/usr/bin/pinctrl`, `/usr/bin/gpioset`, `/usr/bin/gpioinfo` present); LAN IP **`192.168.0.106`** |
| Relay | **One 4-channel Relay HAT** mounted on Pi 5; **CH1 (P25 → BCM GPIO 26)** verified **Active-LOW** (`dl` = ON, `dh`/`ip` = OFF). Confirmed channel assignments: **CH1 (GPIO 26) = Entrée (`G1/A1 → G2/B1`, green 2 s default then red)**, **CH2 (GPIO 19) = Sortie (`G2/B1 → G1/A1`, green 2 s default then red)**; both default to **RED** on `NC`. Green-to-red reset delay is configurable in Web App Settings (`1–30 s`, default `2 s`) alongside low-battery alarm (`5–50%`, default `20%`). **Multi-passenger vehicle rule:** the first token completing a passage latches the matching relay GREEN for the configured cycle (subsequent passengers are still counted individually in presence, without re-triggering or mixing Relay 1 / Relay 2 during the active green cycle) |
| Signals | **Two red/green streetlights**; channel assignments, load specifications and electrical/safe-state tests not yet recorded |
| Shack RFID station | **One laptop with a USB RFID reader**, verified as **HID keyboard emulation (Cas A)** — types **10-digit decimal card IDs with 3 leading zeros** (`000xxxxxxx`) directly into browser input fields with no driver required; GateKeeper stores RFID identifiers as strings so leading zeros are preserved |
| TV station | **One Windows 11 mini PC connected to a TV**, for the TV application presentation |
| Wired network | **One PoE switch** |
| Optional development controller | **Raspberry Pi 4, 4 GB RAM, 32 GB USB storage**, available for development if needed; not an automatic standby/replica |
| Router / Wi-Fi | One internet-connected Wi-Fi router; SSID **`Tfactory`**. Lab router model not specified |
| Addressing | One LAN using DHCP, addresses reported as **`192.168.0.x`**; actual subnet mask, gateway, leases and reservations not yet recorded |
| BLE gateways | **Three Minew G1 gateways** connected to local Mosquitto on Pi 5 (`192.168.0.106:1883`): **A1 (OUTSIDE) = `ac233fc0e22b`**, **B1 (INSIDE) = `ac233fc0e233`** (two-way & two-token walk tests validated at `-45 dBm`), and **G3 / C1 (TEST ONLY) = `ac233fc0e245`** (live E8 `rawData` battery decoding validated: `AC233FAA64FC` decoded `100%` at `-23 dBm`) |
| RFID test media | **Three test cards**, reported as “125Hz”; the prior reader/SDK target is **125 kHz**, so confirm reader/card specifications rather than treating these units as equivalent |
| BLE test media | **Three BLE 5.0 tokens** (validated walk-test MACs: `AC233FAA64FC`, `AC233FAA64F6`; third token pending) |

## Integration implications

- Physical equipment availability now permits lab commissioning, but it does not establish that the GateKeeper application stack is installed on either Pi.
- The Pi 5 is the primary lab controller. Use the Pi 4 only as an optional isolated development system unless a different role is explicitly approved.
- The USB reader is a separate integration from the Android PDA's supplier SDK. Determine whether it is a keyboard-emulation reader, serial device or vendor-specific USB device, and verify card-ID format/leading-zero handling before implementing its workflow.
- Do not infer that the two Android PDAs have arrived from this inventory; their lab availability was not reported. The USB reader does not cancel the PDA plan.
- The three G1s can serve the intended A1 OUTSIDE, B1 INSIDE and C1 TEST ONLY roles after explicit identity/role registration and configuration. Do not invent MAC addresses, MQTT credentials or topic/payload formats.
- The two physical signals do not establish the number of independent output circuits needed. Confirm voltage/current, wiring and channel assignments before energizing outputs.
- The backup USB, UPS coverage and Pi Connect configuration were not reported in this update; their earlier requirements remain, without assuming installation or cancellation.
- A 32 GB production drive requires capacity/retention planning for the OS, PostgreSQL, logs and raw BLE observations. Do not assume unbounded recording or silently delete data to free space.

## Validated BLE lab findings

- **Two-worker test (`AC233FAA64FC` + `AC233FAA64F6` at `-45 dBm`):** Both tokens are tracked independently by full MAC with no cross-talk when walking together. A 1 ms dual-reception bounce was observed once on `AC233FAA64F6` when the lab gateways were closer than 3 m; calibrate the hardware RSSI filter on the actual 3 m field spacing.
- **No pause required & U-turns:** The 5–10 s pause was for lab log readability only. In operation, A1→B1→A1 U-turns record both transitions immediately without a cooldown, keeping final occupancy accurate.
- **Vehicle passage at 10 km/h (2.78 m/s):** The Pi 5 and Mosquitto handle millisecond timestamps without issue, but the current token advertising interval (~0.91 s observed in lab captures) and `-45 dBm` filter are too slow/narrow for a 10 km/h vehicle with metal-body attenuation (10–20 dB). For vehicle lanes, configure tokens to **200–300 ms** advertising (e.g. via Minew BeaconSET+), plan **5–8 m** A1/B1 spacing, and calibrate a wider vehicle-lane RSSI threshold (around `-55` to `-65 dBm`) on site.
- **Real-time calculation model (Edge BLE worker):** Keep active token state (`token_mac -> { side, last_timestamp, last_gateway }`) and gateway roles in **RAM** for sub-millisecond timestamp comparison and relay triggering, while persisting transitions and latest state to **PostgreSQL on the SSD** so site occupancy survives reboots and power loss.
- **Battery decoding (`decoder-pc-resi.js` vs lab captures):** Verified live on **G3 / C1 (`ac233fc0e245`)** with `Upload unknown = YES`: token `AC233FAA64FC` emitted `rawData: 0201060303E1FF1216E1FFA10364FFA20080FF48FC64AA3F23AC` (Minew `0xFFE1` E8 frame ending in `23AC`, battery byte `0x64` = **100%**). See the [BLE battery decoding guide](gatekeeper-ble-battery-decoding.md) and `artifacts/api-server/src/lib/gatekeeper/ble-decoder.ts`.

## Recommended next commissioning step

Follow the [lab commissioning guide](gatekeeper-lab-commissioning.md):

1. Verify the Pi 5 OS variant, architecture, 32 GB SSD free space, LAN IP and `America/Toronto` clock on the Pi.
2. Add a DHCP reservation on the lab router for the Pi 5's `192.168.0.x` IP.
3. Install and secure local Mosquitto with username/password authentication.
4. Point **one G1 gateway** and **one BLE 5.0 token** at the Pi's Mosquitto broker and capture the raw MQTT topic and JSON payload to verify timestamp fields and decoding before expanding to all three G1s.

Subsequent acceptance must cover actual RFID reads, the TV dashboard, verified signal control, backups, and operation with WAN disconnected. No configuration, application deployment, device command or relay activation was performed by recording this inventory.
