---
name: PDA hardware target
description: User-provided reader description and its implications for RFID compatibility.
---

The user described the intended device as: “Rugged RFID PDA Integrated with 134.2KHz LF RFID and UHF RFID RAIN Reader working with Cloudfarm app”.

**Why:** This describes 134.2 kHz LF and UHF hardware, not confirmed 125 kHz EM4100/TK4100 support. Do not carry the starter's earlier 125 kHz assumption forward as a verified device capability.

**How to apply:** Treat the supplier's 134 kHz SDK as the LF integration candidate, subject to exact device/module confirmation. Treat UHF as a separate integration requiring its matching reader API. The exact PDA model, Android version and supported tag formats remain unconfirmed. Cloudfarm compatibility is the user's product description, not GateKeeper hardware acceptance.
