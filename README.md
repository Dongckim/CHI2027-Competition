<div align="center">

<img src="app/static/favicon.svg" width="56" height="56" alt="">

# ARC

**Bring one question to CHI. Leave with the talks, the people and the questions that matter to it.**

[**Open arc2027.com**](https://arc2027.com) · [Demo video](https://youtu.be/yqyV2Qx1Q6I) · [Privacy](docs/PRIVACY.md) · [Accessibility](docs/ACCESSIBILITY.md)

<img src="docs/readme/02-home.png" width="22%" alt="Home: your question and how CHI talks relate to it">
<img src="docs/readme/04-talk.png" width="22%" alt="A talk: why it is here, quoted from its abstract">
<img src="docs/readme/05-mychi.png" width="22%" alt="My CHI: today, up next and walking times">

</div>

ARC is a mobile web app for attendees of ACM CHI. You type the question you came to CHI with, and ARC shows how the programme's talks relate to it, who to meet, and what to ask.

ARC is an independent entry to the CHI 2027 Digital Experience Competition. It is not affiliated with or endorsed by ACM or CHI.

## What it does

- **Four mixes for your question.** ARC reads every CHI talk and picks about a dozen for your question, in four mixes: **Closest**, **In another setting**, **Another lens** and **Wildcard**. Each pick shows the sentence from its own abstract that put it there. ARC shows how talks relate to your question, not which ones are right.
- **People and questions.** See the authors near your question, ask them during their talk, and tap **Me too** on questions others asked.
- **Your week.** Add talks to **My CHI**. ARC shows real overlaps, walking times and what's next.
- **For first-timers.** Two short guides: *CHI 101* and *How ARC works*.

More: live translation, sharing by link, author mode and an *After CHI* reading list. See [Features](docs/FEATURES.md).

## Privacy in one line

No accounts. Your plans, saves and history stay on your phone.
Sent and not stored: your question and the public abstracts it is matched with go to Claude for the short 'why it's here' note; your voice goes to Soniox during live translation.
Public on purpose: questions you ask authors (anonymous, deleted on 13 June 2027), and links you share, which carry your question.
Details: [docs/PRIVACY.md](docs/PRIVACY.md)

## Run it locally

Requires Node 20.19 or later.

```bash
npm ci
npm run data:fetch chi2026   # official CHI programme feed
npm run data:build chi2026   # normalise into data/build (no network)
npm run dev                  # http://localhost:5173
```

Run `npm test` for unit tests and `npm run qa:auto` for the full browser checks. All commands: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

Outside conference days, ARC runs on a demo day (CHI 2026, day 2, 10:00) and says so on screen.

## Documentation

| Doc | What's in it |
|---|---|
| [Features](docs/FEATURES.md) | Every feature, screen by screen |
| [Architecture](docs/ARCHITECTURE.md) | How data, the on-device engine and server functions fit together; tech stack; models and licences |
| [Privacy](docs/PRIVACY.md) | What stays on the phone, what is sent, what is public |
| [Accessibility](docs/ACCESSIBILITY.md) | WCAG 2.2 AA checks and how they run |
| [Development](docs/DEVELOPMENT.md) | Commands, tests, deploy, repository layout |

## Licence

Code: [MIT](LICENSE). Programme data © ACM CHI, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); data derived from it under `data/` keeps that licence.

## Team

Dongchan Kim · Eunbi Cho · Wonjune Lee ([on-device engine](recsys/))
