<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img src="docs/readme/banner-light.png" width="100%" alt="ARC. Start with your question. Find your CHI. An entry to the ACM CHI 2027 Digital Experience Competition. A phone shows the Closest to your question mix.">
</picture>

<br><br>

<p><b>ARC</b> · Academic Research Compass</p>

<p>
  <a href="https://arc2027.com"><img alt="Live: arc2027.com" src="https://img.shields.io/badge/live-arc2027.com-2c47c9?style=flat-square"></a>
  <a href="docs/ACCESSIBILITY.md"><img alt="Accessibility: WCAG 2.2 AA" src="https://img.shields.io/badge/accessibility-WCAG%202.2%20AA-1a7f37?style=flat-square"></a>
  <a href="docs/PRIVACY.md"><img alt="Privacy: no accounts, on-device" src="https://img.shields.io/badge/privacy-no%20accounts%20%C2%B7%20on--device-1a7f37?style=flat-square"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/Dongckim/CHI2027-Competition?style=flat-square&color=57606a"></a>
</p>

<p><a href="https://arc2027.com"><b>Open arc2027.com</b></a> · <a href="https://youtu.be/yqyV2Qx1Q6I">Demo video</a> · <a href="docs/FEATURES.md">Features</a> · <a href="docs/ACCESSIBILITY.md">Accessibility</a> · <a href="docs/PRIVACY.md">Privacy</a></p>

<br><br>

<table>
  <tr>
    <td width="280" align="center" valign="top"><b>Dongchan Kim</b><br><sub>Team Lead · Engineering</sub><br><sub>University of Illinois Urbana-Champaign</sub></td>
    <td width="280" align="center" valign="top"><b>Eunbi Cho</b><br><sub>Interaction Design Lead · UI/UX</sub><br><sub>Carnegie Mellon University</sub></td>
    <td width="280" align="center" valign="top"><b>Wonjune Lee</b><br><sub>AI Engineering Lead · <a href="recsys/">On-device</a></sub><br><sub>POSTECH</sub></td>
  </tr>
</table>

<sub>An independent entry to the CHI 2027 Digital Experience Competition. Not affiliated with or endorsed by ACM or CHI.</sub>

</div>

<br>

## Why ARC

Most people come to CHI with a question from their own work. Then they open the programme: thousands of talks, parallel rooms, five days. The official app tells you when and where things happen, but not which talks matter to your question, or who else is asking it.

ARC is built around one idea: **connecting**. It connects your question to the talks, the talks to the people behind them, all of it to your week, and your week to what you take home.

## What it does

<table>
  <tr>
    <td width="210" align="center" valign="top"><img src="docs/readme/phone-ask.png" width="180" alt="Home: your question, how CHI talks relate to it, and the four mixes"><br><br><b>Ask one question</b><br><sub>Up to ten talks in four mixes, and why each is there.</sub></td>
    <td width="210" align="center" valign="top"><img src="docs/readme/phone-people.png" width="180" alt="A talk: its authors, why it is here, quoted from its abstract, and questions for the authors"><br><br><b>Meet the people</b><br><sub>Authors near your question. Ask them anonymously; others tap <i>Me too</i>.</sub></td>
    <td width="210" align="center" valign="top"><img src="docs/readme/phone-plan.png" width="180" alt="My CHI: today, up next and walking times"><br><br><b>Plan your week</b><br><sub>Real overlaps, walking times and what's next. Works offline.</sub></td>
    <td width="210" align="center" valign="top"><img src="docs/readme/phone-home.png" width="180" alt="After CHI: what you explored, heard and saved"><br><br><b>Take it home</b><br><sub>What you heard and saved, as a reading list with DOI links.</sub></td>
  </tr>
</table>

More: CHI 101 for first-timers, live translation, sharing by link or QR code, and research neighbourhoods. See [Features](docs/FEATURES.md).

## Built for everyone

- **WCAG 2.2 AA** on the main screens, light and dark, with zero serious or critical axe issues on the main flows.
- **Screen readers:** tested with VoiceOver on iPhone; focus follows every screen change.
- **Text, colour and motion:** 4.5:1 contrast measured from pixels, 200% text, shapes as well as colours, reduced motion respected.
- **Language and bandwidth:** live translation across languages; nothing heavy downloads until you start a question or open a shared one.

What's built, what's planned and how we test: [Accessibility](docs/ACCESSIBILITY.md).

## How it works

```mermaid
flowchart LR
  feed["CHI programme feed"] --> app["ARC on your phone"]
  engine["On-device engine"] --> app
  app -. "question + public abstracts" .-> claude["Claude: why-it's-here note"]
  app -. "voice, while translating" .-> soniox["Soniox: live translation"]
  app -. "anonymous" .-> qa["Talk Q&A"]
  %% room under the last box: GitHub draws its zoom buttons over the bottom-right corner
  app ~~~ pad["<br><br><br><br>"]
  style pad fill:none,stroke:none
```

**We built our own dataset before writing the app,** so the phone never needs a large language model to understand the programme.

- **Programme.** Every paper is organised into research neighbourhoods, topic bundles and the questions those papers study, each linked to its evidence. The dataset was built offline with Claude Opus 5.5 and Qwen; the app ships only the results. When you ask, the closest papers decide where you fit: fast, offline and explainable.
- **Venue.** The feed's floor plans have no scale, so we used the venue's own top-down plans, checked their scale against the printed room sizes, and built a walking map in metres that already includes step-free routes.

Tech stack and model licences: [Architecture](docs/ARCHITECTURE.md).

## Privacy

| Where your data goes | What happens |
| :-- | :-- |
| **Stays on your phone** | Your questions, plans, saves and history. No accounts. |
| **Sent, not stored** | Your question and matched public abstracts go to Claude for the short note; your voice goes to Soniox while you translate. |
| **Public on purpose** | Questions you ask authors, anonymous and deleted on 13 June 2027; links you choose to share. |
| **Never** | Analytics, trackers or ads. |

Details: [Privacy](docs/PRIVACY.md).

## Roadmap

1. **Live programme sync.** Pick up new versions of the official feed, so room and time changes reach your plan.
2. **Fully on-device explanations.** Replace the Claude API with our own engine.
3. **Consistent results.** A structured ranking, so the same question returns the same talks.
4. **Insightful After CHI.** A recap of how your talks connect to your question, and what to read next.
5. **Durable plans.** A restorable backup that survives cleared browser data, with no accounts.
6. **Step-free routes.** An elevator-only option for walking times in My CHI.

## Run it locally

```bash
npm ci
npm run data:fetch chi2026   # official CHI programme feed
npm run data:build chi2026   # normalise into data/build (no network)
npm run dev                  # http://localhost:5173
```

Requires Node 20.19 or later. Tests: `npm test`, and `npm run qa:auto` for the full browser checks. All commands: [Development](docs/DEVELOPMENT.md).

The CHI 2027 programme is not yet published, so ARC runs on CHI 2026 data with a demo clock, shown on screen.

## Licence

Code under [MIT](LICENSE). Programme data © ACM CHI, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); data derived from it under `data/` keeps that licence.
