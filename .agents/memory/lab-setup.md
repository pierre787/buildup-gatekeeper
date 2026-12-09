---
name: Lab equipment and network
description: User-reported assembled GateKeeper lab, distinct from the planned field installation.
---

The user reports an assembled, powered lab with networked equipment reachable:

- Primary Pi 5: 4 GB RAM, reported 32 GB SSD, reported OS Debian Linux 13.8 (verify `/etc/os-release` and `uname -m` on device).
- One Relay HAT and two red/green streetlights.
- Laptop with a USB RFID reader for card reads inside the shack.
- Windows 11 mini PC connected to a TV.
- One PoE switch and an internet-connected Wi-Fi router.
- Optional development Pi 4: 4 GB RAM, 32 GB USB storage.
- Lab SSID is `Tfactory`; one DHCP LAN uses `192.168.0.x`. No actual device addresses, mask or reservations were supplied.
- Three Minew G1 gateways on Pi 5 Mosquitto (`192.168.0.106:1883`): A1 (OUTSIDE) = `ac233fc0e22b`, B1 (INSIDE) = `ac233fc0e233` (walk-test validated at `-45 dBm`, millisecond UTC timestamps, `iBeacon` JSON array payload on `/gw/<mac>/status`), and G3 (C1 TEST ONLY) = `ac233fc0e245` (live E8 `rawData` battery decoding validated: `0201060303E1FF1216E1FFA10364FFA20080FF48FC64AA3F23AC` → `E8`, `100%` battery).
- Three BLE 5.0 tokens (tested MACs `AC233FAA64FC` and `AC233FAA64F6`; ~0.91 s advertising interval observed; 2-worker walk test confirmed independent MAC tracking; vehicle lanes at 10 km/h will need 200–300 ms advertising + 5–8 m spacing) and three RFID test cards. The cards were described as “125Hz”; prior target is 125 kHz, so verify the actual specification.

**Why:** The user supplied this as the current physical lab setup. It is not confirmation of application installation, MQTT data flow, electrical acceptance or WAN-outage testing.

**How to apply:** Use these facts when preparing lab commissioning. Do not replace the field `Gatekeeper` SSID with `Tfactory`, treat the optional Pi 4 as HA, or assume the Android PDA SDK works with the USB reader. PDA availability, backup media, UPS and remote-support configuration were not confirmed by this inventory.
