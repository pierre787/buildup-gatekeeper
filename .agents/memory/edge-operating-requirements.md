---
name: Edge operating requirements
description: User-confirmed Pi/relay hardware, infrastructure, authentication and outage requirements for GateKeeper Edge.
---

For GateKeeper Edge:

- The user changed the Edge target to a Raspberry Pi 5 with an “SSD on board”. The exact kit, SSD interface/adapter, RAM and SSD capacity have not been selected; do not carry the former Pi 4's 4 GB RAM specification forward as confirmed.
- The Pi 5 SSD replaces the earlier USB-connected production SSD choice. Only one USB flash drive is needed, used exclusively for backups; its model and capacity were not specified.
- Automated backups must run at midnight (00:00) and noon (12:00) every day. The site's scheduling time zone remains to be confirmed before configuration.
- Use a DIN-rail relay board with eight relays, connected to the Pi's 40-pin GPIO header. The user supplied a reference photograph; the board model, control protocol, pin mapping and electrical requirements remain unverified.
- UPS will be provided at the site.
- Wi-Fi will be provided. The site SSID is exactly `Gatekeeper` (case-sensitive).
- The user selected a TP-Link Archer A6 Wi-Fi 5 router (described as up to 1.2 Gbps, with a 1 Gbps WAN port), routing the Starlink connection to the site's PoE switch and providing `Gatekeeper` Wi-Fi for two Android PDAs.
- The manager's laptop will use Wi-Fi and the TV wall PC will use wired Ethernet; both need browser access to the local web application.
- No Google authentication; strong local authentication is acceptable.
- SMS notifications use Twilio.
- No SMS and no remote access during an internet outage is acceptable, as long as the system continues working for on-site access, including BLE and RFID.
- The Edge design does not use AWS.

**Why:** The user explicitly confirmed these requirements while reviewing the local Raspberry Pi architecture.

**How to apply:** Keep site identity checks, access processing and the operational database local. Twilio and remote-access connectivity must not block access operations. Apply the local-authentication decision to Edge; preserve the existing cloud baseline rather than changing its Google authentication as part of these notes.

The user's Pi 5/SSD selection supersedes the former Pi 4-class plan. Verify that the SSD adapter, cooling and enclosure can coexist with the eight-relay board on the 40-pin header, and that the eventual driver supports Pi 5. Do not reuse the imported four-relay Sequent driver or assume direct GPIO relay control; verify the actual eight-relay board before implementing or energizing it.
