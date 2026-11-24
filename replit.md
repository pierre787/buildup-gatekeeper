# Gatekeeper

BuildUp! Gatekeeper is a construction-site access and worker-presence project imported from the user's UI Starter v1.1 ZIP.

## Run & Operate

- `pnpm --filter @workspace/gatekeeper run dev` — run the launcher, authenticated registry and supplied web/TV prototypes through its managed workflow
- `pnpm --filter @workspace/api-server run dev` — run the active Gatekeeper foundation API
- `pnpm --filter @workspace/api-server run test` — API/database integration tests with fictional identities; not live Google or hardware verification
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- The launcher and prototypes need no credentials. Registry access needs `GOOGLE_CLIENT_ID` and `ADMIN_GOOGLE_EMAIL`; hardware credentials are not used.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Active API: Express 5; preserved imported server: Express 4
- PostgreSQL + Drizzle ORM; foundation schema applied in development without running the imported SQL
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/gatekeeper/` — launcher, Google sign-in, authenticated test registry, supplied public web/TV prototypes
- `artifacts/api-server/src/routes/gatekeeper-*.ts` — foundation authentication, registry and account/site access
- `lib/db/src/schema/gatekeeper.ts` — foundation database schema
- `lib/api-spec/openapi.yaml` — API contract, generated hooks and input/output validation source
- `docs/software-foundation.md` — configuration, source reconciliation, verification evidence and remaining acceptance checks
- `imports/BuildUp_GateKeeper_v1.1_UI_Starter/` — original extracted project, including React app, Express API, SQL, tests, documentation, native Android PDA and Raspberry Pi controller sources
- `README.md` — import scope, preview routes and current limitations
- The original `docs/UI_PACKAGE_V1_1.md` and `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` in the imported directory describe the prototype boundaries and presence rules.

## Architecture decisions

- Preserve the uploaded project as the baseline rather than replacing its business logic with a fresh implementation.
- Importing the starter does not authorize connecting physical access-control hardware or activating remote services.
- Visual previews must remain explicitly identified as sample data, not operational access-control status.
- Do not automatically execute the imported `.replit`, installer, migration or server startup scripts.

## Product

- Bilingual launcher, preserved web/TV visual prototypes and authenticated registry screens at `/app`.
- Foundation stores test sites, workers, manually entered RFID/BLE assignments and approved-user site memberships.
- Direct Google sign-in is implemented but requires owner configuration and real-account verification.
- MQTT/AWS, scanners and controllers are not connected; counts are registry totals, never occupancy.

## User preferences

- Project name: Gatekeeper.
- Use the uploaded ZIP as the starting point.
- Keep the starter's direct Google login rather than switching to Replit-managed authentication.
- Work iteratively in the normal workflow, not mission planning.
- Build the software foundation without requiring physical lab devices; keep simulation results separate from hardware acceptance.

## Gotchas

- The public prototypes contain mock counts and simulated interactions. They must not be represented as real worker presence or hardware validation.
- The native Android source is Kotlin/Compose, not Expo; preserve it rather than replacing it.
- All foundation records are test data and credentials are unverified. Do not add a login bypass while Google configuration is pending.
- Opaque browser sessions are stored as hashes in PostgreSQL; the starter's `SESSION_SECRET` is not used by the active API.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
