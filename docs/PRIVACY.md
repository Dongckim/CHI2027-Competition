# Privacy

[← README](../README.md)

ARC has no accounts. Almost everything stays on your phone. The app's [Privacy page](https://arc2027.com/#/v7/privacy) says the same as this table.

| | What | Kept? |
|---|---|---|
| **Stays on this phone** | Your questions and mixes, your day, saved and heard talks, My picks, your days at CHI | In your browser only (IndexedDB, localStorage) |
| **Sent, not kept** | Your question + the talks' public abstracts → Claude, for the "why it's here" note | Not stored, not logged; a daily limit counts a random device number (hashed) |
| | Your voice → Soniox, during live translation only | Not recorded; on-screen words are cleared when you stop |
| **Public, on purpose** | Questions to the authors, their Me too counts and reports | No name, e-mail, IP or user agent; all deleted on 2027-06-13 |
| | A link you share | Carries the question and talk numbers, nothing about you |
| **Never** | Login, analytics, trackers, ads, location, contacts | — |

Server functions are stateless and do not log what you send. API keys stay on the server; translation uses a one-time key that expires in a minute.
