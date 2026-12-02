#!/usr/bin/env python3
"""Turn the Opus topic pass (12/2) into the files the phone reads.

Claude Opus 5.5 agents read, for each word or topic an attendee may type, the talks the
phone's search finds first (scripts/build_topic_todo.py), grouped the ones really about it
into 2-3 named themes ("Printed structures that sense and move") and wrote 5 questions those
talks answer. This keeps a theme only with ids from that term's own talks (2 or more, each talk
in one theme) and writes:
  data/processed/topic_themes.json             {"<key>": [{"name", "desc", "ids": [...]}]}
  data/processed/narrow_raw_opus/shard_0.json  {"<key>": [{"q": question}, ...]}  for build_narrow.py

  python scripts/build_topic_themes.py
"""
import glob
import json
import os
from collections import Counter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PROC = os.path.join(ROOT, "data", "processed")


def main():
    terms = {}
    for f in sorted(glob.glob(os.path.join(PROC, "topic_opus_in", "batch_*.json"))):
        for t in json.load(open(f, encoding="utf-8")):
            terms[t["key"]] = t
    themes, questions, st = {}, {}, Counter()
    for f in sorted(glob.glob(os.path.join(PROC, "topic_opus_raw", "batch_*.json"))):
        try:
            d = json.load(open(f, encoding="utf-8"))
        except json.JSONDecodeError:
            st["bad batch"] += 1
            continue
        for key, r in d.items():
            if key not in terms or not isinstance(r, dict):
                continue
            st["terms"] += 1
            if r.get("skip"):
                st["skipped"] += 1
                continue
            allowed = {t[0] for t in terms[key]["talks"]}
            used, kept = set(), []
            for th in r.get("themes") or []:
                if not isinstance(th, dict) or not isinstance(th.get("name"), str):
                    continue
                ids = []
                for x in th.get("ids") or []:
                    try:
                        x = int(x)
                    except (TypeError, ValueError):
                        continue
                    if x in allowed and x not in used:
                        ids.append(x)
                        used.add(x)
                if len(ids) >= 2:
                    kept.append({"name": " ".join(th["name"].split()), "desc": " ".join(str(th.get("desc") or "").split()),
                                 "ids": ids})
            if kept:
                themes[key] = kept
                st["with themes"] += 1
            qs = [" ".join(q.split()) for q in r.get("questions") or [] if isinstance(q, str) and q.strip()]
            if qs:
                questions[key] = [{"q": q} for q in qs]
    with open(os.path.join(PROC, "topic_themes.json"), "w", encoding="utf-8") as fh:
        json.dump(dict(sorted(themes.items())), fh, ensure_ascii=False, separators=(",", ":"))
    os.makedirs(os.path.join(PROC, "narrow_raw_opus"), exist_ok=True)
    with open(os.path.join(PROC, "narrow_raw_opus", "shard_0.json"), "w", encoding="utf-8") as fh:
        json.dump(questions, fh, ensure_ascii=False)
    print(dict(st), "| missing batches:", len(glob.glob(os.path.join(PROC, "topic_opus_in", "batch_*.json")))
          - len(glob.glob(os.path.join(PROC, "topic_opus_raw", "batch_*.json"))))


if __name__ == "__main__":
    main()
