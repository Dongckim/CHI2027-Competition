<div align="center">

<img src="app/static/favicon.svg" width="64" height="64" alt="">

<h1>ARC</h1>

<p><strong>Bring one question to CHI. Leave with the talks, the people and the questions that matter to it.</strong></p>

<p>
  <a href="https://arc2027.com"><img alt="Open ARC" src="https://img.shields.io/badge/open-arc2027.com-2c47c9?style=flat-square"></a>
  <img alt="CHI 2027 Digital Experience Competition" src="https://img.shields.io/badge/CHI%202027-Digital%20Experience%20Competition-14161b?style=flat-square">
  <img alt="No login, on-device" src="https://img.shields.io/badge/privacy-no%20login%20%C2%B7%20on--device-1c7454?style=flat-square">
  <img alt="WCAG AA checks" src="https://img.shields.io/badge/a11y-axe%200%20serious%20%C2%B7%20contrast%204.5%2B-1c7454?style=flat-square">
  <img alt="MIT" src="https://img.shields.io/badge/code-MIT-2c47c9?style=flat-square">
</p>

<p>
  <a href="https://arc2027.com"><b>Try it on your phone</b></a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp;
  <a href="#privacy">Privacy</a>
  &nbsp;·&nbsp;
  <a href="#accessibility">Accessibility</a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

<img src="docs/readme/01-welcome.png" width="15%" alt="Welcome: Bring one question. Leave with answers.">
<img src="docs/readme/02-home.png" width="15%" alt="Home: your question, how CHI talks relate to it, people near it and your next talk">
<img src="docs/readme/03-mix.png" width="15%" alt="A mix: Closest to your question">
<img src="docs/readme/04-talk.png" width="15%" alt="A talk: why it is here, quoted from its abstract">
<img src="docs/readme/05-mychi.png" width="15%" alt="My CHI: today, up next, walking times">
<img src="docs/readme/06-search.png" width="15%" alt="Search: talks, people, institutions and sessions">

</div>

---

## Why ARC

CHI runs thousands of talks across a dozen rooms at once. Most people arrive with one thing on their mind, a question from their own work, and leave having missed the talks and the people who could have helped with it.

ARC starts from that question. It reads the whole programme on your phone, shows how the talks **relate** to your question (not which ones are right: published work has been peer reviewed, and ARC does not take sides), and points you to the people to meet and the questions to ask.

## What you can do

| | |
|---|---|
| **Ask one question** | Type a question or just a word. ARC reads every CHI talk and makes four mixes: **Closest** to your question, **In another setting**, **Another lens**, and a **Wildcard** worth a look. Every pick shows the sentence from its own abstract that put it there. |
| **Meet and ask** | *People near your question* are the first authors of the talks around it. At your next talk, ask the authors before or during it; others tap **Me too** and the most wanted rise. *Find each other* shows a shape on your phone so people with a similar question can spot you. |
| **Plan your week** | **+** puts a talk in an ARC’s My picks; a swipe right saves it; your day lives in **My CHI** with walking times, overlaps to choose between, and a mini player for what is next. |
| **Talk across languages** | Put the phone between you and tap to talk: live translation, never recorded. |
| **Share in a tap** | Send a question as one link. Messages shows a single card; a friend can keep it, pick a few talks, or make it theirs. |
| **Authors** | Start from your own paper: ARC reads your abstract, your talk goes into your day, and your page shows the audience’s questions. |
| **New to CHI** | *Two short guides*: CHI 101 (formats, sessions, meeting people) and How ARC works. |
| **After CHI** | What you heard and saved, the questions you asked, and a reading list with DOI links. |

## How it works

```mermaid
flowchart LR
  feed["Official CHI programme feed<br/>(chidigitalexperience.org)"] --> build["Build: normalise, venue map,<br/>abstracts by day"]
  build --> app["The app on your phone<br/>(offline after the first visit)"]
  model["On-device engine<br/>(Web Worker, ~22 MB once)"] --> app
  app -- "your question" --> mixes["Closest · In another setting ·<br/>Another lens · Wildcard"]
  app -. "optional: question + public abstracts" .-> claude["Claude: one short note<br/>on why a talk fits"]
  app -. "while you talk" .-> soniox["Soniox: live translation"]
  app -. "anonymous" .-> qa["Talk Q&A store<br/>(deleted 2027-06-13)"]
```

- **The programme is the only source.** ARC uses the official CHI feed and nothing else: no scraping, no made-up papers. It links to the DOI / ACM Digital Library for full texts.
- **The matching runs on the phone.** The on-device engine (by Wonjune Lee, [`recsys/`](recsys/)) places a question among the talks in a Web Worker. After the first visit the whole app, the programme and the model work offline.
- **Evidence, not opinions.** Each pick carries a sentence quoted from its abstract. When Claude writes the short “why it’s here” note, the note is checked against that abstract and marked *Generated by AI*.

## Privacy

