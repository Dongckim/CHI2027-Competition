<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
  <img src="docs/readme/banner-light.png" width="100%" alt="ARC. Start with your question. Find your CHI. An entry to the ACM CHI 2027 Digital Experience Competition. A phone shows the Closest to your question mix.">
</picture>

<br><br>

<p><b>ARC</b> · Academic Research Compass</p>

<p><a href="https://arc2027.com"><b>Open arc2027.com</b></a> · <a href="https://youtu.be/yqyV2Qx1Q6I">Demo video</a> · <a href="docs/FEATURES.md">Features</a> · <a href="docs/ACCESSIBILITY.md">Accessibility</a> · <a href="docs/PRIVACY.md">Privacy</a></p>

<br><br>

<table width="100%">
  <tr>
    <td width="33%" align="center" valign="top"><b>Dongchan Kim</b><br><sub>Team Lead · Engineering</sub><br><sub>University of Illinois Urbana-Champaign</sub></td>
    <td width="33%" align="center" valign="top"><b>Eunbi Cho</b><br><sub>Interaction Design Lead · UI/UX</sub><br><sub>Carnegie Mellon University</sub></td>
    <td width="33%" align="center" valign="top"><b>Wonjune Lee</b><br><sub>AI Engineering Lead · <a href="recsys/">On-device</a></sub><br><sub>POSTECH</sub></td>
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
    <td width="50%" valign="top">
      <b>Ask one question</b><br>
      ARC reads every talk and picks up to ten in four mixes: <i>Closest</i>, <i>In another setting</i>, <i>Another lens</i> and <i>Wildcard</i>. Every pick in the first three mixes quotes the sentence from its own abstract that put it there. ARC shows how talks relate; it never judges the work.
    </td>
    <td width="50%" valign="top">
      <b>Meet the people</b><br>
      See the authors near your question. Ask them anonymously during a talk while others tap <i>Me too</i>, then use <i>Find each other</i> to meet afterwards. Presenting? Start from your own paper.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>Plan your week</b><br>
      <i>My CHI</i> turns picks into a plan, flags real overlaps, shows walking times between rooms and keeps what's next one glance away. It works offline after the first visit.
    </td>
    <td width="50%" valign="top">
      <b>Take it home</b><br>
      <i>After CHI</i> keeps what you heard and saved, and the questions you asked, as a reading list with DOI links. First-timers get <i>CHI 101</i>, a short guide to how the week works.
    </td>
  </tr>
</table>

More: live translation, sharing by link or QR code, and research neighbourhoods. See [Features](docs/FEATURES.md).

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
