# Privacy

[← README](../README.md)

ARC has no accounts. Almost everything stays on your phone. The app's [Privacy page](https://arc2027.com/#/v7/privacy) says the same as this table.

| | What | Kept? |
|---|---|---|
| **Stays on this phone** | Your questions and mixes, your day, saved and heard talks, My picks, your days at CHI | In your browser only (IndexedDB, localStorage) |
| **Sent, not kept** | Your question + the public abstracts of the talks matched to it → Claude, for the "why it's here" note. Any question you start from: typed, an example, a topic's suggested question, or one drafted from your paper | Not stored, not logged; a daily limit counts a random device number (hashed) |
| | Your question + a person's name and affiliation from the CHI programme + the public abstracts of their talks → Claude, for the note on a person's page | Not stored, not logged |
| | Your voice → Soniox, during live translation only | Not recorded; on-screen words are cleared when you stop |
| **Public, on purpose** | Questions to the authors, their Me too counts and reports | No name, e-mail or user agent is stored; your network address is held in memory briefly for request limits, never written to storage; all deleted on 13 June 2027 |
| | A link you share | Carries the question and talk numbers, nothing about you |
| **Never** | Login, analytics, trackers, ads, location, contacts | — |

Server functions are stateless and do not log what you send. API keys stay on the server; translation uses a one-time key that expires in a minute.