ARC has no accounts. Almost everything stays on your phone; the app has a [Privacy page](https://arc2027.com/#/v7/privacy) that says the same as this table.

| | What | Kept? |
|---|---|---|
| **Stays on this phone** | Your questions and mixes, your day, saved and heard talks, My picks, your days at CHI | In your browser only (IndexedDB, localStorage) |
| **Sent, not kept** | Your question + the talks’ public abstracts → Claude, for the “why it’s here” note | Not stored, not logged; a daily limit counts a random device number (hashed) |
| | Your voice → Soniox, during live translation only | Not recorded; on-screen words are cleared when you stop |
| **Public, on purpose** | Questions to the authors, their Me too counts and reports | No name, e-mail, IP or user agent; all deleted on 2027-06-13 |
| | A link you share | Carries the question and talk numbers, nothing about you |
| **Never** | Login, analytics, trackers, ads, location, contacts | — |

Server functions are stateless and do not log what you send. API keys stay on the server; translation uses a one-time key that expires in a minute.

## Accessibility

Built and checked to WCAG 2.2 AA on every screen, in light and dark system settings:

- **axe-core: 0 serious or critical issues** on each screen of the main flows.
- **Contrast measured from pixels** under the glyphs (not just declared colours): every text ≥ 4.5:1 (3:1 for large text).
- **Touch targets ≥ 44 px**, body text ≥ 16 px, nothing under 12 px; **200 % text** keeps buttons on one line and hides the mini player so the content keeps the screen.
- **Reduced motion** respected everywhere; every swipe and hold has a menu and a keyboard / screen-reader path.
- **Beyond the screen:** step-free walking routes, live translation across languages, offline use, and no login to get past.

These checks run in headless Chrome and WebKit at 390 × 844 (see [`tests/v7/`](tests/v7/)).

## Run it locally

Node 26 (`package.json` engines; 20.19+ also works).

```bash
npm ci
npm run data:fetch chi2026      # official CHI programme feed (new revisions only)
npm run data:build chi2026      # normalise into data/build (no network)
npm run dev                     # http://localhost:5173, also on your phone on the same Wi-Fi
```

| Command | What it does |
|---|---|
| `npm test` · `npm run typecheck` · `npm run contracts:check` | unit tests, types, contract schemas |
| `npm run build` | `dist/` with the mock engine (no model needed) |
| `node --experimental-websocket tests/v7/v7-check.mjs` | the whole app in headless Chrome: flows, layout, axe, pixel contrast, light and dark |
| `node tests/v7/v7-webkit.mjs` | iPhone-sized WebKit with touch, 200 % text |
| `npm run qa:auto` | everything above plus motion, offline, links, performance |
| `npm run build:deploy` | what Vercel runs: feeds → build → app → on-device model (`MODEL_URL`) |

Outside the conference days ARC runs on a demo day (CHI 2026, the second day, 10:00 venue time) and says so. Switches: `?at=2026-04-14T12:00` · `?engine=mock|ondevice`.

## Built with

| | |
|---|---|
| App | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Google Sans Flex |
| Matching | On-device engine (`recsys/`, Web Worker); a TF-IDF mock engine for plain builds and tests |
| Notes | Claude (`claude-sonnet-5-5`) via a server function, with daily and per-device limits |
| Translation | Soniox real-time API, temporary keys from a server function |
| Q&A | Upstash Redis (REST), every key expiring on 2027-06-13 |
| Share cards | satori + resvg (1200 × 630), QR with uqr |
| Hosting | Vercel (static app + stateless functions), service worker for offline |
| Data tools | ROR (CC0) for institution names, build time only; official venue floor plans for distances |

<details>
<summary><b>Models and licences of the on-device engine</b></summary>

The engine’s model package ([`recsys/`](recsys/)). What ships to the phone is marked; the LLMs run at build time and are not in the app.

| Model | Role | In the app | Licence |
|---|---|---|---|
| `BAAI/bge-m3` (fine-tuned) | teacher encoder for talk vectors | as derived vectors | MIT |
| `BAAI/bge-small-en-v1.5` | phone encoder’s tokenizer and starting point | yes | MIT |
| Static encoder (Wonjune Lee: `encoder.json`, `static_*.npy`, `config.json`) | question encoder, distilled from the fine-tuned bge-m3 | yes | MIT |
| Finding cards (`angles.json`, `phrase_*.npy`, `summaries.json`, `expansions.json`, `clusters.json`) | angle data, quoted from the abstracts | yes | CC BY-NC-SA 4.0 |
| `Qwen/Qwen3-14B` | build time only: finding cards, plain-word names | no | Apache 2.0 |
| `Qwen/Qwen2.5-7B-Instruct` | build time only: synthetic queries, summaries | no | Apache 2.0 |
| `@huggingface/tokenizers` | tokenizer in the browser | yes | Apache 2.0 |

</details>

## Repository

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

## Data and licence

- Programme data © ACM CHI, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); the app shows the credit on every page. Data derived from it under `data/` keeps that licence.
- Code under the [MIT licence](LICENSE).
- ARC is an independent entry to the CHI 2027 Digital Experience Competition. It is not affiliated with or endorsed by ACM or CHI.

## Team

**Dongchan Kim** · **Eunbi Cho** · **Wonjune Lee**
