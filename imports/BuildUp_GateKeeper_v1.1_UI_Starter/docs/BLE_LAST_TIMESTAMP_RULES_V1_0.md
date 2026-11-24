# GateKeeper BLE Presence and Direction — Last Valid Timestamp (v1.0)

**Authoritative owner decision (2026-11-23).** This document supersedes earlier requirements for a compulsory crossing/pairing window, 'two observations required before current state changes', or a passage cooldown that hides a genuine reversal. The owner has successfully used the 3-metre, NTP-synchronized G1 arrangement and expects workers to be able to linger, stop to talk, retrieve a dropped tool, reverse course, or take a call between readers. **The most recently observed valid OUTSIDE/INSIDE gateway timestamp determines current location.**

## Fixed equipment and trust boundaries

- `A1` = **OUTSIDE** G1; `B1` = **INSIDE** G1; separation **3 metres**. Full *gateway MAC* registered against one role in GateKeeper. The gateways use NTP-synchronized clocks.
- `C1` = **TEST_ONLY** G1 in the shack; readings identify registered tags and show decoded battery/diagnostics; they **never affect occupancy, passage or traffic light**.
- Minew G1s apply **token MAC prefix** (example `24E`) and optional manufacturer/device RSSI filters *before* transmission to AWS IoT Core, solely to reduce radio/MQTT load. **No server-side RSSI thresholds** select a business flow. Server validates **full token MAC** against the current 75 registered active tokens. The RSSI value may be displayed but has no business-routing authority.
- Sabeah's existing E8/P1 decoder stays intact. Batch wrapper must process all BLE observations and preserve their gateway observation timestamp, complete token MAC, source gateway MAC, battery and RSSI.

## Canonical current presence (primary rule)

For each registered active token, take the **valid observation having the greatest gateway-generated observation timestamp** from A1/B1. `B1` => **INSIDE**; `A1` => **OUTSIDE**. Observations from C1 are excluded. A single observation from A1 or B1 can establish the **last-observed side**; there is **no requirement to detect a complete crossing within N seconds** before setting it. Track the time separately and show **STALE / LAST OBSERVED** in the UI when old; do not imply ongoing certainty during an outage.

- If latest valid timestamp ties across A1 and B1, the reading is **AMBIGUOUS**; retain preceding committed state and flag for review until a newer unique observation resolves it. Do not use message arrival order to break ties.
- Multiple reports from the same gateway extend `last_seen_at` without creating a new passage.
- If the token's **most recent distinct observed gateway changes** `A1 -> B1`, create **INGRESS** and update current status to INSIDE. `B1 -> A1` creates **EGRESS** and updates current status to OUTSIDE. This may happen minutes later when someone pauses; do not impose a maximum crossing window.
- On the *first ever* A1 or B1 observation, establish OUTSIDE/INSIDE but do not invent a historical passage from an unknown prior location. A new session / long-offline reconciliation may require a review of passage continuity.
- A verified reversal `A1 -> B1 -> A1` represents side changes under this owner's latest-timestamp model; do not suppress it merely because the worker moved slowly or reversed direction. The dashboard should retain all transitions and allow audited correction in case overlapping BLE reception caused an unwanted transition.

## MQTT delivery and timestamp safeguards

1. **Validate:** authenticated/registered source gateway, legitimate topic mapping, parseable observation, active full token MAC, and gateway observation timestamp with known precision/time zone. Reject malformed, inactive or impossible future-dated events to diagnostics; never create worker passages from them.
2. **Timestamp normalization:** compare UTC instants. Both G1s are NTP-synchronized; monitor NTP health where available and flag excessive skew without assuming timestamp accuracy simply because NTP is configured.
3. **Replay and deduplication:** use a stable message/observation key (or an event hash with documented collision caveats). Idempotent database writes; duplicate delivery cannot trigger passages or change status twice.
4. **Reordering:** bounded event-time reorder buffer / watermark for small AWS MQTT delays. When it closes, apply observations in timestamp order per token. A late observation *older* than the committed latest timestamp is stored as historical evidence but **must not overwrite current state** or create a new live passage. Extremely late data should be flagged for review/reconciliation rather than silently rewriting worker occupancy.
5. **Keep observations and transitions separate:** store raw packet, normalized observation, authoritative latest state, inferred side transitions and source evidence. Serialize per-token state transitions transactionally to prevent concurrent MQTT messages racing.
6. **Observability:** UI shows current side, last reading time, last gateway, source status, stale/ambiguous indicator, last transition, and optional RFID reconciliation. C1 battery readings are independent.
7. **RFID:** explicit native Android PDA IN/OUT scanning remains independent and can conflict with BLE. Maintain provenance of both and an audited correction workflow; do not blindly count two independent reports of one physical passage twice.

## Example cases for acceptance testing

| Observation order by timestamp | Expected current side | Event behavior |
|---|---|---|
| `A1@08:00` | OUTSIDE | Establish side; no fabricated prior passage |
| `A1@08:00, B1@08:04` (worker talking for 4 min) | INSIDE | One INGRESS, no timeout rejection |
| `B1@08:04, B1@08:06` | INSIDE | No duplicate passage |
| `B1@08:06, A1@08:07` (worker turns back) | OUTSIDE | One EGRESS |
| `B1@08:10` received before delayed `A1@08:09` | INSIDE | Event-time order wins; late historical A1 does not revert state |
| `A1@08:11` and `B1@08:11` exactly tied | Previous committed side / AMBIGUOUS | Flag tie; do not guess |
| `C1@08:12` after last `A1@08:11` | OUTSIDE | Only update battery/ID test |
| Two different token MACs at gate simultaneously | Independently determined | Isolate state per full MAC |

## Explicit non-goals

- Do **not** classify INSIDE/OUTSIDE based on BLE RSSI.
- Do **not** require two gateways within a fixed crossing window to set last-observed side.
- Do **not** use a mandatory post-passage cooldown to suppress real reversals.
- Do **not** send the Raspberry Pi RSSI or direction decisions. It only processes authorized MQTT `GREEN`: one short beep, 5-second green, automatic return to red, independently wired mechanical override.

**Implementation status:** This is a revised **business-logic and test specification**, not a claim that the current v0.9 JavaScript engine implements it. Replit must implement, test and demonstrate the above before field acceptance.
