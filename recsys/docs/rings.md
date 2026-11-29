# Rings: Answers, Angles, Wildcards (engine, 11/29)

The Arc can be shown by **how far each talk is from the question**, inner ring to outer ring,
instead of by relation (Support / Reframe / Challenge). The idea is the same as "Top picks,
Because you watched, Something different".

| Ring | Short | What goes in | Tags |
|---|---|---|---|
| **Answers** | studies your question | Support and Challenge: a result tests the asked factor and outcome | `agrees`, `try it`, `disagrees`, `no effect`, `with limits` |
| **Angles** | same topic, different lens | Reframe: same outcome with another factor, same factor with another outcome, or other people | `other factor`, `other outcome`, `other people` |
| **Wildcards** | worth a look anyway | Talks on the same subject with no result on the question, plus 1 to 2 talks from another tribe that share its words | `same subject`, `new lens` |

The verdicts underneath are unchanged and are the ones scored against the gold labels. Rings
only regroup them.

**Is the grouping right?** On the gold-labelled stops of the 80 evaluation questions, the share
the gold calls off-topic rises from the inner ring to the outer one:

| Ring | Off-topic share |
|---|---|
| Answers | 1 of 38 (3%) |
| Angles | 34 of 289 (12%) |
| Wildcards | 31 of 107 (29%) |

So the outer ring holds the least certain stops, which is what "worth a look anyway" promises.

## Request

The default is unchanged. Add `"view": "rings"` to the arc request:

```json
{"screen": "arc", "question": "Do AI explanations increase user trust?", "when": "week", "view": "rings"}
```

In ring view the Arc is built by ring:
- Answers: at most 3 (2 on an Arc of fewer than 6 stops).
- Wildcards: at most 2 (1 on an Arc of fewer than 6 stops).
- Angles: the rest.

Wildcard candidates also come from beyond the 40 talks read: talks from other tribes that still touch the question.

## Response

All existing fields stay. Two things are added.

1. **Every node**, in any view, and every edit card, has:

```json
"ring": "answers",
"ring_name": "Answers",
"tag": "with_limits",
"tag_label": "with limits",
"reason": {
  "headline": "Helps, but at a cost",
  "because": "Read-only CoT decreases accuracy compared to editable CoT.",
  "match": "The question asks about AI explanations and user trust; it tested read-only cot and found a cost in accuracy.",
  "quote": {"text": "In contrast, read-only CoT increases agreement ...", "start": 812, "end": 1003, "highlight": [[13, 25], [150, 158]]}
}
```

2. **The arc response in ring view** has `"view": "rings"` and:

```json
"rings": [
  {"key": "answers",   "name": "Answers",   "short": "studies your question",      "ids": [222111, 230134], "empty": null},
  {"key": "angles",    "name": "Angles",    "short": "same topic, different lens", "ids": [...],            "empty": null},
  {"key": "wildcards", "name": "Wildcards", "short": "worth a look anyway",        "ids": [...],            "empty": null}
]
```

`empty` is the line to show when a ring has no stop. Only Answers has one: "No talk tests your
question head on. The closest ones are under Angles."

## Why a talk is in its ring (`reason`)

Every reason is made only of things the person can check:

- **`headline`**: the verdict in one line, from the tag.
- **`because`**: what the talk found. This is the result card's one-sentence finding (written offline by Qwen3-14B from the abstract sentence), or a plain template when there is none. For Wildcards it says which of the question's words the talk shares and how it differs.
- **`match`**: what of the talk's work meets the question.
  - Answers: "The question asks about X and Y; it tested A and B" (the Arc's question; for a typed word, the sharper one it was built on), or "Its result answers yes to “...”" when the match came from a question the result answers.
  - Angles: the same / other line ("Same outcome: presence · Other factor: usage frequency").
  - Wildcards: empty.
- **`quote`**: the abstract sentence the verdict rests on, verbatim (`text` equals `abstract[start:end]`), with the matched phrases underlined (`highlight`, offsets into `text`). For Wildcards it is the first sentence that uses a shared word, with those words underlined.

The shared words are the question's factor and outcome words, never its verb ("reduce",
"raise"). A Wildcard picked from another tribe names that tribe and what kind of work it is:
"It shares “pedestrians” and “safety” with your question, but comes at it from XR & immersive,
as a study."

