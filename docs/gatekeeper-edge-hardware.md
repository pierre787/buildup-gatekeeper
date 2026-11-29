# GateKeeper Edge — selected hardware

## User-provided equipment

| Component | Recorded specification |
| --- | --- |
| Raspberry Pi | Described by the user as **“RPI 4+”**; exact model marking remains to be confirmed |
| Onboard memory | **4 GB RAM** |
| Storage | **32 GB memory/storage card**; exact format, endurance grade and model remain to be confirmed |
| Relay assembly | **DIN-rail relay board with eight relays** |
| Pi connection | **40-pin GPIO header**, as specified by the user |
| UPS | Provided at the site |
| Wi-Fi | Provided at the site; SSID: **`Gatekeeper`** (case-sensitive) |

This is the selected Edge hardware baseline. It supersedes the earlier proposed Pi 5/8 GB/NVMe configuration, not the preserved cloud version or the existing BLE timestamp rules.

## Relay-board reference photograph

![User-supplied eight-relay board reference](hardware/relay-board-reference.png)

The photograph is retained for layout and identification reference. It is not a wiring diagram, an exact model identification, or evidence of electrical compatibility.

Before selecting a driver or connecting loads, obtain the actual model and manufacturer documentation and verify:

- How the relays are addressed: direct GPIO, I²C, SPI or another interface.
- Header orientation, pin allocation and any jumpers or address settings.
- Board/coil power requirements, logic levels and isolation.
- Which contact terminals are common, normally open and normally closed.
- Contact ratings for the actual loads, including inrush and inductive-load protection.
- Relay states at boot, during service restart and on power loss.
- Mechanical fit and access to the required connectors.

Do not assume that the imported four-relay Sequent adapter supports this board. No GPIO assignments or relay-control software have been selected or enabled from this photograph. Physical wiring and any hazardous-voltage work require appropriately qualified verification.

## Software and storage implications

- A Pi 4-class device with 4 GB RAM is a reasonable lab candidate for the proposed local services, subject to measurement with the actual gateway traffic and workload.
- The 32 GB card makes bounded BLE retention, log rotation, free-space monitoring and separate backups important. Continuous raw BLE storage must not be allowed to grow without limit.
- Card endurance and recoverability should be validated; a UPS reduces abrupt power-loss risk but does not eliminate flash wear or replace backups.
- Confirm that the site's UPS powers the required network, gateways and signalling equipment as well as the Pi, and that local Wi-Fi continues functioning without WAN connectivity.
- Keep BLE, RFID, local identity checks and access operations independent of internet availability. Twilio SMS and remote access may be unavailable during an internet outage, as accepted by the user.

## Verification status

Specifications above were supplied by the user. Exact Pi identification, relay-board documentation, physical fit, storage suitability, wiring, GPIO behaviour and on-device performance remain **unverified**.

This update documents equipment only; it does not start the Edge conversion or authorize physical relay activation.
