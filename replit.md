# Gatekeeper

BuildUp! Gatekeeper is a construction-site access and worker-presence project imported from the user's UI Starter v1.1 ZIP.

## Run & Operate

- `pnpm --filter @workspace/gatekeeper run dev` — run the starter launch page and supplied web/TV prototypes through its managed workflow
- `pnpm --filter @workspace/api-server run dev` — run the template API service; this is not the imported Gatekeeper API
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- The preview launcher and supplied visual prototypes do not need database or hardware credentials.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Template API: Express 5; imported Gatekeeper server: Express 4
- Template DB tooling: PostgreSQL + Drizzle ORM; imported SQL has not been applied
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/gatekeeper/` — launch page and runnable copies of the supplied public web/TV prototypes
- `imports/BuildUp_GateKeeper_v1.1_UI_Starter/` — original extracted project, including React app, Express API, SQL, tests, documentation, native Android PDA and Raspberry Pi controller sources
- `README.md` — import scope, preview routes and current limitations
- The original `docs/UI_PACKAGE_V1_1.md` and `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md` in the imported directory describe the prototype boundaries and presence rules.

## Architecture decisions

- Preserve the uploaded project as the baseline rather than replacing its business logic with a fresh implementation.
- Importing the starter does not authorize connecting physical access-control hardware or activating remote services.
- Visual previews must remain explicitly identified as sample data, not operational access-control status.
- Do not automatically execute the imported `.replit`, installer, migration or server startup scripts.

## Product

- Bilingual project launcher with access to the supplied web control-center and TV wall visual prototypes.
- Imported authenticated app, backend, Android PDA and Raspberry Pi source for subsequent development.
- Google sign-in, MQTT/AWS, database schema, scanners and controllers have not been configured or activated by the import.

## User preferences

- Project name: Gatekeeper.
- Use the uploaded ZIP as the starting point.
- Work iteratively in the normal workflow, not mission planning.
- Build the software foundation without requiring physical lab devices; keep simulation results separate from hardware acceptance.

## Gotchas

- The public prototypes contain mock counts and simulated interactions. They must not be represented as real worker presence or hardware validation.
- The native Android source is Kotlin/Compose, not Expo; preserve it rather than replacing it.
- The template shared API is not yet connected to the imported application.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
