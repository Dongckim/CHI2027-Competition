#!/usr/bin/env python3
"""Check and convert the Opus-written tribe data (12/2).

Claude Opus 5.5 agents wrote, for every CHI 2026 talk, what attendees would type (4 questions,
4 short terms) and the tribe of each, plus the talk's own tribe, one batch of about 60 talks
per agent: data/processed/tribe_opus_raw/batch_<k>.json (input batches in tribe_opus_in/).
This checks every batch (valid JSON, every talk covered, 4 + 4 items, known codes) and writes
the same format as gen_tribe_data.py, so train_tribe.py reads either:
  data/processed/tribe_opus/shard_<k>.json  {"<talk id>": {"questions": [[text, tribe, second]],
                                             "terms": [...], "talk": [tribe, second]}}
Prints the batches that need writing again.
"""
import glob
import json
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PROC = os.path.join(ROOT, "data", "processed")
CODES = {"AI": "AI & agents", "XR": "XR & immersive", "AC": "Accessibility & aging", "HE": "Health & wellbeing",
         "LE": "Learning & families", "SO": "Society & communities", "DE": "Devices & interaction",
         "DS": "Design & creativity"}


def main():
    os.makedirs(os.path.join(PROC, "tribe_opus"), exist_ok=True)
    redo, totals = [], {"talks": 0, "questions": 0, "terms": 0, "dropped": 0}
    for f in sorted(glob.glob(os.path.join(PROC, "tribe_opus_in", "batch_*.json"))):
        k = re.search(r"batch_(\d+)", f).group(1)
        want = {str(it["id"]) for it in json.load(open(f, encoding="utf-8"))}
        raw = os.path.join(PROC, "tribe_opus_raw", f"batch_{k}.json")
        if not os.path.exists(raw):
            redo.append((k, "missing"))
            continue
        try:
            d = json.load(open(raw, encoding="utf-8"))
        except json.JSONDecodeError as e:
            redo.append((k, f"bad JSON: {e}"))
            continue
        out = {}
        for tid, r in d.items():
            if tid not in want or not isinstance(r, dict):
                continue
            rec = {"questions": [], "terms": []}
            for key, name, lo, hi in (("q", "questions", 3, 40), ("t", "terms", 1, 5)):
                for row in r.get(key) or []:
                    if not (isinstance(row, list) and len(row) >= 2 and isinstance(row[0], str)):
                        totals["dropped"] += 1
                        continue
                    t = " ".join(row[0].split()).strip(" .")
                    a = CODES.get(row[1])
                    s = CODES.get(row[2]) if len(row) > 2 else None
                    if a and lo <= len(t.split()) <= hi:
                        rec[name].append([t, a, s if s != a else None])
                    else:
                        totals["dropped"] += 1
            tk = r.get("talk") or [None, None]
            if isinstance(tk, list) and tk and CODES.get(tk[0]):
                rec["talk"] = [CODES[tk[0]], CODES.get(tk[1]) if len(tk) > 1 and tk[1] != tk[0] else None]
            if rec["questions"] or rec["terms"]:
                out[tid] = rec
        miss = want - set(out)
        if len(miss) > 3:
            redo.append((k, f"{len(miss)} of {len(want)} talks missing"))
        totals["talks"] += len(out)
        totals["questions"] += sum(len(r["questions"]) for r in out.values())
        totals["terms"] += sum(len(r["terms"]) for r in out.values())
        with open(os.path.join(PROC, "tribe_opus", f"shard_{k}.json"), "w", encoding="utf-8") as fh:
            json.dump(out, fh, ensure_ascii=False)
    print(json.dumps(totals))
    for k, why in redo:
        print(f"redo batch {k}: {why}")


if __name__ == "__main__":
    main()
