# The CHI library: tribes, corners and shelf notes (12/2)

Every one of the 2,782 programme items is shelved in advance, like books in a library. The library has sections (tribes), each section has corners (themes), and each corner carries a shelf note: the 2 or 3 questions its talks study, each with the talks that answer it.

The data is `data/processed/library.json`, built by `scripts/build_library.py`, and the package ships it. Both engines (`src/package/angles.py` and `src/web/angles.mjs`) read it, and their outputs match on all 285 parity cases.

## 1. Tribes: 12 sections

Claude Opus 5.5 read each item and wrote five things for it: keywords, a main tribe, an optional sub tribe, a one-sentence reason, and a quote copied from the abstract. It worked from the title, the session names and the abstract (`library_raw/`). The CHI 2026 programme has no author keywords, so the keywords come from the abstract.

The rule is domain first. The main tribe is the area whose people and problems the item serves. For example, an AI tutor goes to Learning and an AI tool for clinicians goes to Health, each with AI as its sub tribe. AI & Agents is the main tribe only when the AI system itself is the subject. Under the old 8 tribes, AI took everything.

| Tribe | Shape | Main | Sub |
|---|---|---|---|
| AI & Agents | ▲ triangle | 347 (12.5%) | 634 |
| Creativity, Design & Play | ⬟ pentagon | 296 (10.6%) | 140 |
| Health & Wellbeing | ✚ plus | 294 (10.6%) | 84 |
| Devices, Robots & Making | ⬢ hexagon | 263 (9.5%) | 128 |
| Accessibility & Aging | ● circle | 256 (9.2%) | 24 |
| Privacy, Safety & Responsible AI | ▼ upside-down triangle | 255 (9.2%) | 92 |
| Learning & Children | ■ square | 232 (8.3%) | 90 |
| Communities & Social Media | ★ star | 225 (8.1%) | 131 |
| Sustainability & Critical HCI | ✿ flower | 193 (6.9%) | 105 |
| XR & Immersive | ◆ diamond | 170 (6.1%) | 167 |
| Haptics & the Body | ☾ moon | 137 (4.9%) | 96 |
| Data & Visualization | ◐ half circle | 114 (4.1%) | 65 |

The 12 tribes were chosen by clustering all items into 40 groups on the teacher embeddings and grouping those into areas, with three aims:
- no tribe above about 13% or below 4%
- each tribe recognisable as a CHI subcommittee or a familiar area
- every item having a defensible place

The result: the largest tribe is 3.0 times the smallest, and the normalised entropy is 0.983 of 1.

## 2. Corners: 173 themes

Inside each tribe, the items are clustered with KMeans on the bge-m3-chi embeddings the model was built from (`models/program_emb.npy`). There is about one corner per 16 items. The median corner holds 16 items, the smallest 5 and the largest 34. Opus then named each corner and gave it a one-line description.

## 3. Shelf notes: 494 questions

For each corner, Opus wrote 2 or 3 questions its talks actually study. For each question it listed the corner's talks that answer it, with a stance and a reason of under 14 words. The stance is one of:
- **yes:** the effect holds
- **no:** the opposite, or no effect
- **depends:** some people, conditions or measures only
- **angle:** the same question from another side

The build checks that every evidence id belongs to its own corner and that each question cites at least 2 talks.

## At query time

When someone types something, for example "trust", the engine does four things:
1. It takes the first 20 talks of the search, the same hybrid ranking as before.
2. It counts their tribes. Each talk's main tribe is one vote and its sub tribe half a vote (`LIB_SUB`). The winner is `tribe`, and `tribe.votes` shows the count. A second tribe gets at least half the winner's votes, it is named as `also`.
3. That tribe is the neighbourhood. `neighbourhood.corner` is the corner inside it that most of the 20 talks sit in.
4. The corners most of the 20 talks sit in become the topic's themes (`source: "library"`). Their shelf-note questions fill "What CHI talks study about this". The engine prefers questions that cite one of the 20 talks and use the typed words.
   - Each question carries `yes`, `depends` (which counts "no") and `angle`, plus its talk `ids`.
   - The ask screen's suggestions use the same questions.

Asking one of these questions (`arc`) puts its talks in first, each in the mix its note gave it:
- **yes** goes to Agrees
- **no** and **depends** go to It depends
- **angle** goes to New angle

Each talk's short line (`mix.why`) is the note's reason. The engine keeps its own reading of a talk when that reading already agrees.

### Example: "trust"

- **Tribe:** AI & Agents (12 votes), against Privacy, Safety & Responsible AI (3).
- **Corner:** LLM sycophancy and user trust.
- **Themes:** Deepfakes, AI labels and trust signals · LLM sycophancy and user trust · Reliance and cognitive offloading to AI.
- **Questions:**
  - Do AI certifications and trust labels raise trust in AI systems?
  - Does LLM sycophancy lower users' trust in the model?
  - Do people trust AI teammates and delegates as much as humans?

## Known limits

- **Scattered topics.** A narrow word whose talks are spread over several corners gets the broader names of those corners. For "sleep", the themes are "Sensing and easing work stress" and "Breathing biofeedback and health devices", where the per-word themes written earlier said "Sleep tracking and diaries". Those per-word themes (`topic_themes.json`) remain in the engine as a fill when fewer than 3 corners have 2 talks on the chosen days.
- **Old tests.** The tribe questions and words used to test the old 8-tribe model (`scripts/train_tribe.py`) were labelled in that taxonomy, so they do not score the new one.