## Playlist screen (mixes, for the team prototype)

The team prototype (ARC End-to-End, Spotify skeleton) shows four mixes. Ring view returns them
ready to draw. They sit on the same three rings, with Answers split into the talks that agree
and the talks that set a limit on the question:

| Mix | `tag` | Ring | `sub` | Tags inside |
|---|---|---|---|---|
| m1 | `agree` | Answers | Agrees with your question | agrees, try it |
| m2 | `depends` | Answers | It depends: conditions and limits | disagrees, no effect, with limits |
| m3 | `angle` | Angles | Same topic, new angle | other factor, other outcome, other people |
| m4 | `wild` | Wildcards | Worth a look anyway | same subject, new lens |

```json
"mixes": [
  {"id": "m1", "tag": "agree", "ring": "answers", "label": "Agrees",
   "name": "How AI explanations can raise user trust", "sub": "Agrees with your question",
   "ids": [254188, 230134], "pool": [229876, 251002], "empty": null},
  {"id": "m2", "tag": "depends", "ring": "answers", "label": "It depends",
   "name": "The limits of AI explanations", "sub": "It depends: conditions and limits", "ids": [...], "pool": [], "empty": null},
  {"id": "m3", "tag": "angle", "ring": "angles", "label": "New angle", "name": "User trust, seen differently", ...},
  {"id": "m4", "tag": "wild", "ring": "wildcards", "label": "Wildcard", "name": "Off your map", ...}
],
"pool_nodes": [ ...cards of the pool talks, same shape as nodes... ]
```

- **`ids`** are the stops on the Arc, so every stop is in exactly one mix.
- **`pool`** holds up to 4 more talks of the same mix that are not on the Arc, for the "add" list. Their full cards are in `pool_nodes`.
- **`name`** is made from the question, like the prototype's mix titles.
- **`empty`** is the line for an empty Agrees or It depends mix ("No talk tests your question and agrees.", "No talk found a limit or the opposite.").

Every node and pool node also has the row fields of the prototype's `TALKS`:

```json
"mix": {"tag": "depends", "label": "It depends", "why": "Helps, but costs accuracy.",
        "q": "In contrast, read-only CoT increases agreement with the AI and induces ..."}
```

- **`why`** is one short line built from the card. Any phrase over 4 words is left out, so a row never runs long. Examples:
  - "Tests correct rationales on trust."
  - "Same outcome, another factor: micro goals."
  - "Shares “AI” and “trust”, from another field."
- **`q`** is the quote, `reason.quote.text`, verbatim from the abstract.

Over the 80 evaluation questions, the Agrees mix has a stop in 27 Arcs, It depends in 8, New angle in 78 and Wildcard in all 80. For 15 typed words, Agrees has one in all 15. A typed word is first narrowed to a question that has a Support.

## Cost on the phone

There are no new files, so the download is unchanged. Arc time in ring view, from the JavaScript engine on the server:

| | Median | p90 |
|---|---|---|
| Ring view, with mixes | 0.28 s | 0.50 s |
| Default view | 0.26 s | 0.38 s |

The extra time is the search for wildcard candidates. The mixes and their pool add about 0.02 s at the median (warm engine: 0.065 s against 0.050 s).

## Code

- **Python:** `src/package/angles.py`: `RINGS`, `_evidence`, `_shared`, `_sentence_at`, `_ring_key`, `_ring`, `_ring_groups`, `_build(..., rings=True)`, `MIXES`, `_mix_tag`, `_short_why`, `_mixes`.
- **JavaScript:** `src/web/angles.mjs`, the same names in camelCase.
- **Tests:**
  - `tests/run_angle_cases.py`, case "rings": ring order, quotas, a reason on every stop, quotes verbatim from the abstract, four mixes holding every stop once, pool talks off the Arc, a short why and a quote on every row.
  - 5 ring-view cases in `tests/angle_cases.json` for the Python/JavaScript parity check.
