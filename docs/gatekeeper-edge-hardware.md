# GateKeeper Edge — selected hardware

## Current lab installation

The user now reports an assembled lab with a **Pi 5 / 4 GB RAM / 32 GB SSD**, a Relay HAT, two red/green signals, USB-reader laptop, Windows 11 TV PC, PoE switch, optional Pi 4 development unit, three G1s, three RFID test cards and three BLE tokens. Lab Wi-Fi is **`Tfactory`**, with DHCP addresses **`192.168.0.x`**. The gateways respond but are **not configured for MQTT yet**.

See the [current lab inventory and verification boundaries](gatekeeper-lab.md). This does not silently replace the field network/SSID or establish that the software stack, relay wiring and offline behaviour are accepted.

## User-provided equipment

| Component | Recorded specification |
| --- | --- |
| Raspberry Pi | **Raspberry Pi 5**, replacing the former Pi 4-class selection; exact kit to be confirmed |
| Onboard memory | **4 GB confirmed for the lab Pi 5**; a separate final field configuration has not been specified |
| Previously specified card | **32 GB memory/storage card**; whether it is retained for setup/recovery in the Pi 5 installation remains to be confirmed |
| Selected production storage | **SSD attached to the Pi 5**; lab unit reported as **32 GB SSD**. Kit, interface/adapter, model and any separate field capacity remain unconfirmed |
| Planned backup storage | **One USB flash drive, exclusively for backups**; model and capacity not specified |
| Relay assembly | **User-selected four-channel board shown below**, labelled CH1–CH4. Exact manufacturer/model and quantity are unconfirmed; do not assume the earlier eight-relay arrangement |
| Relay interface | User reports pins **22, 23, 24, 25**; photograph shows P22–P25 labels consistent with wiringPi numbering. See the provisional conversion below; supply, polarity, actual wiring and Pi 5 driver compatibility remain unverified |
| UPS | Provided at the site |
| Wi-Fi | Provided at the site; SSID: **`Gatekeeper`** (case-sensitive) |
| Internet connection | Starlink; exact hardware and Ethernet handoff remain to be confirmed |
| Site router | **TP-Link Archer A6, Wi-Fi 5**, described by the user as up to 1.2 Gbps with a 1 Gbps WAN port |
| Wired distribution | Site PoE switch connected to an Archer A6 LAN port |
| Wireless terminals | **Two Android PDAs** connected to `Gatekeeper` |
| Manager workstation | Laptop connected by site Wi-Fi |
| Wall display | TV wall PC connected by Ethernet; browser access to the local app |
| Site time zone | **Montréal, Canada — `America/Toronto`**, Eastern Time with EST/EDT changes |

This is the selected Edge hardware baseline. The Pi 5/SSD choice supersedes the former Pi 4 and USB-production-SSD plan, not the preserved cloud version or the existing BLE timestamp rules. The lab's RAM/storage capacities are now user-reported facts; other earlier recommendations are not proof of purchased or validated field hardware.

## Pi 5 SSD and relay-board compatibility

A standard Pi 5 does not have an integrated SSD socket. The selected kit must supply a suitable SSD connection, such as a compatible PCIe-to-M.2 NVMe adapter; confirm the exact interface rather than treating every M.2 drive as compatible.

Before purchasing or assembling the kit, verify:

- SSD model, supported interface, adapter and boot support.
- Whether the adapter uses the GPIO header for power or mounting and which connections the eventual relay module requires.
- Header access, mounting positions and clearance for the adapter, cooling, enclosure and any future relay connection; do not assume a stacked relay board.
- Pi 5 power-supply requirements and total power budget, including the backup device.
- Actual replacement relay interface/driver support on Pi 5; physical fit alone does not establish software or electrical compatibility.

No kit, GPIO layout, cooling arrangement or relay driver has been validated.

## Intended site network

```text
Starlink Ethernet handoff
          |
          v
Archer A6 WAN port
          |
          +-- LAN port --> PoE switch --> wired site equipment
          |
          +-- Wi-Fi SSID: Gatekeeper
                    +-- Android PDA 1
                    +-- Android PDA 2
```

The router, Starlink connection, PoE switch and two Wi-Fi PDAs are user-selected. Connecting the Pi and BLE gateways by Ethernet through the switch is the recommended Edge arrangement, subject to the actual equipment and power requirements.

