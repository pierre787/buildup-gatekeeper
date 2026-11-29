---
name: Edge operating requirements
description: User-confirmed Pi/relay hardware, infrastructure, authentication and outage requirements for GateKeeper Edge.
---

For GateKeeper Edge:

- The user selected an “RPI 4+” with 4 GB onboard RAM and a 32 GB memory/storage card. Confirm the exact board model and card format rather than assuming them.
- The user selected a USB SSD for production storage, replacing the earlier proposed production USB flash drive. Keep a separate USB flash drive for backup storage; drive models and capacities were not specified.
- An automated backup script must run every day.
- Use a DIN-rail relay board with eight relays, connected to the Pi's 40-pin GPIO header. The user supplied a reference photograph; the board model, control protocol, pin mapping and electrical requirements remain unverified.
- UPS will be provided at the site.
- Wi-Fi will be provided. The site SSID is exactly `Gatekeeper` (case-sensitive).
- The user selected a TP-Link Archer A6 Wi-Fi 5 router (described as up to 1.2 Gbps, with a 1 Gbps WAN port), routing the Starlink connection to the site's PoE switch and providing `Gatekeeper` Wi-Fi for two Android PDAs.
- No Google authentication; strong local authentication is acceptable.
- SMS notifications use Twilio.
- No SMS and no remote access during an internet outage is acceptable, as long as the system continues working for on-site access, including BLE and RFID.
- The Edge design does not use AWS.

**Why:** The user explicitly confirmed these requirements while reviewing the local Raspberry Pi architecture.

**How to apply:** Keep site identity checks, access processing and the operational database local. Twilio and remote-access connectivity must not block access operations. Apply the local-authentication decision to Edge; preserve the existing cloud baseline rather than changing its Google authentication as part of these notes.

The selected hardware supersedes the assistant's earlier Pi 5/8 GB/NVMe recommendation. Do not reuse the imported four-relay Sequent driver or assume that a 40-pin connection means direct GPIO relay control; verify the actual eight-relay board before implementing or energizing it.
