# ARC v7: which engine call fills which screen (12/2)

The v7 prototype (`ARC-v7-prototype.html`) and the Figma file "ARC Mobile Wireframes" (v7 pages) define the final screens. Every call below runs on the phone through `handle(request)`, in either the JavaScript engine (`web/angles.mjs`) or the Python one. Each section starts with the request; the bullets name the response fields each screen uses.

## 05 · Ask (typing)

`{"screen": "ask", "text": "AI explanations"}`

- **Explore a topic "AI explanations"**: show it when `kind` is `"topic"`. "About N talks" is `matching`.
- **Or ask a question**: `suggestions[].question`.
- **Talks**: `talks[]` (new). Up to two talks whose title holds the typed words, each with `{id, title, day_label, time, room}`.
- **Your neighbourhood** (11): `neighbourhood`, `{id, name, desc, corner}`. Since 12/2 it is the library's tribe that the first 20 talks vote for, and `corner` is the corner inside it that most of them sit in, for example AI & Agents with "LLM sycophancy and user trust" for "trust" (`docs/library.md`). `tribe` carries the same tribe with its shape, `votes` and `also`.
- **warning**: something CHI does not cover, or a language other than English.

## 06–08 · Start from your paper

These use the existing `mine` screen:
- `{"screen": "mine", "name": "seo"}` returns the authors and their talks.
- `{"screen": "mine", "paper": <talk id>}` returns the questions made from that paper's own results. These fill the "ARC read your abstract" options.

## 10–13 · Question mode: four mixes

`{"screen": "arc", "question": "...", "when": "week" | "days": [...], "formats": [...], "view": "rings"}`

- **Mixes** (QMIX): `mixes[]`, four entries `{id, tag: agree | depends | angle | wild, label, name, sub, ids, pool, empty}`. The cards for `pool` talks are in `pool_nodes`.
- **Answer card** (13): `answer` (new).
  - `counts`: `{agree, depends, angle, wild}`
  - `total`
  - `line`: "By count, mostly yes. 1 talk shows when it doesn't hold."
  - `note`: "A count of the 7 talks ARC picked, not a verdict…"
- **Talk rows** (14, 15): each node has the following.
  - `mix.tag`
  - `mix.why`, the short line, for example "Helps, but costs accuracy."
  - `mix.q`, the quote, word for word from the abstract
  - `first_author` (new), for example "L. Moreno"
  - `day_label`, `time`, `room`
  - `tribe`
- **15b · Add talks**: use `{"screen": "edit", ...}` with `search`. Each card has `mix.tag`. If it differs from the mix being filled, show "ARC reads this as 'It depends', not 'Agrees'".
- **People near your question**: the `first_author`, `time` and `day_label` of the first nodes.

## 10b, 13b · Topic mode: themes (new)

`{"screen": "topic", "text": "AI explanations", "when": "week" | "days": [...], "formats": [...]}`

- **"12 talks in your themes · about 27 at CHI"**: `summary_line`, or build it from `in_themes` and `matching`.
- **What CHI talks study about this**: `questions[]`, each `{question, yes, depends}`.
  - The line "3 say yes · 3 say it depends" comes from `yes` and `depends`.
  - Tapping a question calls `arc` with it and `view: "rings"`.
  - The list is empty when `warning` is set.
- **Theme mixes** (TOPICMIX): `mixes[]`.
  - Themes are `{id: t1..t3, tag: "theme", name, desc, cluster, source, ids, pool}`.
  - Since 12/2 the themes are the library's corners that most of the first 20 talks sit in (`source: "library"`, `cluster` is the corner id). The questions above are those corners' shelf notes, each also with `angle`, `corner` and the talk `ids`, and asking one puts its talks in the mixes its note gave them.
  - When fewer than 3 corners have 2 talks on the chosen days, the themes written offline by Opus for 1,371 common words fill in (`source: "written"`).
  - For other words, they are the named sub-clusters (`source: "cluster"`), using only talks that contain the topic's words.
  - The last mix is "Off your map" (`tag: "wild"`): talks from other areas that still use the topic's words. It is left out when there are none.
- **Talks**: `nodes[]`. Each has `mix_id`, `tag`, `first_author`, `mix.why`, `mix.q` and `quote`. `quote` is the abstract sentence with the topic's words underlined.
  - `why` is the talk's result nearest the topic.
  - If no result is near the topic, it says which of the topic's words the talk shares.
  - Failing both, it is the talk's first result.
- **Speed**: 0.23 s median and 0.30 s at p90, from the JavaScript engine on the server.

## 16 · Talk

- **Why it's here**: `mix.why`, or `reason.because` for a longer line.
- **From the abstract**: `mix.q`, or `reason.quote` with its highlights.
- **Similar, same day**: other nodes or `pool_nodes` with the same `mix.tag` on the same `day`.
- **Make mixes from this talk**: `{"screen": "mine", "paper": <talk id>}`, then `arc` with the chosen question.

## Not from the engine

These screens need a server or come from the app itself:
- Audience questions and "me too" votes (16, 31, 36)
- Live translation (33, 34)
- Sharing and QR (17–19)
- The day plan's overlaps and walking times (23, 27): the app works these out from the nodes' `start`, `end` and `room`

## For the app: public calls and fields that stay (12/3)

- **Reading a question:** `{"screen": "parse", "text": …}` returns `{text, kind, x, y, direction, context, versus, corrected}`. It gives the same `x` and `y` as `question()`, after spelling fixes.
  - `versus` is what X is compared with ("AI tutors vs human tutors for learning": x `ai tutors`, versus `human tutors`). It is empty otherwise.
  - `question()` and `_shared()` keep their names and behaviour, but new app code should call these screens.
- **Shared words:** `{"screen": "overlap", "id": <talk id>, "text": …}` returns `{id, words: [{word, start, end}]}`. These are the words of the text that the talk's abstract uses too, with their character positions in the abstract.
- **Two neighbourhoods to pick from:** `ask` and `topic` return `neighbourhoods`, the two tribes the first 20 talks vote for most. Each has `{id, name, shape, symbol, color, desc, votes, share, corner, close}`.
  - `close` is true on the second one when it has at least half the first one's votes.
  - `neighbourhood` and `tribe` still name the first.
- **Fields that stay:**
  - `matching`, `warning`
  - `tribe.votes`, `tribe.also`
  - `neighbourhood.corner`
  - on every node: `confidence`, `why.sentence`, `mix.{tag, why, q}`
  - on topic questions: `yes`, `depends`
  
  Their names and meaning do not change. A change of meaning will be announced in the PR first.
- **Starting from one's own paper:** `mine` with `paper` returns, besides `questions`, the paper's own `tribe`, its `neighbourhood` with its corner, and `shelf_questions`. The shelf questions are the corner's questions, the ones the paper itself answers first, each with `yours` (the paper's stance) and `your_why`. An `arc` with `mine` uses the paper's own tribe.
