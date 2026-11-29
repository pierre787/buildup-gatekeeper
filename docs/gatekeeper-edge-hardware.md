# GateKeeper Edge — selected hardware

## User-provided equipment

| Component | Recorded specification |
| --- | --- |
| Raspberry Pi | Described by the user as **“RPI 4+”**; exact model marking remains to be confirmed |
| Onboard memory | **4 GB RAM** |
| Existing card storage | **32 GB memory/storage card**; exact format, endurance grade, model and final role remain to be confirmed |
| Planned production storage | **One USB flash drive**, as proposed by the user; model and capacity not specified |
| Planned backup storage | **A separate USB flash drive**, as proposed by the user; model and capacity not specified |
| Relay assembly | **DIN-rail relay board with eight relays** |
| Pi connection | **40-pin GPIO header**, as specified by the user |
| UPS | Provided at the site |
| Wi-Fi | Provided at the site; SSID: **`Gatekeeper`** (case-sensitive) |
| Internet connection | Starlink; exact hardware and Ethernet handoff remain to be confirmed |
| Site router | **TP-Link Archer A6, Wi-Fi 5**, described by the user as up to 1.2 Gbps with a 1 Gbps WAN port |
| Wired distribution | Site PoE switch connected to an Archer A6 LAN port |
| Wireless terminals | **Two Android PDAs** connected to `Gatekeeper` |

This is the selected Edge hardware baseline. It supersedes the earlier proposed Pi 5/8 GB/NVMe configuration, not the preserved cloud version or the existing BLE timestamp rules.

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
- Keep database and MQTT ports off the public internet. The remote-access method remains a separate customer decision.

The stated Wi-Fi speed is the user's equipment specification, not a measured application-throughput guarantee. No router configuration or network acceptance test has been performed by documenting this layout.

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

## Production storage and daily backups

The user plans two USB flash drives, one for production and one for backups, and requires an automated backup script to run **every day**.

**Recommendation, not a changed hardware selection:** prefer a quality USB SSD for the production PostgreSQL workload rather than an ordinary USB stick. A separate backup flash drive can be considered after checking its capacity, endurance and restore performance. Actual device selection remains to be agreed.

A suggested layout is to keep the operating system on the existing card, put PostgreSQL data and WAL on the production USB device, and write backups to the second USB device. This layout has not been configured. Check the Pi's power budget, USB enclosure compatibility and whether a powered hub is needed.

The future backup implementation should:

- Run locally every day without internet, using a supervised scheduler such as a persistent systemd timer with catch-up after a missed run.
- Use a PostgreSQL-consistent backup method, such as `pg_dump` custom format, while normal scanning continues. Do not copy a live database directory as if it were a valid database backup.
- Include the database and the application/device configuration needed for recovery, with sensitive material protected and recovery keys stored separately.
- Verify the intended production and backup devices using stable identifiers and actual mount status. If the backup device is missing, fail visibly rather than writing into an empty mount directory on the system card.
- Avoid overlapping backup jobs, check free space, and publish a completed backup only after the backup and validation steps succeed.
- Retain multiple dated versions according to agreed capacity and retention limits; never delete the last known-good backup before a replacement has been validated.
- Record the last successful backup and failures locally, independent of Twilio availability.
- Include periodic restore tests into an isolated recovery database and documented recovery steps. A successful file copy or checksum alone is not proof that the application can be restored.

Daily backups can leave approximately a day's worth of recent changes at risk after production-drive failure. If that is unacceptable, agree on more frequent backups or a suitable WAL-based recovery design.

Two devices attached to the same Pi provide separation against some storage failures, not protection against theft, fire, compromise or every shared electrical failure. Recommend an additional rotated/off-device copy where practical. Do not format drives, migrate data or run a restore over production without separate approval.

This update records the backup requirement; no backup script or timer has yet been installed, run or represented as verified.

## Software and storage implications

- A Pi 4-class device with 4 GB RAM is a reasonable lab candidate for the proposed local services, subject to measurement with the actual gateway traffic and workload.
- Bounded BLE retention, log rotation, free-space monitoring and separate backups remain necessary on the selected production storage. Continuous raw BLE storage must not be allowed to grow without limit.
- Card endurance and recoverability should be validated; a UPS reduces abrupt power-loss risk but does not eliminate flash wear or replace backups.
- Confirm that the site's UPS powers the required network, gateways and signalling equipment as well as the Pi, and that local Wi-Fi continues functioning without WAN connectivity.
- Keep BLE, RFID, local identity checks and access operations independent of internet availability. Twilio SMS and remote access may be unavailable during an internet outage, as accepted by the user.

## Verification status

Specifications above were supplied by the user. Exact Pi identification, relay-board documentation, physical fit, storage suitability, wiring, GPIO behaviour and on-device performance remain **unverified**.

This update documents equipment only; it does not start the Edge conversion or authorize physical relay activation.
