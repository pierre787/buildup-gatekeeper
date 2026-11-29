# Waveshare RPi Relay Board (B)

**Status: CANCELLED / NOT SELECTED for GateKeeper Edge.** The user rejected this board because of Pi cooling and available-space constraints. This document is retained for historical reference only. Do not use its GPIO mapping or active-low behaviour as the replacement's specification. No replacement board has been selected.

## Identification and sources

The user previously identified this as the eight-channel DIN-rail relay board under consideration for GateKeeper Edge; that selection has been withdrawn.

Manufacturer sources reviewed:

- [RPi Relay Board (B) wiki](https://www.waveshare.com/wiki/RPi_Relay_Board_(B))
- [Product specifications](https://www.waveshare.com/rpi-relay-board-b.htm)
- [Raspberry Pi library guidance](https://www.waveshare.com/wiki/Libraries_Installation_for_RPi)
- [Manufacturer user manual](https://files.waveshare.com/upload/6/6f/RPi_Relay_Board_%28B%29_User_Manual_EN.pdf) — reference link; not separately reviewed here.
- [Manufacturer schematic](https://files.waveshare.com/upload/d/db/RPi_Relay_Board_%28B%29_Schematic.pdf) — reference link; not separately reviewed here.

The existing user photograph remains in the [Edge hardware notes](gatekeeper-edge-hardware.md). Confirm the actual board revision and jumper positions before applying this mapping to hardware.

## Published control method

- Eight channels, connected through the Raspberry Pi 40-pin header.
- **Direct GPIO control**, not an I²C relay expander.
- **Active-low inputs:** driving the control LOW energizes the relay; HIGH is the inactive control level during normal powered operation.
- The yellow `Relay_JMP` jumpers select/connect relay control pins; Waveshare states the Pi can control the relays when the jumpers are connected.
- PCB control-pin labels use **BCM numbering**, not physical header numbering.

### Default pin mapping

Copied from the manufacturer's wiki; this is a pin reference, not a wiring instruction for live equipment.

| Relay channel | BCM GPIO | Physical header pin |
| --- | --- | --- |
| 1 | 5 | 29 |
| 2 | 6 | 31 |
| 3 | 13 | 33 |
| 4 | 16 | 36 |
| 5 | 19 | 35 |
| 6 | 20 | 38 |
| 7 | 21 | 40 |
| 8 | 26 | 37 |

Do not confuse, for example, BCM GPIO 5 with physical pin 5. Configure the selected GPIO backend using its documented Pi 5 line/numbering conventions rather than assuming older gpiochip indices.

## Published electrical and mechanical specifications

The product page lists:

- 5 V board supply.
- 3.3 V / 5 V trigger signals.
- SPDT contacts with normally open and normally closed terminals.
- Contact ratings up to 5 A at 250 V AC or 5 A at 30 V DC.
- Optocoupler isolation.
- The wiki identifies the mounting rail as 35 mm / C45.

These are vendor specifications, not approval for a particular load or installation. The board's trigger-voltage specification does **not** make Raspberry Pi GPIO pins 5 V tolerant. Check supply/ground arrangements, contact-terminal markings, isolation boundaries, actual load/inrush and protection against the schematic and physical board with qualified personnel. Do not infer available supply power from contact ratings.

## Pi 5, SSD and software considerations

Waveshare's wiki directs Bookworm users toward **lgpio**, while retaining older examples for other systems. Treat this as vendor guidance, not proof that every downloaded example supports the selected Pi 5 operating system and GPIO backend.

- Select a maintained Pi 5-compatible GPIO backend and validate its permissions, line numbering, ownership and cleanup.
- Do not blindly execute the vendor demo or web-control server: the demo intentionally cycles relays. Do not copy broad root access or world-writable-permission instructions into the application.
- Do not use the imported Sequent four-relay/I²C driver.
- Verify that the SSD adapter and enclosure leave access to the header and adequate clearance for the relay assembly and cooling.
- GateKeeper's logical red, green and buzzer assignments remain to be selected; do not automatically assign functions to channels 1–3.

## Safe-state and acceptance requirements

Active-low control makes startup and GPIO-release behaviour significant. A future driver should acquire/configure outputs with inactive levels without an avoidable low pulse, and perform best-effort safe cleanup. Software initialization is **not** a guarantee about boot, reset, brownout, crash, released GPIO or total power loss.

Before connecting operational loads, test the actual board with loads disconnected and verify startup/reboot/shutdown, process failure, loss of control, polarity, NO/NC behaviour and physical override. The intended safe state must be designed and verified for the actual wiring; do not assume all-off automatically means red-on or safe access/egress.

Only the vendor documentation has been reviewed. No demo was executed, no driver was installed and no GPIO or physical relay was activated.
