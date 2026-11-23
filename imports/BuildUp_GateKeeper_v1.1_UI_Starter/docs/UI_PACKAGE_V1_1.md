# GateKeeper UI package v1.1 — Replit/Android handoff

## Deliverables

- **Web Control Center visual prototype:** `web/public/ui-preview/index.html`, `/ui-preview/index.html` after Vite build. No live writes, bilingual FR/EN, navigation, mock counts, worker listing and simulated enrollment preview.
- **TV Wall visual prototype:** `web/public/tv/index.html`, `/tv/index.html` after Vite build. Dark Geckoboard-style widescreen layout, large headline metrics, activity, occupancy trend, operational footer, FR/EN toggle persisted to localStorage. No user data in the demo; placeholders only.
- **Android PDA native Kotlin Compose starter:** `android-gatekeeper-pda/`. Separate Android Studio project. Explicit direction IN/OUT, demo RFID scan and wrong-direction validation, worker enrollment, FR/EN toggle. No actual scanner/HTTPS/Google auth yet.
- Existing `web/src/main.jsx` and server/db/decoder/business rules preserved as they were in v1.0; **these prototypes do not replace production pages automatically**.

## UI design system

Thingsfactory/BuildUp!: red `#FF0012`, charcoal `#18191B`, white and gray, green reserved for healthy/entry states. Big high contrast numerals, plain-language captions. TV is kiosk **read only**. Avoid technical terms, full token MACs, and worker emergency contacts on public TV.

## Localization

Each UI has EN/FR dictionaries (French Canadian), with independent language choice. Web and TV persist language in browser localStorage (keys `gk.web.locale` and `gk.tv.locale`). Native PDA demo toggles language for the running session; production should persist via Android DataStore. One language displayed at a time.

## Production integration guidance

1. Integrate the look/structure of web preview into the existing authenticated React app; DO NOT expose protected routes without login. UI preview intentionally uses mock data.
2. Provide an authenticated, read-only, site-scoped TV aggregate endpoint or time-limited kiosk credential. Do not serve private worker data publicly. Query worker presence from canonical latest valid A1/B1 observation (see `docs/BLE_LAST_TIMESTAMP_RULES_V1_0.md`), not from raw MQTT receipt order. Show last-updated/stale indications; an offline system must not claim 100% success.
3. Define separate data series for current inside vs daily active vs outside (avoid implying outside workers are physically nearby). Use real historical occupancy series, not the mock chart. The sample 100% Access in Operation KPI is **illustrative only** and needs a documented real definition before production.
4. Map activity from authoritative passage history (BLE A1/B1 changes or valid RFID PDA scans), dedup across sources; no security bypass for demo UI.
5. Android native client: bind scan to authenticated user/checkpoint/site; confirm EM4100 support, vendor APIs and timestamp behavior; queue offline only with replay and manual conflict handling; reject duplicate or wrong-direction scans; show clear ACCEPTED/REJECTED/OFFLINE status.
6. TV kiosk browser must stay updated with a conservative API polling or server push, graceful retry, stale indicator and optional auto-launch fullscreen. Do not store operator login tokens in publicly shared HTML.
7. Gateway MAC determines OUTSIDE/INSIDE/TEST role; **no app-side RSSI thresholds**. Test gateway C1 must not affect occupancy.

## Run UI previews locally / on Replit

From project root: `npm install` then `npm run dev`; visit `/ui-preview/index.html` and `/tv/index.html` on Vite's port 5173 (or the public Replit URL). `npm run build` copies these assets to `dist/`. Existing app remains at `/`. Android project must be opened in Android Studio separately.

## Acceptance criteria

- Clickable FR/EN switcher displays **one language at a time** on all three UIs.
- TV at 1920×1080 keeps metric figures legible and presents last event/health.
- Web prototype switches nav pages and displays enrollment input without claiming persistence.
- Android UI shows IN/OUT selection, wrong-direction feedback, worker registration form; hardware RFID capability must never be inferred from the demo button.
- Existing v1.0 API/code files remain unmodified unless explicitly integrated by the next Replit development step.
