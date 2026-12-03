#!/usr/bin/env python3
"""Score the blind check of the library engine (scripts/export_library_check.py + the judges'
files in data/eval/library_check/). Prints a summary and writes docs/library_check.json."""
import collections
import json
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
D = os.path.join(ROOT, "data", "eval", "library_check")
L = lambda f: json.load(open(os.path.join(D, f))) if os.path.exists(os.path.join(D, f)) else None  # noqa: E731
GENERIC = re.compile(r"^(Same (outcome|factor), another (factor|outcome)\.?|Near your (topic|question).*|"
                     r"Shares .* with your (topic|question)\.?|Same subject.*)$")


def pct(a, b):
    return round(100 * a / b, 1) if b else None


def main():
    rep = {}
    # automatic checks on every reason the engine gave
    rows = (L("mix_typed.json") or []) + (L("mix_note.json") or [])
    rea = (L("mix_typed_reasons.json") or []) + (L("mix_note_reasons.json") or [])
    ab = {r["key"]: r["abstract"] for r in rows}
    auto = collections.Counter()
    for r in rea:
        w = (r["why"] or "").strip()
        auto["n"] += 1
        auto["empty why"] += not w
        auto["generic why"] += bool(GENERIC.match(w))
        auto["why over 16 words"] += len(w.split()) > 16
        auto["quote not in abstract"] += bool(r["quote"]) and r["quote"].strip() not in ab.get(r["key"], "")
    rep["auto"] = dict(auto)
    # J1 tribes
    gold, eng = L("tribe_gold.json"), L("tribe_engine.json")
    if gold:
        g = {x["n"]: x for x in gold}
        out = {}
        for part, sel in (("questions", lambda n: n < 80), ("words", lambda n: n >= 80)):
            es = [e for e in eng if sel(e["n"]) and e["n"] in g]
            best = sum(e["tribe"] == g[e["n"]]["best"] for e in es)
            ok = sum(e["tribe"] in g[e["n"]]["acceptable"] for e in es)
            two = sum(g[e["n"]]["best"] in (e["tribe"], e["also"]) for e in es)
            out[part] = {"n": len(es), "best": best, "acceptable": ok, "best_in_first_two": two}
        out["misses"] = [f"{e['text']}: {e['tribe']} (gold {g[e['n']]['best']})" for e in eng
                         if e["n"] in g and e["tribe"] not in g[e["n"]]["acceptable"]]
        rep["tribes"] = out
    # J2 topic screen
    tj = L("topic_judged.json")
    if tj:
        th = collections.Counter(t["fit"] for x in tj for t in x["themes"])
        qf = collections.Counter(q["fit"] for x in tj for q in x["questions"])
        nat = sum(bool(q.get("natural")) for x in tj for q in x["questions"])
        nq = sum(len(x["questions"]) for x in tj)
        first = collections.Counter(x["questions"][0]["fit"] for x in tj if x["questions"])
        rep["topic"] = {"themes": dict(th), "questions": dict(qf), "first_question": dict(first),
                        "natural_pct": pct(nat, nq), "words": len(tj)}
    # J3 / J4 mixes
    for tag, jf, rf in (("typed", "mix_typed_judged.json", "mix_typed_reasons.json"),
                        ("note", "mix_note_judged.json", "mix_note_reasons.json")):
        j = L(jf)
        if not j:
            continue
        app = {r["key"]: r for r in L(rf)}
        conf = collections.Counter()
        ok = collections.Counter()
        tot = collections.Counter()
        reason = collections.Counter()
        # lenient: a Wildcard is fine when the judge says wild or angle; an angle is fine as angle or wild
        fine = {"agree": {"agree"}, "depends": {"depends"}, "angle": {"angle", "wild"}, "wild": {"wild", "angle"}}
        for x in j:
            a = app[x["key"]]["mix"]
            conf[(a, x["label"])] += 1
            tot[a] += 1
            ok[a] += x["label"] in fine[a]
            reason[x["reason"]] += 1
        rep[f"mix_{tag}"] = {"n": len(j), "precision_by_mix": {m: f"{ok[m]}/{tot[m]} ({pct(ok[m], tot[m])}%)" for m in tot},
                             "off_on_map": f"{sum(v for (a, l), v in conf.items() if l == 'off')}/{len(j)}",
                             "answers_judged_answers": sum(v for (a, l), v in conf.items() if a in ('agree', 'depends') and l in ('agree', 'depends')),
                             "reasons": dict(reason), "confusion": {f"{a}->{l}": v for (a, l), v in sorted(conf.items())}}
    # J5 paper labels
    pj = L("paper_judged.json")
    if pj:
        rep["papers"] = {"n": len(pj), "main": dict(collections.Counter(x["main"] for x in pj)),
                         "sub": dict(collections.Counter(x["sub"] for x in pj)),
                         "evidence": dict(collections.Counter(x["evidence"] for x in pj))}
    json.dump(rep, open(os.path.join(ROOT, "docs", "library_check.json"), "w"), ensure_ascii=False, indent=1)
    print(json.dumps(rep, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
