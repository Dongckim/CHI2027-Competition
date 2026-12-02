#!/usr/bin/env python3
"""Inputs for the Opus topic pass (12/2): for each word or topic an attendee may type, the CHI
talks the phone's search finds first, so an agent can group them into named themes and write the
questions they answer.

Terms: the narrowing list (narrow_todo.json, scripts/build_narrow_todo.py), less single words that
are no topic ("completed", "most"). For each, the first TOPIC_TALKS talks of the default formats
with their title and one finding (the first result card's one-line summary, else the abstract's
first sentence).

Output: data/processed/topic_opus_in/batch_<k>.json  [{"key", "term", "talks": [[id, title, finding]]}]

  python scripts/build_topic_todo.py
"""
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "src", "package"))
os.environ.setdefault("CHI_ANGLES_DIR", os.path.join(ROOT, "data", "processed"))
import angles as A  # noqa: E402

PKG = os.path.join(ROOT, "dist", "chi2026-retriever")
PROC = os.path.join(ROOT, "data", "processed")
TOPIC_TALKS = 18
BATCH = 50
NOT_TOPIC = set("""improve increase reduce most more less many other across able high low new use used using
make made show shown find found help better best good great large small single multiple different various
specific overall general common current future recent first second third""".split())


def main():
    eng = A.Angles(PKG)
    types = eng._types(eng._formats({}))
    todo = json.load(open(os.path.join(PROC, "narrow_todo.json"), encoding="utf-8"))
    rows, seen = [], set()
    # a single word stays only when the offline passes used it as a research concept: a card's
    # factor, outcome or people, a general name, or what a talk is about, in at least 2 talks
    concept = {}
    for xid, info in ((it_id, eng.info.get(i)) for i, it_id in enumerate(it["id"] for it in eng.items)):
        if not info:
            continue
        ps = set()
        for cd in info.get("cards", []):
            ps.update((cd["f"], cd["o"]) + ((cd["p"],) if cd.get("p", -1) >= 0 else ()))
        for t_ in info.get("gen", {}).values():
            ps.update(t_)
        for lst in info.get("about", {}).values() if isinstance(info.get("about"), dict) else []:
            ps.update(lst)
        for p_ in ps:
            w = eng.phrases[p_].lower().strip()
            concept[w] = concept.get(w, 0) + 1
    for t in todo:
        term, key = t["term"].strip(), t["key"]
        words = A.content(term.lower())[0]
        if key in seen or not words:
            continue
        if len(term.split()) == 1:
            w = term.lower()
            if (w in NOT_TOPIC or w in A.PLAIN or w in A.VAGUE or len(w) < 3
                    or re.search(r"(ed|ly)$", w) or concept.get(w, 0) < 2):
                continue
        seen.add(key)
        score = eng._rank(term)
        pool = [int(i) for i in np.argsort(-score, kind="stable") if int(i) in eng.alive_set
                and eng.items[int(i)]["type"] in types][:TOPIC_TALKS]
        talks = []
        for i in pool:
            info = eng.info.get(i) or {}
            k = next((k for k, cd in enumerate(info.get("cards", [])) if cd["st"] == "result"
                      and (info.get("sum") or {}).get(k)), None)
            if k is not None:
                finding = info["sum"][k]
            else:
                ab = " ".join((eng.items[i]["abstract"] or "").split())
                finding = re.split(r"(?<=[.?!])\s", ab, 1)[0]
            talks.append([eng.items[i]["id"], eng.items[i]["title"][:110], finding[:160]])
        rows.append({"key": key, "term": term, "talks": talks})
    out = os.path.join(PROC, "topic_opus_in")
    os.makedirs(out, exist_ok=True)
    for b in range(0, len(rows), BATCH):
        with open(os.path.join(out, f"batch_{b // BATCH:02d}.json"), "w", encoding="utf-8") as f:
            json.dump(rows[b:b + BATCH], f, ensure_ascii=False, indent=0)
    print(len(rows), "terms in", (len(rows) + BATCH - 1) // BATCH, "batches")


if __name__ == "__main__":
    main()
