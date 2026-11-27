---
name: Edge operating requirements
description: User-confirmed infrastructure, authentication and outage requirements for GateKeeper Edge.
---

For GateKeeper Edge:

- UPS will be provided at the site.
- Wi-Fi will be provided.
- No Google authentication; strong local authentication is acceptable.
- SMS notifications use Twilio.
- No SMS and no remote access during an internet outage is acceptable, as long as the system continues working for on-site access, including BLE and RFID.
- The Edge design does not use AWS.

**Why:** The user explicitly confirmed these requirements while reviewing the local Raspberry Pi architecture.

**How to apply:** Keep site identity checks, access processing and the operational database local. Twilio and remote-access connectivity must not block access operations. Apply the local-authentication decision to Edge; preserve the existing cloud baseline rather than changing its Google authentication as part of these notes.
