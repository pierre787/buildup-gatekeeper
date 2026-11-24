# Hardware-independent software foundation

## Scope and source reconciliation

The uploaded starter remains unchanged in `imports/BuildUp_GateKeeper_v1.1_UI_Starter/`. Its Google identity verification, approval-gated roles, site membership, atomic enrollment, text credential IDs and duplicate rejection requirements are retained.

The active application is implemented in the existing TypeScript workspace rather than executing the starter's standalone Express 4 server, hardware loops or migration scripts:

- `/` — launcher with application and unchanged demo links.
- `/sign-in` — direct Google Identity Services sign-in or an explicit configuration-required screen.
- `/app` — authenticated test registry, including site setup, worker enrollment, credential assignment and administrator account approval/site membership.
- `/ui-preview/index.html` and `/tv/index.html` — original sample-data prototypes, not live registry pages.
- `/api` — the shared Express 5 service implements the foundation endpoints described in the OpenAPI contract.

Only the foundation tables have been added to the development database. No external database has been migrated. Unimplemented passage, BLE, alerts and controller endpoints have not been activated.

## Google sign-in configuration

Set these **non-secret** values for the intended environment:

- `GOOGLE_CLIENT_ID` — a Google OAuth **Web application** client ID ending in `.apps.googleusercontent.com`.
- `ADMIN_GOOGLE_EMAIL` — the exact Google email authorized to establish the initial super administrator.

In that Google OAuth web client's **Authorized JavaScript origins**, add the HTTPS origin of the Gatekeeper development preview, without `/tv/index.html` or another path. Configure Google's consent/test-user access if the OAuth application is in testing mode. This is the Google Identity Services ID-token flow, not an authorization-code flow; no client secret is needed.

After changing configuration, restart the API workflow and reload the sign-in page. Neither the public configuration endpoint nor the UI exposes the initial administrator email.

The server validates Google's signed identity token and intended client audience. The initial administrator is created only after a verified Google identity matches the configured email. An existing account is never re-enabled or promoted automatically. Other users must first be approved by a super administrator; approval does not send email.

The import's JWT session is replaced with a random opaque HTTP-only, Secure, SameSite=Lax cookie scoped to `/api`. Only its SHA-256 hash is stored in the database, with an eight-hour expiry. This is a session-storage change, not an identity-provider change. Logout revokes the database session. Role, account-enabled status and memberships are re-read from the database on every protected request.

State-changing browser requests must have a same-host Origin. Google authentication is rate-limited. Request bodies, cookies, Google credentials and emergency contact values are not logged. `SESSION_SECRET` from the starter is not needed for these opaque sessions.

## Test registry boundaries

All sites, workers and credentials created in this milestone are marked `isTest: true`; credential verification status is always `UNVERIFIED`, set by the server. Manual entry is not evidence that a physical card or tag exists or was scanned.

- RFID identifiers are opaque text; leading zeroes are retained.
- BLE MACs accept twelve hexadecimal digits, or six consistently colon/hyphen-separated pairs, and are normalized to uppercase hexadecimal digits.
- Worker employee IDs are unique within a site.
- Credential identifiers are unique by site and kind, matching the starter's scope.
- Worker enrollment and initial credential assignment commit together or not at all.
- A database foreign key also prevents assigning a credential to a worker from a different site.
- Emergency contacts are restricted to authenticated, site-authorized registry screens, never the public TV.

No counts represent occupancy. Device availability is always **not connected**, not inferred from absent messages. Test data should use fictional people and contacts.

## Verification record — updated 2026-11-24

| Area | Status | Evidence |
| --- | --- | --- |
| TypeScript workspace | SOFTWARE PASS | `pnpm run typecheck` |
| API/database integration | SOFTWARE PASS | `pnpm --filter @workspace/api-server run test`: 17 tests passed |
| Running development services | SOFTWARE PASS | API and web workflows restarted cleanly; unauthenticated registry returns 401; same-origin logout returns 204 |
| Public sign-in screen and prototypes | SOFTWARE PASS | Google button now renders with configured client ID; both original prototype URLs return 200 |
| Valid Google account sign-in | GOOGLE CONFIGURATION BLOCKED | Real HTTPS preview origin tested on 2026-11-24: Google popup reports `no registered origin`, `Error 401: invalid_client`; authorized JavaScript origin must be added to the existing web client |
| Authenticated browser create/enroll/reload | PENDING | Must be exercised after real Google sign-in is available |
| RFID / BLE hardware | HARDWARE PENDING | No device-dependent validation performed |
| Android / Raspberry Pi | HARDWARE PENDING | Sources preserved; no SDK, APK or relay validation performed |

The integration suite uses an **in-process injected identity verifier** with fictional accounts to isolate application authorization and persistence from Google. This test dependency is not available through any HTTP route, header or environment bypass. It does **not** verify Google's live OAuth setup or replace real sign-in acceptance.

The suite checks unauthorized/unapproved access, CSRF rejection, role restrictions, two-site isolation, required fields, phone validation, duplicate handling, atomic rollback including concurrent requests, leading-zero RFID values, BLE normalization, cross-site assignment rejection, live membership revocation, account disablement, logout revocation and audit metadata. It also constructs a fresh application instance over the same database and session to check persistent storage; this is not a completed authenticated browser-restart test.

Fixtures use a unique run prefix and are removed at the end without deleting application data. The original hardware acceptance log is retained unchanged; no hardware or field PASS has been recorded.
