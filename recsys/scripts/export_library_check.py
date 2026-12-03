#!/usr/bin/env python3
"""Engine outputs for a blind check of the library engine (12/3), judged by Claude Opus 5.5 agents.

  tribe_items.json    180 texts (80 questions, 100 words of the old tribe evaluation), no answers
  tribe_engine.json   the engine's tribe, also and neighbourhood corner for each
  topic_items.json    100 words: the corner themes (with 3 talk titles each) and the 3 questions
  mix_typed.json      40 typed questions: every Arc talk (question, title, abstract) without the
                      engine's mix; mix_typed_reasons.json the mix, why and quote it gave
  mix_note.json       the same for 40 words' first shelf-note question
  paper_items.json    150 random items with their library labels, for an audit

  python scripts/export_library_check.py     -> data/eval/library_check/
"""
import json
import os
import random
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PKG = os.path.join(ROOT, "dist", "chi2026-retriever")
sys.path.insert(0, PKG)
sys.path.insert(0, os.path.join(ROOT, "scripts"))
OUT = os.path.join(ROOT, "data", "eval", "library_check")


def main():
    import angles as A
    import train_tribe as T
    eng = A.Angles(PKG)
    ab = {it["id"]: it.get("abstract") or "" for it in eng.items}
    evq, evw = T.eval_sets()
    texts = [t for t, _ in evq] + list(evw)
    items, engine = [], []
    for n, t in enumerate(texts):
        a = eng.handle({"screen": "ask", "text": t})
        items.append({"n": n, "text": t})
        nb = a.get("neighbourhood") or {}
        engine.append({"n": n, "text": t, "tribe": (a.get("tribe") or {}).get("name"), "also": (a.get("tribe") or {}).get("also"),
                       "corner": (nb.get("corner") or {}).get("name"), "warning": bool(a.get("warning"))})
    json.dump(items, open(os.path.join(OUT, "tribe_items.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(engine, open(os.path.join(OUT, "tribe_engine.json"), "w"), ensure_ascii=False, indent=1)

    topics = []
    title = {it["id"]: it["title"] for it in eng.items}
    for w in evw:
        r = eng.handle({"screen": "topic", "text": w, "when": "week"})
        topics.append({"word": w, "warning": bool(r.get("warning")),
                       "themes": [{"name": m["name"], "desc": m.get("desc", ""), "source": m.get("source"),
                                   "talks": [title[i] for i in m["ids"]]} for m in r["mixes"] if m["tag"] == "theme"],
                       "questions": [q["question"] for q in r["questions"]]})
    json.dump(topics, open(os.path.join(OUT, "topic_items.json"), "w"), ensure_ascii=False, indent=1)

    def arc_rows(question, tag):
        r = eng.handle({"screen": "arc", "question": question, "when": "week", "view": "rings"})
        rows, reasons = [], []
        for nd in r["nodes"]:
            k = f"{tag}-{nd['id']}"
            rows.append({"key": k, "question": question, "title": nd["title"], "abstract": ab.get(nd["id"], "")[:2200]})
            reasons.append({"key": k, "mix": nd["mix"]["tag"], "why": nd["mix"]["why"], "quote": nd["mix"]["q"]})
        return rows, reasons
    rnd = random.Random(7)
    qs = [t for t, _ in evq]
    rows, rea = [], []
    for k, q in enumerate(rnd.sample(qs, 40)):
        a, b = arc_rows(q, f"t{k}")
        rows += a
        rea += b
    json.dump(rows, open(os.path.join(OUT, "mix_typed.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(rea, open(os.path.join(OUT, "mix_typed_reasons.json"), "w"), ensure_ascii=False, indent=1)
    rows, rea = [], []
    for k, t in enumerate([x["word"] for x in topics if x["questions"]][:40]):
        a, b = arc_rows(next(x for x in topics if x["word"] == t)["questions"][0], f"n{k}")
        rows += a
        rea += b
    json.dump(rows, open(os.path.join(OUT, "mix_note.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(rea, open(os.path.join(OUT, "mix_note_reasons.json"), "w"), ensure_ascii=False, indent=1)

    lib = json.load(open(os.path.join(PKG, "library.json")))
    names = {t["id"]: t["name"] for t in lib["tribes"]}
    prog = {str(it["id"]): it for it in json.load(open(os.path.join(PKG, "program.json")))}
    ids = rnd.sample(sorted(i for i in lib["items"] if (prog.get(i, {}).get("abstract") or "") not in ("", "TBD")), 150)
    papers = [{"id": int(i), "title": prog[i]["title"], "abstract": prog[i]["abstract"][:2200],
               "main": names[lib["items"][i][0]], "sub": names.get(lib["items"][i][1]),
               "evidence": lib["items"][i][4]} for i in ids]
    json.dump(papers, open(os.path.join(OUT, "paper_items.json"), "w"), ensure_ascii=False, indent=1)
    print(len(items), "texts;", len(topics), "words;", "typed nodes", sum(1 for _ in open(os.path.join(OUT, "mix_typed.json"))) and len(json.load(open(os.path.join(OUT, "mix_typed.json")))),
          "note nodes", len(json.load(open(os.path.join(OUT, "mix_note.json")))), "; papers", len(papers))


if __name__ == "__main__":
    main()
