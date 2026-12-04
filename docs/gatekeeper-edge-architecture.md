# GateKeeper Edge — complete architecture sketch

**Status: proposed design for review, not an installed or fully tested system.**

**Lab update:** Equipment is now assembled and user-reported reachable on a `192.168.0.x` DHCP LAN, SSID `Tfactory`, including a Pi 5 with 4 GB RAM and a reported 32 GB SSD. The three G1s are not yet configured for MQTT. See the [current lab inventory](gatekeeper-lab.md); physical availability does not mean the proposed software/services below are deployed. The diagram remains the proposed field architecture, not an acceptance record of the lab.

**Confirmed remote-support decision:** Use **Raspberry Pi Connect**, with access restricted to **support@thingsfactory.com**. This records the required restriction; no account has been linked or access configured.

**Confirmed supervisor decision:** Keep off-site Gatekeeper View access. It uses a separate authenticated, read-only HTTPS API route; its provider/domain remain undecided. Supervisors receive no Pi Connect or remote operating-system access.

Pi Connect provides remote shell/screen-sharing sessions, not the native viewer app's HTTPS API endpoint. On Raspberry Pi OS Lite, Connect supports remote shell; screen sharing requires a compatible desktop setup. Neither access path has been configured or deployed by documenting these requirements. See the [official Pi Connect documentation](https://www.raspberrypi.com/documentation/services/connect.html).

This consolidates the user's confirmed Edge requirements. It preserves the cloud-oriented version and does not authorize migration, purchases, relay activation or deployment. Some services below are recommendations awaiting implementation, not current capabilities.

![GateKeeper Edge architecture](architecture/gatekeeper-edge.svg)

The SVG above is the editable, Git-tracked diagram. PNG/PDF exports for sharing are generated from it and kept outside Git history. The diagram is a logical view: all wired/Wi-Fi site traffic uses the local network, even where application arrows point directly to the Pi.

## 1. Design principles

- The Raspberry Pi is the authoritative site server. On-site BLE/RFID access processing must not require internet.
- No AWS runtime dependency and no Google authentication for Edge.
- Two operational applications: **Gatekeeper PDA** for Gate Agents and **Gatekeeper View** for Site Supervisors.
- **Android first** for the working kit; the iOS viewer is a later phase.
- SMS uses Twilio. No SMS or remote access during a site internet outage is acceptable.
- The web interface, required assets, permissions and database are available locally.
- Remote HTTPS, SMS delivery and slow/failing external services never block scan processing.
- No simulated result or stale observation is presented as a verified current physical presence.

## 2. Site equipment and physical network

```text
Starlink Ethernet handoff
    |
    +--> Archer A6 WAN (automatic addressing recommended)
             |
             +--> LAN --> PoE switch
             |              +--> Pi 5 / SSD (recommended wired connection)
             |              +--> G1 A1 OUTSIDE
             |              +--> G1 B1 INSIDE
             |              +--> G1 C1 TEST ONLY
             |              +--> TV wall PC
             |
             +--> Wi-Fi SSID: Gatekeeper
                            +--> Android PDA 1
                            +--> Android PDA 2
                            +--> Manager laptop
```

