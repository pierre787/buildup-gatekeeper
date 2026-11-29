# GateKeeper Edge — operational roles and applications

## Confirmed user groups

The user clarified two distinct operational user groups and dedicated applications:

| User group | Application | Intended use |
| --- | --- | --- |
| **Gate Agents** | **Gatekeeper PDA only** | Authorized on-site gate workflows using the Android PDA and its 125 kHz RFID reader |
| **Site Supervisors** | **Gatekeeper View only** | Dedicated installable **Android viewer first**, with **iOS later**, for dashboard information, search and authorized details |

The user prefers mobile apps as the more professional presentation. The earlier PWA suggestion is not the selected primary supervisor interface. This does not require choosing separate Swift/Kotlin implementations versus a shared mobile framework at this stage.

## Delivery priority: Android first

The user approved prioritizing the Android kit:

1. Retain Gatekeeper PDA for Gate Agents and complete its required Edge integration.
2. Deliver Gatekeeper View for Android for Site Supervisors.
3. Verify both Android applications against the shared Pi backend with their separate permissions and correct outage behaviour.
4. Deliver Gatekeeper View for iOS in a later phase; iOS has not been cancelled.

Use a reusable viewer API so adding iOS does not require duplicating business rules or changing the role model. A working Android kit means the required backend interactions work, not merely that two sets of screens exist. Hardware acceptance remains separate from software-only checks.

This section records sequencing, not a claim that the kit is complete or an instruction to begin implementation before the existing project approval/assignment gates are satisfied.

## Gatekeeper PDA

- Retain the native Kotlin/Compose PDA application and supplier 125 kHz reader integration.
- Gate Agents use the PDA workflow, not the supervisor viewer as an alternative operational interface.
- Connect to the Pi over the site network with approved local authentication and device authorization.
- Gate access processing must not require Google, AWS, Twilio or a working site internet connection.
- Worker enrollment, corrections and other privileged PDA actions require explicitly approved permissions; this clarification does not grant every Gate Agent administrative rights.
- Physical RFID, local authentication and complete passage processing still require implementation/acceptance appropriate to the Edge edition; these notes are not a claim that those flows already work end to end.

## Gatekeeper View

- Deliver the installable Android app for Site Supervisors first; retain iOS as a later delivery phase.
- Present dashboard information, search and authorized record details as read-only business functions.
- Do not grant viewer accounts permission to submit operational scans, enroll/edit workers, change access permissions or issue relay commands.
- Clearly show freshness, last update and disconnected/stale conditions. Cached information must never be presented as a live occupancy result.
- The application is separate from the RFID PDA app; it does not need the supplier reader SDK.

## Shared Pi backend and connection

Both apps use the Pi as the authoritative backend and database, but with different permissions.

```text
Gate Agent
  -> Gatekeeper PDA / Android
  -> site Wi-Fi / local HTTPS API
  -> Pi authorization, event processing and database

Site Supervisor
  -> Gatekeeper View / Android first, iOS later
  -> authenticated HTTPS
  -> approved remote connection when off site
  -> Pi's authorized read-only viewer API
```

An off-site mobile app still requires a reachable, secured HTTPS endpoint. Installing an app does not bypass NAT or make a private LAN address reachable from outside. An outbound tunnel is a possible implementation, not a provider already selected or provisioned.

**Confirmed update:** Raspberry Pi Connect is the selected remote-support method, restricted to **support@thingsfactory.com**. **Off-site Gatekeeper View access remains required**, using a separate authenticated, read-only HTTPS API route; the provider/domain remain undecided. Supervisors have no Pi Connect/remote operating-system access. Pi Connect is not an app API endpoint. These are requirements, not configured access; no live endpoint has been exposed.

If site internet fails, remote viewing may be unavailable as already accepted; local BLE/RFID access operations must continue. Do not promise fresh remote information during an outage.

## Authorization requirements

- Verify roles, site permissions and permitted business actions on the Pi for every request, not only through hidden buttons or the name of the client app.
- Gate Agent credentials must not automatically grant supervisor-viewer access, and Site Supervisor credentials must not grant PDA operational permissions.
- Use approved local identities rather than Google login; remote users authenticate securely against the GateKeeper system over HTTPS.
- Do not embed a shared privileged API secret in either mobile app. Store session credentials using appropriate platform-secure facilities.
- Restrict viewer responses and searches to the user's approved sites and fields; do not expose sensitive details merely because an account can search.

## Existing browser requirements and scope

The previously requested manager laptop and TV wall-PC browser connections remain recorded, but this clarification does not identify their provisioning/display accounts or grant Site Supervisors an additional browser interface. Resolve those account arrangements separately without inventing another operational role or weakening the two app boundaries.

These are Edge requirements only. No cloud authentication, current user roles, mobile application, API or hardware configuration has been changed by documenting them. No supervisor app or remote endpoint has been implemented or deployed.
