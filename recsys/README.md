# ARC recommendation engine (`recsys/`)

This folder holds the engine behind ARC: given a research question or a topic, it picks CHI talks, sorts them into four mixes (*Agrees*, *It depends*, *New angle*, *Wildcard*), and gives every pick a short reason with a sentence quoted from the abstract. It also places the person in one of twelve research "neighbourhoods", which the app uses to connect people asking similar questions.

The engine runs entirely in the browser. It makes no network requests and collects no personal data; what the app around it sends, and to whom, is described under [Privacy](#privacy).

## How it works

The work is split into a build step, done once before the conference, and a lookup step, done on the phone for each question.

**Build (offline, GPU and LLMs)**

1. **Programme data.** We start from the official CHI 2026 programme feed: 2,782 items with titles, abstracts, sessions, rooms and times.
2. **Result cards.** Qwen3-14B reads each abstract and extracts its findings as cards of the form *factor → outcome → effect*, each tied to the sentence it came from. There are about 11,000 cards; each one is checked against the abstract text.
3. **Neighbourhoods.** Claude Opus 5.5 files every item into one of 12 research areas, with an optional second area, a one-sentence reason and a quote from the abstract. The areas were chosen so that none holds more than 13% or less than 4% of the programme. An application area takes precedence over the technology: an AI tool for clinicians goes to *Health & Wellbeing*, with *AI & Agents* as its second area.
4. **Corners.** Inside each area, items are clustered with k-means on embeddings from a bge-m3 model fine-tuned on CHI data. This gives 173 corners, with a median of 16 talks each.
5. **Shelf notes.** For each corner, Opus writes a name and 2–3 questions its talks actually study. Each question lists the talks that answer it and how: yes, no, depends, or another angle. There are 494 questions in total.
6. **Packaging.** A small static encoder (8 MB, 128 dimensions) is distilled from the fine-tuned bge-m3. The talk vectors are precomputed and stored as int8. Everything ships as one zip of about 29 MB.

**Lookup (on the phone, 0.1–0.2 s, no LLM)**

1. The question is parsed by rules into a factor, an outcome and a direction ("Does VR fidelity raise presence?" → *VR fidelity*, *presence*, up). Comparisons ("A vs B"), negations ("distrust"), "What are the benefits of X for Z?", "What role does X play in Y?", statements and sentences pasted from a paper are also handled.
2. The 20 closest talks are found by combining the on-device encoder with BM25 keyword scores.
3. The areas of those 20 talks are counted to choose the neighbourhood, and their corners supply the themes and questions shown for a topic.
4. Each talk is judged by matching its result cards to the question's factor and outcome. The match decides its mix, and the matching sentence is quoted as evidence. When the question names no outcome ("Do voice assistants help older adults?"), a talk whose title names both the factor and the people goes under *Agrees*, quoting its result sentence. For a question taken from a shelf note, the talks listed in the note go first, in the mix the note gave them.

The same input always gives the same output.

More detail:
- `docs/angle_model.md`: judging and evaluation
- `docs/library.md`: neighbourhoods, corners and shelf notes
- `docs/rings.md`: mixes
- `docs/v7_engine.md`: which call fills which app screen

## Using it from the app

The app loads the engine in a Web Worker (`app/src/engine/ondevice.ts`) and calls a single function, `handle(request)`, which returns JSON. The main requests are:

| Request | Returns |
|---|---|
| `{"screen": "ask", "text": …}` | Whether the text is a topic or a question, the neighbourhood and a runner-up (`neighbourhoods`), suggested questions, matching talk titles |
| `{"screen": "topic", "text": …}` | Themes (corners), the questions CHI talks study on the topic with yes / it-depends counts, and an "Off your map" mix |
| `{"screen": "arc", "question": …, "view": "rings"}` | The four mixes, an answer card ("By count, mostly yes …"), and each talk's reason and quote |
| `{"screen": "mine", "name": …}` / `{"screen": "mine", "paper": id}` | An author's talks; for a paper, its area, its corner and the questions it answers |
| `{"screen": "parse", "text": …}` | How the question was read: factor, outcome, direction, compared-with |
| `{"screen": "overlap", "id": …, "text": …}` | The words a talk's abstract shares with a text, with their positions |

Fields the app relies on keep their names and meaning; `docs/v7_engine.md` lists them. Suggested audience questions in the engine output are written in advance by an LLM and are marked `"seed": true`. The app shows them apart from real questions and leaves them out of vote counts.

**Model package.** The model files are not stored in git. The deploy build (`npm run build:deploy`) downloads the release named by `MODEL_URL`, checks it against `MODEL_SHA256`, and serves it from the app's own domain.

| | |
|---|---|
| Current release | `model-2026-12-05b` |
| `MODEL_URL` | `https://github.com/Dongckim/CHI2027-Competition/releases/download/model-2026-12-05b/chi2026-retriever.zip` |
| `MODEL_SHA256` | `2d2c7ffa661625efd747e3c88cadfc045cd8dbc5532dc7e0f31fcdda3e86a646` |
| Size | 29.3 MB zipped, 49 MB unpacked |

To try a request outside the app, run this from the unpacked package:
```bash
node web/cli.mjs angles '{"screen": "arc", "question": "Does VR fidelity really raise presence?", "view": "rings"}'
```

## Evaluation

These are the main numbers; the full reports are in `docs/`.

- **Search.** The fine-tuned bge-m3 raised recall@8 on held-out queries from 0.89 to 0.93. The on-device encoder returns the same top result as the server model for 86% of queries.

The library and mix checks used independent LLM judges (Claude Opus 5.5 agents). Each judge read the inputs and decided its own answer before seeing the engine's; the labels are not human annotations.

- **Library labels.** Of 150 random talks, the judges agreed with the area of 146, and none were wrong (`docs/library_check.json`).
- **Neighbourhood of typed text.** The neighbourhood was acceptable for 77 of 80 test questions and 94 of 100 test words.
- **Mixes.** The gold set is 720 question–talk pairs, labelled by an LLM agent from each abstract. On it, the talks placed on the map had a precision of 0.87 (`docs/angle_eval.json`). Talks reached from a shelf-note question were judged right 77% of the time for *Agrees* and 74% for *It depends*.

**Known limits.**
- For a question typed in free form, the engine still misses many talks that answer it, especially when the paper names the factor in other words ("LLM assistance" for "AI assistance").
- *Wildcard* is the weakest mix: some picks share a word in another sense.
- Some question shapes are still read only as a search: "Why do people stop using X?", "What makes people trust X?", "How do older adults use X?".
- Input is read in English only.

## Privacy

The engine makes no network requests after the package is loaded, and it stores and logs nothing. Matching, the mixes, the reasons and the quotes are all computed on the device.

The ARC app around the engine sends data to others in three places, none of them stored beyond what is listed:

- **The "why it's here" note.** The question and the public abstracts it was matched with go to Claude, which writes the short note shown on a talk. Nothing is stored.
- **Live translation.** Voice goes to a translation service only while live translation is on, and is not stored.
- **Questions asked during talks.** These are stored anonymously so that others in the room can see them and tap "Me too": the text, its votes and report counts, with no name, email, IP address or device details. All of it is deleted after the conference, by June 2027.

There are no accounts. Plans, saves and history stay on the phone.

## Models, data and licences

| Component | Role | Licence |
|---|---|---|
| `BAAI/bge-m3` | Fine-tuned on CHI data; precomputes talk vectors, clusters corners, and teaches the on-device encoder | MIT |
| `BAAI/bge-small-en-v1.5` | Tokenizer and starting vocabulary of the on-device encoder | MIT |
| On-device encoder (`encoder.json`, `static_*.npy`) | Our distilled 8 MB query encoder | MIT |
| `Qwen/Qwen3-14B` | Build only: result cards, broader names, card questions | Apache 2.0 |
| `Qwen/Qwen2.5-7B-Instruct` | Build only: synthetic training queries, one-line summaries, seed questions, query expansions | Apache 2.0 |
| Claude Opus 5.5 (Anthropic) | Build only: neighbourhood labels, corner names, shelf notes, topic themes, area training data | Outputs used as data; no model weights ship |
| `@huggingface/tokenizers` (npm) | Tokenizer in the browser | Apache 2.0 |
| CHI 2026 programme feed | Talks, abstracts, schedule | CC BY-NC-SA 4.0 |

No language model runs on the device; the app's only call to one is the "why it's here" note described under [Privacy](#privacy). Files derived from the programme are released under CC BY-NC-SA 4.0, as the feed requires: the programme itself, the abstract vectors, the result cards, and the library. The code is MIT.

## Layout

| Path | Contents |
|---|---|
| `src/package/` | The engine in Python: `retriever.py` (search), `explorer.py` (authors, institutions), `arc.py` (schedule and rooms), `angles.py` (judging, mixes, library, all screens) |
| `src/web/` | The same engine in JavaScript for the browser; `load.mjs` is the entry point |
| `scripts/` | Data generation (`gen_*`), training (`train_*`), assembly (`build_*`), evaluation (`eval_*`), packaging (`package_model.py`). `.slurm` files are for the GPU cluster |
| `tests/` | Test cases, and a check that the Python and JavaScript engines give identical output |
| `docs/` | Design notes and evaluation reports |

## Rebuilding

Run every command from `recsys/`. `data/`, `models/` and `dist/` are not in git. GPU steps are SLURM jobs; on a single GPU, run the `python …` line inside each `.slurm` file directly.

```bash
python3 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt

# Programme: put the official CHI 2026 feed at data/raw/chi2026_latest.json
python scripts/preprocess.py
python scripts/build_program.py                      # program.json, venue.json

# Search
sbatch scripts/gen_queries.slurm                     # synthetic queries (Qwen2.5-7B)
sbatch scripts/train_retriever.slurm                 # fine-tune bge-m3
python scripts/embed_program.py                      # talk vectors
sbatch scripts/train_light.slurm --deploy static_d256 --dim 128   # on-device encoder
sbatch scripts/gen_expansions.slurm
python scripts/build_clusters.py && python scripts/build_subclusters.py && sbatch scripts/name_clusters.slurm
sbatch scripts/gen_offtopic.slurm && python scripts/train_relevance.py
sbatch scripts/gen_summaries.slurm

# Result cards and judging
sbatch scripts/gen_findings.slurm                    # result cards (Qwen3-14B)
python scripts/build_angles.py
sbatch scripts/gen_concepts.slurm && CHI_TASK=claims sbatch scripts/gen_concepts.slurm
sbatch scripts/gen_results.slurm && sbatch scripts/gen_valence.slurm
sbatch scripts/gen_card_questions.slurm && sbatch scripts/gen_card_summary.slurm
python scripts/build_angles.py                       # data/processed/angles.json

# Library (labelling and naming were done with Claude Opus 5.5 using
# scripts/prompts/library_tribes.txt and library_corners.txt)
python scripts/build_library.py inputs               # batches to label
python scripts/build_library.py tribes               # check labels, print area sizes
python scripts/build_library.py corners              # cluster corners
python scripts/build_library.py notes                # data/processed/library.json

# Package and test
python scripts/package_model.py                      # dist/chi2026-retriever/
python tests/run_cases.py && python tests/run_arc_cases.py && python tests/run_angle_cases.py
python tests/web_reference.py && node tests/run_web_parity.mjs
```

LLM steps resume from their shard files, so rerunning a step skips finished items. LLM output varies slightly between runs, so use the release zip to get the exact package.

Current results: angle cases 53/53, Arc cases 80/80, search cases 42/42, and identical Python/JavaScript output on 309/309 requests.