Confirmed infrastructure: Pi 5 with attached SSD, one backup USB flash drive, site UPS, Archer A6, PoE switch, two Android PDAs, manager laptop and TV wall PC. Pi RAM, SSD adapter/capacity, backup capacity and the exact Starlink handoff remain unconfirmed. A **four-channel replacement relay board is selected by photograph**; its exact model/interface and compatibility require verification. See the [selected relay photograph and checks](gatekeeper-edge-hardware.md#selected-four-channel-relay-board). **Waveshare RPi Relay Board (B) remains cancelled**.

Recommended network configuration, not yet configured:

- Archer in router mode, providing local DHCP and reservations for the Pi and gateways.
- A LAN subnet that does not overlap the upstream/WAN subnet; no IP range has been selected.
- Stable Pi addressing and trusted local HTTPS, optionally with a local DNS name.
- PDA Wi-Fi access to the Pi; avoid client/guest isolation that blocks the application.
- Only one authoritative DHCP server on the site LAN. Starlink's WAN-side DHCP is a separate network.
- Confirm PoE compatibility per device; standard Pi Ethernet alone does not power the Pi.
- Site UPS must cover the actual operating chain, including router, switch and required gateway/signalling power.

## 3. Software running on the Pi

| Service | Proposed technology | Responsibility |
| --- | --- | --- |
| Operating system / supervision | Raspberry Pi OS Lite 64-bit / systemd | Boot, startup dependencies, service restart, logs and scheduled jobs |
| HTTPS entry / local web hosting | Caddy | Trusted HTTPS, local React assets, API routing |
| Application API | TypeScript, Node.js, Express | Authentication, authorization, device registration, enrollment, scans, dashboard and search |
| Database | PostgreSQL with the existing Drizzle approach | Durable site records, events, state, local accounts/sessions, audit and queues |
| MQTT broker | Mosquitto | Authenticated local gateway observations and approved local messaging |
| BLE processing worker | TypeScript / MQTT.js | Decode observations, validate sources, order by event time, update state transactionally |
| RFID processing | Shared API/domain services | Validate operator/device/card/site, record idempotent scans and permitted IN/OUT events |
| Notification worker | Independent process backed by a database outbox | Evaluate approved alerts and dispatch Twilio requests without blocking scans |
| Relay adapter | Selected four-channel board; exact model/interface/driver pending verification | Translate authorized local commands; preserve verified safe behaviour |
| Remote support | Raspberry Pi Connect, restricted support account | Support sessions only; no supervisor access. Lite OS supports shell; desktop requires a compatible setup |
| Remote viewer connector | Secure outbound HTTPS tunnel is a candidate | Separate authenticated, read-only supervisor API; provider/domain still undecided |
| Clock service | Local NTP, Pi clock and suitable RTC backup arrangement | Common gateway time without mandatory public internet NTP |
| Backup job | Local script and persistent systemd timer | Consistent, versioned backups to the single backup USB |

These can run as separate supervised services on one Pi. This provides process separation, not high availability: the Pi and production SSD remain shared failure points.

## 4. Applications and permissions

### Gatekeeper PDA — Gate Agents

- Existing native Android Kotlin/Compose application and supplier 125 kHz SDK adapter.
- Uses the local HTTPS API over site Wi-Fi.
- Approved local operator authentication and per-device authorization.
- Operational IN/OUT scans; enrollment/corrections only where explicitly authorized.
- Gate Agent accounts do not automatically grant supervisor-viewer or administrative permissions.
- An internet outage must not prevent login to the locally approved operational system.

### Gatekeeper View — Site Supervisors

- Dedicated installable Android app first; iOS later.
- Dashboard, authorized search/details and record/history viewing.
- Read-only business access: no operational scan submissions, worker changes or relay commands.
- The Pi enforces site/role permissions for every request, regardless of what client sends it.
- Clear last-updated/stale/disconnected states. A cached screen is never described as live.
- It is a separate app, not a replacement or new mode for the RFID PDA.
- Mobile framework and distribution method have not yet been selected.

### Local browser clients

The manager laptop uses Wi-Fi and the wall PC uses Ethernet to reach the same locally hosted application. Browser provisioning/administrative permissions and TV display-account arrangements remain to be clarified; do not silently grant Site Supervisors a browser/admin interface contrary to the stated app-only role.

## 5. Event and data flows

### BLE

1. G1 A1/B1/C1 receive token observations and publish locally, preserving actual gateway observation time, full token MAC, source gateway identity and available decoded information.
2. Authenticate and validate the registered gateway, role and full active token identifier. Gateway prefix/RSSI filtering is load reduction, not authorization or direction logic.
3. Decode using the retained E8/P1 rules and normalize timestamps to UTC.
4. Apply duplicate protection and bounded event-time ordering, then serialize state updates transactionally per token.
5. The latest valid A1/B1 gateway timestamp determines last-observed side. Equal timestamps remain ambiguous; older late data cannot overwrite a newer committed side.
6. A change between distinct A1/B1 sides may create a transition; an initial observation does not invent a prior passage. Repeated same-side observations refresh visibility without duplicate passages.
7. C1 is identification/battery diagnostics only: it never changes occupancy or triggers a passage/light.
8. Report source health, last-seen time, stale/ambiguous state and evidence in the authorized interface.

Preserve the owner's 3-metre gateway arrangement, no compulsory crossing window, no RSSI direction decision and no cooldown suppressing a genuine reversal. Verify actual payloads, time fields and firmware rather than treating the imported adapters as hardware accepted.

### RFID

1. The PDA reader supplies a physical 125 kHz card ID to an authorized gate workflow.
2. The app sends a uniquely identified scan, direction, event time and registered device/site context to the local API.
3. The Pi checks current local permissions, enabled device/card/worker assignment and replay/duplicate conditions.
4. Record the scan and permitted state changes atomically, then return an explicit result.
5. Any approved signalling command is generated only after the appropriate decision, not merely because card bytes arrived.

PDA retries must not duplicate passages. If local Wi-Fi fails, a proposed durable scan queue can preserve pending evidence, but it cannot claim central authorization or a recorded passage before the Pi confirms it.

BLE and RFID evidence must remain independently attributable. Do not count two reports of one movement twice or silently overwrite conflicting evidence. The final cross-source reconciliation/authoritative aggregate policy must be confirmed before presenting a combined live occupancy count as operational.

### Durable records

Keep worker/site/credential assignments, approved identities/devices, raw and normalized evidence, inferred transitions, state/session records, corrections/audit and notification status distinguishable. Apply bounded retention to high-volume raw BLE data. Audit metadata must exclude tokens, passwords and unnecessary sensitive personal details.

## 6. Remote viewing and SMS

Remote support and supervisor viewing are separate security boundaries:

```text
support@thingsfactory.com
    -> Raspberry Pi Connect
    -> authorized support session on the Pi
```

Only that account is permitted Pi Connect access. Supervisor accounts do not grant support sessions, and support access is not a shared credential embedded in either mobile app.

```text
Supervisor Android app (iOS later)
    -> HTTPS public hostname
    -> approved secured tunnel/remote entry
    -> Pi authentication and read-only viewer API
    -> site-authorized dashboard/search responses

Pi alert decision
    -> durable local outbox
    -> independent notification worker
    -> outbound HTTPS to Twilio
    -> SMS recipient
```

An app does not make a private LAN address reachable from outside. A public HTTPS/tunnel route is a candidate for the no-user-VPN experience; the provider/domain/access layer remain unselected. Database and MQTT ports stay private. External users still authenticate securely; merely installing an app provides no access.

No AWS is required. Pi Connect, the eventual viewer connection provider and Twilio are nevertheless external services. Pi Connect handles support connectivity, a viewer tunnel would carry app traffic, and Twilio processes SMS content. This is local site processing/storage, not a claim that the entire communication path is cloud-free.

During an outage, notification delivery can wait. The outbox needs controlled retries, duplicate suppression, local status, and an approved policy for expired or superseded alerts so old alerts are not misrepresented as current when connectivity returns. Recipients, thresholds, escalation and retention remain to be finalized.

## 7. Time, storage and backups

- Site: **Montréal, Canada; `America/Toronto`**, following EST/EDT changes.
- Store/compare event instants in UTC. Use the site zone for schedules and displays.
- Gateways need a common local clock source; verify local NTP configuration, skew and reboot behaviour with internet disconnected.
- Production operating system and PostgreSQL data/WAL can run from the attached SSD after validating the selected kit's boot support.
- **One USB flash drive, exclusively for backups.**
- Scheduled backups at **00:00 midnight and 12:00 noon every day**, site-local time.
- Use a consistent PostgreSQL backup, include protected recovery configuration, verify the intended mounted devices and free space, prevent overlapping runs, and publish completed backups atomically.
- Retain dated/timed versions, never overwrite the noon/midnight copy or remove the last known-good backup before validation.
- Record failures locally and perform actual isolated restore tests. Internet and Twilio are not required for backups.
- A persistent timer can catch up after downtime; it cannot recreate data lost since the last successful backup.
- Attached backup media does not cover every theft/fire/compromise/electrical failure. Recommend an additional rotated/off-device copy.

Drive models/capacities, retention periods, power budget and recovery-time objectives remain to be confirmed. No formatting or production data migration is authorized by this sketch.

## 8. Outage behaviour

| Failure | Expected behaviour in the completed Edge design |
| --- | --- |
| Starlink / WAN unavailable | Local BLE/RFID/API/browser operations continue; Pi Connect support, remote viewing and Twilio delivery unavailable |
| Viewer connection, Pi Connect or Twilio unavailable | Local operations unaffected; failed external service does not block other independent paths |
| Public Google service unavailable | No Edge operational dependency |
| PDA Wi-Fi/local API path unavailable | Wired BLE may continue; PDA must distinguish pending/unconfirmed scans from recorded results |
| A BLE gateway or clock becomes unreliable | Flag degraded/stale/ambiguous evidence; never invent certainty |
| Backup USB absent/full | Report backup failure; do not silently write backups onto the production/system filesystem |
| Pi, production SSD or required LAN unavailable | On-site operation can be affected; no high-availability claim; recovery/physical fallback required |
| Mains power unavailable | Operation depends on actual UPS coverage/runtime; total power loss cannot be solved by software |

Cold-start, auth/session expiry, revocation, timestamp ordering, replay, storage failure and WAN reconnection need acceptance tests. Physical signals must retain a separately verified mechanical override/safe wiring design.

## 9. Security boundaries

- Strong locally verifiable authentication; secure password storage, approved accounts and revocable device/session credentials.
- Server-side role and site checks; Gate Agent and Site Supervisor privileges are not interchangeable.
- Trusted local/remote HTTPS with a workable certificate provisioning/renewal strategy; no disabled certificate verification.
- Appropriate OS-secure credential storage in mobile apps; no embedded shared master secret.
- Authenticated broker clients, topic permissions and a verified supported transport; do not expose an anonymous broker.
- Least-privilege service identities, protected secrets and backup encryption/recovery-key procedures.
- No automatic relay activation or authorization from an untrusted UID alone; low-frequency card identifiers are not cryptographically strong credentials.
- Logical access software is not a substitute for qualified electrical/life-safety design.

## 10. Source control and rollout status

The repository remains `buildup-gatekeeper`. The current integration branch contains the documented foundation/PDA work and these design notes. Preserve the agreed cloud source snapshot and any authorized data backup before beginning a separate Edge workspace/branch.

The proposed Edge branch is `edge/local-first`; this sketch does not create it, change main, deploy the Pi or retire the cloud version. Android PDA and viewer are separate clients with shared API/domain contracts. iOS follows after the Android kit.

## 11. Decisions still open

1. Pi 5 RAM, SSD/adapter/enclosure/cooling, backup capacity and actual UPS coverage/runtime.
2. Exact model/manual for the photograph-selected four-channel relay board, interface, quantities, loads, logical channel assignments and verified safe states; the former Waveshare board remains cancelled.
3. Viewer public hostname/HTTPS connection provider, certificates and remote login protection; Pi Connect is already selected for restricted support access.
4. Browser/display/provisioning account arrangements alongside the two app-only operational roles.
5. Gateway payload/clock validation, cross-source BLE/RFID reconciliation and alert policies.
6. Retention, backup encryption/key custody, restore testing and recovery objectives.
7. Mobile framework/distribution and final Android-kit acceptance criteria, with physical hardware tests recorded separately.

## Related references

- [Hardware and site network](gatekeeper-edge-hardware.md)
- [Operational roles and Android-first delivery](gatekeeper-edge-user-access.md)
- [Current foundation and its limitations](software-foundation.md)
- [Authoritative BLE timestamp rules](../imports/BuildUp_GateKeeper_v1.1_UI_Starter/docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md)
