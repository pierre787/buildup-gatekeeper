# Gatekeeper

Created from the supplied **BuildUp! GateKeeper UI Starter v1.1** archive.

## Open the starter

The **Gatekeeper** preview opens the project start page.

| Route | Included experience |
| --- | --- |
| `/` | Project start page with English/French language selection |
| `/sign-in` | Google sign-in or configuration-required screen |
| `/app` | Authenticated test registry for sites, workers, credentials and account/site permissions |
| `/ui-preview/index.html` | Supplied web control-center visual prototype |
| `/tv/index.html` | Supplied read-only TV wall visual prototype |

**The prototypes use sample data.** They do not record real workers, persist enrollment, validate physical scans, connect gateways, or control site access.

## Original source

The extracted starter is preserved in:

`imports/BuildUp_GateKeeper_v1.1_UI_Starter/`

It includes:

- The existing React web application and styles.
- The Express API, authentication code, decoder and access/presence rules.
- PostgreSQL schema and migration source.
- Web and TV visual prototypes.
- A native Kotlin/Compose Android PDA starter.
- Raspberry Pi controller source, configuration examples and installation reference.
- Logic tests, simulator and hardware/integration documentation.

Start with the original `README_UI_START_HERE.md` and `docs/UI_PACKAGE_V1_1.md` for the package's stated boundaries. The imported files have not been rewritten; the preview uses copies of the public prototype assets.

## Import scope and software foundation

This step sets up the project and opens the supplied visual starting points. It does **not** claim the full product is production-ready.

- The original backend and SQL schema are preserved without running their startup or migration scripts.
- The shared API now implements the hardware-independent registry foundation with a development PostgreSQL schema.
- Google sign-in is implemented but needs an owner-provided web client ID, initial administrator email and real-account verification.
- MQTT/AWS and device credentials have not been configured.
- Android RFID, live worker-presence computation and Raspberry Pi hardware behavior have not been verified.
- No installer, hardware command, imported server startup script or simulator has been run.

Future backend/frontend work should build on the supplied contracts and business rules rather than silently replacing them.

See [Software foundation](docs/software-foundation.md) for configuration instructions, access controls, test-data boundaries and verification status. Sites, workers and manually entered credentials in the foundation are marked as test data; no scanner or live worker-presence engine is connected.

## Development

Use the managed **Gatekeeper** workflow to serve the web preview. Its package is `@workspace/gatekeeper`.

The original project's `.replit` and installation instructions are retained for reference; they are not this workspace's run configuration.