Installation and acceptance checks:

- Confirm the Archer A6 hardware revision/firmware and the Ethernet handoff required by the actual Starlink equipment. Do not assume a particular Starlink adapter or bypass configuration.
- Use the Archer's WAN port for the Starlink handoff and a LAN port for the PoE-switch uplink.
- Allow both PDAs to reach the Pi's local HTTPS API. An isolated guest SSID or restrictive client-isolation setting must not prevent the required local connection.
- Reserve stable local addresses for the Pi and gateways and verify local name resolution without internet.
- Verify PDA Wi-Fi coverage at actual work positions and that Android stays connected to the site network when it reports no internet.
- Test operation with the Starlink/WAN link disconnected while leaving the local router, switch and Pi powered. DHCP, local web access, authentication and BLE/RFID processing must not depend on WAN availability in the completed Edge edition.
- Include the Archer, switch, Pi and required gateway/signalling power in the UPS coverage. Validate each PoE device's power compatibility; a standard Pi Ethernet connection alone does not provide PoE power.
- Keep database and MQTT ports off the public internet. Raspberry Pi Connect is selected for restricted support access; the separate HTTPS route for off-site Gatekeeper View remains to be selected and configured.

The stated Wi-Fi speed is the user's equipment specification, not a measured application-throughput guarantee. No router configuration or network acceptance test has been performed by documenting this layout.

## Selected four-channel relay board

The user selected this replacement from the supplied photograph:

![User-selected four-channel relay board, exact model pending](hardware/selected-four-channel-relay.png)

The photograph shows four channels labelled CH1–CH4 with NC/COM/NO contact terminals. The user supplied the relay pins as **22, 23, 24, 25**. The photograph's jumper labels pair CH1 with P25, CH2 with P24, CH3 with P23 and CH4 with P22; the header labelling is consistent with **wiringPi numbering**, not physical header numbering.

The user's additional close-up confirms that printed channel order:

![User-provided close-up of P25/CH1, P24/CH2, P23/CH3 and P22/CH4](hardware/relay-pin-label-closeup.png)

### Provisional pin interpretation — not wiring approval

If those Pxx labels use wiringPi numbering, the conversion is:

