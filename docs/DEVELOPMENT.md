# Development

[← README](../README.md)

Node 26 (`package.json` engines; 20.19+ also works).

```bash
npm ci
npm run data:fetch chi2026      # official CHI programme feed (new revisions only)
npm run data:build chi2026      # normalise into data/build (no network)
npm run dev                     # http://localhost:5173, also on your phone on the same Wi-Fi
```

## Commands

| Command | What it does |
|---|---|
| `npm test` · `npm run typecheck` · `npm run contracts:check` | Unit tests, types, contract schemas |
| `npm run build` | `dist/` with the mock engine (no model needed) |
| `node --experimental-websocket tests/v7/v7-check.mjs` | The whole app in headless Chrome: flows, layout, axe, pixel contrast, light and dark |
| `node tests/v7/v7-webkit.mjs` | iPhone-sized WebKit with touch, 200 % text |
| `npm run qa:auto` | Everything above plus motion, offline, links, performance |
| `npm run build:deploy` | What Vercel runs: feeds → build → app → on-device model (`MODEL_URL`) |

## Demo time and engine switches

Outside the conference days ARC runs on a demo day (CHI 2026, the second day, 10:00 venue time) and says so.

- `?at=2026-04-14T12:00` sets the clock.
- `?engine=mock|ondevice` picks the engine.

## Repository layout

```
app/src/v7/        the app: screens/, shell (pages, rows, sheets), ui (parts), nav, state
app/src/engine/    engine interface, mock engine, on-device engine bridge
app/src/arc/       on-phone state, links, Q&A client, offline
data/              programme feeds → data/build (normalised) → app-data
functions/, api/   stateless server functions: share pages, share cards, Q&A, notes, translation keys
recsys/            on-device engine source and build scripts
contracts/         JSON Schemas (Arc)
tests/             unit tests, tests/v7 (headless app checks), tests/qa (qa:auto)
docs/              decisions, stage notes, validation reports, design hand-off
```
