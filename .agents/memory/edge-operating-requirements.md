---
name: Edge operating requirements
description: User-confirmed Pi/relay hardware, infrastructure, authentication and outage requirements for GateKeeper Edge.
---

For GateKeeper Edge:

- The user changed the Edge target to a Raspberry Pi 5 with an “SSD on board”. The exact kit, SSD interface/adapter, RAM and SSD capacity have not been selected; do not carry the former Pi 4's 4 GB RAM specification forward as confirmed.
- The Pi 5 SSD replaces the earlier USB-connected production SSD choice. Only one USB flash drive is needed, used exclusively for backups; its model and capacity were not specified.
- The site time zone is Montréal, Canada: use `America/Toronto` (Eastern Time, EST/EDT). Automated backups must run at local midnight (00:00) and noon (12:00) every day, following daylight-saving changes rather than a fixed UTC offset.
- The user identified the eight-relay DIN-rail board as Waveshare RPi Relay Board (B) and supplied its official wiki. Manufacturer documentation specifies direct GPIO control, active-low inputs and a default channel pin map; this is not the imported Sequent/I²C board. Physical revision, Pi 5 operation, wiring and safe startup remain unverified.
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

The user's Pi 5/SSD selection supersedes the former Pi 4-class plan. Verify that the SSD adapter, cooling and enclosure can coexist with the eight-relay board on the 40-pin header, and that the eventual GPIO backend supports Pi 5. Follow Waveshare's active-low GPIO documentation rather than the imported four-relay Sequent driver; validate boot/crash behaviour with loads disconnected before authorizing real relay operation.