| Relay channel shown | Board / wiringPi label | BCM GPIO | Physical 40-pin header position |
| --- | --- | --- | --- |
| CH1 | P25 | [26](https://pinout.xyz/pinout/pin37_gpio26) | 37 |
| CH2 | P24 | [19](https://pinout.xyz/pinout/pin35_gpio19) | 35 |
| CH3 | P23 | [13](https://pinout.xyz/pinout/pin33_gpio13) | 33 |
| CH4 | P22 | [6](https://pinout.xyz/pinout/pin31_gpio6) | 31 |

These standard numbering conversions are reference-checked; the exact board wiring and jumper configuration are not. Do not configure BCM GPIO 22–25 merely because the board labels say P22–P25, and do not interpret them as physical header pins. The channel-to-red/green/buzzer assignments remain undecided.

Exact manufacturer/model, numbering convention, jumper routing, supply requirements, logic levels, active polarity, safe load ratings and Pi 5 driver support still require the product documentation and hardware verification. This does not select a wiringPi software dependency or authorize energizing any relay.

Cooling/enclosure/SSD-adapter clearance and safe boot/crash/power-loss states remain to be verified. Selecting this photo does not establish that the previous cooling/space constraints are resolved. No driver or wiring has been approved.

## Cancelled relay-board reference

**Waveshare RPi Relay Board (B) is no longer selected.** The user cancelled it because of Pi cooling and available-space issues. The four-channel board pictured above is the selected replacement, but its exact identity and electrical interface still require confirmation.

![Historical user photograph of the cancelled eight-relay board](hardware/relay-board-reference.png)

The photograph and [Waveshare technical reference](waveshare-relay-board-b.md) are retained as historical documentation only. Their direct-GPIO, active-low and pin-mapping details apply to that cancelled model, not the newly selected board.

Before selecting a replacement driver or connecting loads, obtain the actual replacement's documentation and verify:

- The actual control interface, jumper arrangement and pin/terminal mapping.
- Header orientation, pin allocation and any jumpers or address settings.
- Board/coil power requirements, logic levels and isolation.
- Which contact terminals are common, normally open and normally closed.
- Contact ratings for the actual loads, including inrush and inductive-load protection.
- Relay states at boot, during service restart and on power loss.
- Mechanical fit and access to the required connectors.

Do not automatically revert to the imported four-relay Sequent adapter or reuse Waveshare's GPIO assignments. GateKeeper's red/green/buzzer channel assignments remain undecided and no relay-control software has been enabled. Physical wiring and any hazardous-voltage work require appropriately qualified verification.

## Production storage and twice-daily backups

The user selected a **Pi 5 with an attached SSD for production**, replacing the previous USB-production-SSD choice. **Only one USB flash drive is needed, used exclusively for backups.** Automated backups must run at **midnight (00:00) and noon (12:00) every day**.

The user confirmed **Montréal, Canada** as the site time zone. Configure scheduling explicitly with **`America/Toronto`**, which covers Montréal's Eastern Time and EST/EDT transitions. Interpret midnight and noon as local wall-clock times, not fixed UTC hours. The Pi scheduler has not yet been configured.

The SSD is intended for the production PostgreSQL workload. Confirm both drives' models and capacities, and validate the backup flash drive's endurance and restore performance before deployment.

A proposed layout is to boot and run the operating system and PostgreSQL data/WAL from the SSD, subject to the selected kit's boot support, and write both scheduled backups to the single backup USB device. The earlier 32 GB card could serve as setup/recovery media if retained. This layout has not been configured or authorized for formatting or data migration.

The future backup implementation should:

- Run locally at 00:00 and 12:00 every day in `America/Toronto` without internet, using a supervised scheduler such as a persistent systemd timer with catch-up after a missed run.
- Use a PostgreSQL-consistent backup method, such as `pg_dump` custom format, while normal scanning continues. Do not copy a live database directory as if it were a valid database backup.
- Include the database and the application/device configuration needed for recovery, with sensitive material protected and recovery keys stored separately.
- Verify the intended production and backup devices using stable identifiers and actual mount status. If the backup device is missing, fail visibly rather than writing into an empty mount directory on the system card.
- Avoid overlapping backup jobs, check free space, and publish a completed backup only after the backup and validation steps succeed.
- Retain multiple dated versions according to agreed capacity and retention limits; never delete the last known-good backup before a replacement has been validated.
- Include both date and time in backup identifiers so the midnight and noon versions do not overwrite one another.
- Record the last successful backup and failures locally, independent of Twilio availability.
- Include periodic restore tests into an isolated recovery database and documented recovery steps. A successful file copy or checksum alone is not proof that the application can be restored.

The requested schedule has a nominal 12-hour interval rather than a full day. Actual recovery exposure depends on the last successful backup, backup duration and any missed/failed runs; local daylight-saving changes can also alter elapsed intervals. This is not continuous replication or a guarantee of a maximum 12-hour data loss.

Two devices attached to the same Pi provide separation against some storage failures, not protection against theft, fire, compromise or every shared electrical failure. Recommend an additional rotated/off-device copy where practical. Do not format drives, migrate data or run a restore over production without separate approval.

This update records the backup requirement; no backup script or timer has yet been installed, run or represented as verified.

## Software and storage implications

- Validate the Pi 5 configuration with the actual gateway traffic and workload after selecting RAM, SSD and cooling; do not treat the change of board as a performance acceptance test.
- Bounded BLE retention, log rotation, free-space monitoring and separate backups remain necessary on the selected production storage. Continuous raw BLE storage must not be allowed to grow without limit.
- Card endurance and recoverability should be validated; a UPS reduces abrupt power-loss risk but does not eliminate flash wear or replace backups.
- Confirm that the site's UPS powers the required network, gateways and signalling equipment as well as the Pi, and that local Wi-Fi continues functioning without WAN connectivity.
- Keep BLE, RFID, local identity checks and access operations independent of internet availability. Twilio SMS and remote access may be unavailable during an internet outage, as accepted by the user.

## Verification status

Selections above were supplied by the user. The Waveshare reference is historical and does not specify the replacement. The replacement relay module/interface, exact Pi 5 kit, RAM, SSD adapter/capacity, physical fit, storage suitability, actual wiring, safe control behaviour and on-device performance remain **unverified**.

This update documents equipment only; it does not start the Edge conversion or authorize physical relay activation.
