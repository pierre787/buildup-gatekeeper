---
name: Edge operating requirements
description: User-confirmed Pi/relay hardware, infrastructure, authentication and outage requirements for GateKeeper Edge.
---

For GateKeeper Edge:

- The user changed the Edge target to a Raspberry Pi 5 with an “SSD on board”. The exact kit, SSD interface/adapter, RAM and SSD capacity have not been selected; do not carry the former Pi 4's 4 GB RAM specification forward as confirmed.
- The Pi 5 SSD replaces the earlier USB-connected production SSD choice. Only one USB flash drive is needed, used exclusively for backups; its model and capacity were not specified.
- The site time zone is Montréal, Canada: use `America/Toronto` (Eastern Time, EST/EDT). Automated backups must run at local midnight (00:00) and noon (12:00) every day, following daylight-saving changes rather than a fixed UTC offset.
- The user cancelled Waveshare RPi Relay Board (B) because of Pi cooling and available-space issues, then selected a four-channel replacement by photograph (CH1–CH4). Its exact model, interface specifications, quantity and compatibility remain unconfirmed. Do not carry the cancelled board's GPIO mapping, active-low polarity or header arrangement into the replacement design, or assume the earlier eight-relay count.
- The user supplied relay pins “22,23,24,25”. Preserve these as reported board labels pending numbering confirmation, not automatically BCM or physical header numbers. The photo appears to use wiringPi labels; manufacturer/hardware verification remains required.
- UPS will be provided at the site.
- Wi-Fi will be provided. The site SSID is exactly `Gatekeeper` (case-sensitive).
- The user selected a TP-Link Archer A6 Wi-Fi 5 router (described as up to 1.2 Gbps, with a 1 Gbps WAN port), routing the Starlink connection to the site's PoE switch and providing `Gatekeeper` Wi-Fi for two Android PDAs.
- The manager's laptop will use Wi-Fi and the TV wall PC will use wired Ethernet; both need browser access to the local web application.
- No Google authentication; strong local authentication is acceptable.
- There are two operational user groups: Gate Agents use the Gatekeeper PDA app only; Site Supervisors use Gatekeeper View only, the iOS/Android dashboard and search/details app.
- The user prefers dedicated installable mobile apps for Gatekeeper View as the more professional presentation. Do not substitute the earlier proposed PWA as the primary supervisor interface.
- Delivery is Android-first: prioritize Gatekeeper View for Android alongside Gatekeeper PDA to complete the Android kit first. Gatekeeper View for iOS is a later phase, not cancelled.
- SMS notifications use Twilio.
- No SMS and no remote access during an internet outage is acceptable, as long as the system continues working for on-site access, including BLE and RFID.
- The Edge design does not use AWS.
- Remote support must use Raspberry Pi Connect, restricted to the designated ThingsFactory support account only. The exact permitted account is documented in the architecture. Off-site Gatekeeper View remains required through a separate authenticated, read-only HTTPS route; its provider remains undecided. Supervisors have no Pi Connect access. Do not treat Connect as a native-app HTTPS API endpoint.

**Why:** The user explicitly confirmed these requirements while reviewing the local Raspberry Pi architecture.

**How to apply:** Keep site identity checks, access processing and the operational database local. Twilio and remote-access connectivity must not block access operations. Apply the local-authentication decision to Edge; preserve the existing cloud baseline rather than changing its Google authentication as part of these notes.

The user's Pi 5/SSD selection supersedes the former Pi 4-class plan. The replacement relay arrangement must preserve cooling and enclosure space; do not assume another GPIO HAT or automatically revert to the imported Sequent driver. Select and validate the actual interface, driver and safe boot/crash behaviour before authorizing real relay operation.
