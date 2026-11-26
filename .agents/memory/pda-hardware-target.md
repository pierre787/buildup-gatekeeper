---
name: PDA hardware target
description: User-provided reader description and its implications for RFID compatibility.
---

The user initially described the intended device as: “Rugged RFID PDA Integrated with 134.2KHz LF RFID and UHF RFID RAIN Reader working with Cloudfarm app”.

The user subsequently confirmed: “the [PDA] comes with 125 and 134K readers. We use 125Khz, so lets use the 125Khz sdk.”

**Why:** The later confirmation supersedes the earlier inference based on the product title. GateKeeper uses 125 kHz; do not switch it to the supplied 134 kHz SDK.

**How to apply:** Integrate the supplier's 125 kHz package. Keep 134 kHz and UHF integration outside this scope. The exact PDA model, Android version and on-device validation remain unconfirmed. Hardware capability reported by the user is not a completed GateKeeper hardware acceptance test.
