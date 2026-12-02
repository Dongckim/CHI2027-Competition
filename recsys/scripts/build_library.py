#!/usr/bin/env python3
"""The CHI library: every programme item shelved in a tribe (main and sub) and a corner.

  1. tribes   Claude Opus 5.5 (scripts/prompts/library_tribes.txt) read each item (title, session names, abstract) and wrote its keywords,
              main tribe, sub tribe, a one-sentence reason and a quote from the abstract
              (data/processed/library_raw/bNN.json from library_in/bNN.json; the programme carries
              no author keywords, so the keywords are written from the abstract).
  2. corners  Inside each tribe the items are clustered on the teacher embeddings the model was built
              from (models/program_emb.npy, bge-m3-chi): about one corner per 16 items.
              -> data/processed/corners_in/cNN.json for Opus to name.
  3. notes    Opus (scripts/prompts/library_corners.txt) named each corner and wrote 2-3 questions its items study, each with the ids that
              answer it and how (yes, depends, no, angle) (corners_raw/cNN.json).
              -> data/processed/library.json, read by the engine (Angles._library).

  python scripts/build_library.py inputs     # stage 1 input: library_in/bNN.json, 60 items each
  python scripts/build_library.py tribes     # check stage 1, print tribe sizes
  python scripts/build_library.py corners    # stage 2
  python scripts/build_library.py notes      # stage 3 -> library.json
"""
import collections
import glob
import json
import math
import os
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
P = lambda *a: os.path.join(ROOT, *a)  # noqa: E731
TRIBES = json.load(open(P("data", "processed", "tribes_v2.json")))
TIDS = [t["id"] for t in TRIBES["tribes"]]
PER_CORNER = 16
STANCES = ("yes", "depends", "no", "angle")


def items_in():
    out = {}
    for f in sorted(glob.glob(P("data", "processed", "library_in", "b*.json"))):
        for it in json.load(open(f)):
            out[it["id"]] = it
    return out


def labels():
    src = items_in()
    lab, bad = {}, collections.Counter()
    for f in sorted(glob.glob(P("data", "processed", "library_raw", "b*.json"))):
        for r in json.load(open(f)):
            i = r.get("id")
            if i not in src:
                bad["unknown id"] += 1
                continue
            if r.get("main") not in TIDS:
                bad["bad main"] += 1
                continue
            sub = r.get("sub")
            if sub not in TIDS or sub == r["main"]:
                if sub not in (None, "null", ""):
                    bad["bad sub dropped"] += 1
                sub = None
            q = (r.get("quote") or "").strip()
            if q and q not in src[i]["abstract"]:
                bad["quote not in abstract (dropped)"] += 1
                q = ""
            lab[i] = {"main": r["main"], "sub": sub, "keywords": [str(k).lower() for k in (r.get("keywords") or [])][:6],
                      "evidence": (r.get("evidence") or "").strip(), "quote": q}
    missing = [i for i in src if i not in lab]
    return src, lab, bad, missing


def cmd_inputs():
    import ast
    import re
    gen = re.compile(r"^(Posters|Interactivity Demos|Reception|Student Mentoring|Late-Breaking|SIGCHI|Doctoral)", re.I)
    items = []
    for it in json.load(open(P("data", "processed", "program.json"))):
        ss = it.get("sessions") or []
        if isinstance(ss, str):
            ss = ast.literal_eval(ss)
        sess = sorted({s.get("session", "") for s in ss if s.get("session") and not gen.match(s.get("session", ""))})
        items.append({"id": int(it["id"]), "type": it["type"], "title": it["title"], "sessions": sess,
                      "abstract": (it.get("abstract") or "")[:2200]})
    os.makedirs(P("data", "processed", "library_in"), exist_ok=True)
    for b in range(math.ceil(len(items) / 60)):
        json.dump(items[b * 60:(b + 1) * 60], open(P("data", "processed", "library_in", f"b{b:02d}.json"), "w"),
                  ensure_ascii=False, indent=0)
    print(f"{len(items)} items in {math.ceil(len(items) / 60)} files")


def cmd_tribes():
    src, lab, bad, missing = labels()
    n = len(lab)
    print(f"{n} labelled of {len(src)}; missing {len(missing)}; problems {dict(bad)}")
    main = collections.Counter(v["main"] for v in lab.values())
    sub = collections.Counter(v["sub"] for v in lab.values() if v["sub"])
    names = {t["id"]: t["name"] for t in TRIBES["tribes"]}
    for t in TIDS:
        print(f"  {names[t]:34s} main {main[t]:4d} ({100 * main[t] / max(n, 1):4.1f}%)  sub {sub[t]:4d}")
    sizes = np.array([main[t] for t in TIDS], float)
    p = sizes / sizes.sum()
    print(f"  balance: largest/smallest {sizes.max() / max(sizes.min(), 1):.2f}, "
          f"entropy {-(p * np.log(p + 1e-12)).sum() / math.log(len(TIDS)):.3f} of 1, "
          f"with a sub tribe {sum(1 for v in lab.values() if v['sub'])}")
    if missing:
        print("  missing ids:", missing[:20])


def cmd_corners():
    from sklearn.cluster import KMeans
    src, lab, _, missing = labels()
    if missing:
        sys.exit(f"{len(missing)} items have no tribe yet")
    emb = np.load(P("models", "program_emb.npy")).astype(np.float64)
    ids = json.load(open(P("models", "program_ids.json")))
    row = {int(x): r for r, x in enumerate(ids)}
    emb /= np.linalg.norm(emb, axis=1, keepdims=True)
    corners = []
    for t in TIDS:
        mem = sorted(i for i, v in lab.items() if v["main"] == t)
        X = emb[[row[i] for i in mem]]
        k = max(2, round(len(mem) / PER_CORNER))
        km = KMeans(k, n_init=10, random_state=0).fit(X)
        lab_k, cen = km.labels_.copy(), km.cluster_centers_
        # a corner of fewer than 5 items joins the nearest other corner
        for _ in range(k):
            cnt = collections.Counter(lab_k)
            small = [c for c in range(k) if 0 < cnt[c] < 5]
            if not small:
                break
            c = small[0]
            others = [o for o in range(k) if o != c and cnt[o] >= 5]
            for j in np.where(lab_k == c)[0]:
                lab_k[j] = max(others, key=lambda o: X[j] @ cen[o])
        for c in sorted(set(lab_k)):
            m = [mem[j] for j in np.where(lab_k == c)[0]]
            corners.append({"tribe": t, "ids": m})
    os.makedirs(P("data", "processed", "corners_in"), exist_ok=True)
    for f in glob.glob(P("data", "processed", "corners_in", "*.json")):
        os.remove(f)
    for n, c in enumerate(corners):
        c["corner"] = f"{c['tribe']}.{n:03d}"
    # files of about 200 items for the namer
    batch, size, b = [], 0, 0
    for c in corners:
        batch.append({"corner": c["corner"], "tribe": c["tribe"], "items": [
            {"id": i, "title": src[i]["title"], "keywords": lab[i]["keywords"], "abstract": src[i]["abstract"][:1200]}
            for i in c["ids"]]})
        size += len(c["ids"])
        if size >= 200:
            json.dump(batch, open(P("data", "processed", "corners_in", f"c{b:02d}.json"), "w"), ensure_ascii=False, indent=0)
            batch, size, b = [], 0, b + 1
    if batch:
        json.dump(batch, open(P("data", "processed", "corners_in", f"c{b:02d}.json"), "w"), ensure_ascii=False, indent=0)
        b += 1
    json.dump([{k: c[k] for k in ("corner", "tribe", "ids")} for c in corners],
              open(P("data", "processed", "corners.json"), "w"), indent=0)
    sz = [len(c["ids"]) for c in corners]
    print(f"{len(corners)} corners in {b} files; items per corner median {int(np.median(sz))}, min {min(sz)}, max {max(sz)}")


SYMBOL = {"triangle": "▲", "down": "▼", "star": "★", "flower": "✿", "plus": "✚", "circle": "●",
          "square": "■", "pentagon": "⬟", "diamond": "◆", "moon": "☾", "hexagon": "⬢", "half": "◐"}
COLOR = {"ai": "#7B61FF", "safety": "#5B6B82", "society": "#E8559B", "critical": "#8DB600", "health": "#E5534B",
         "access": "#1F9E89", "learning": "#F2B701", "creativity": "#F28C28", "xr": "#3D7CF2", "senses": "#B07AA1",
         "devices": "#17BECF", "data": "#8C564B"}


def cmd_notes():
    src, lab, _, _ = labels()
    corners = {c["corner"]: c for c in json.load(open(P("data", "processed", "corners.json")))}
    notes, bad = {}, collections.Counter()
    for f in sorted(glob.glob(P("data", "processed", "corners_raw", "c*.json"))):
        for r in json.load(open(f)):
            cid = r.get("corner")
            if cid not in corners:
                bad["unknown corner"] += 1
                continue
            mem = set(corners[cid]["ids"])
            qs = []
            for q in r.get("questions") or []:
                ev = []
                for e in q.get("evidence") or []:
                    if e.get("id") not in mem:
                        bad["evidence outside corner (dropped)"] += 1
                        continue
                    if e.get("stance") not in STANCES:
                        bad["bad stance (dropped)"] += 1
                        continue
                    ev.append({"id": e["id"], "stance": e["stance"], "why": (e.get("why") or "").strip()})
                if len(ev) >= 2 and (q.get("q") or "").strip().endswith("?"):
                    qs.append({"q": q["q"].strip(), "evidence": ev})
                else:
                    bad["question with fewer than 2 talks (dropped)"] += 1
            notes[cid] = {"name": (r.get("name") or "").strip(), "desc": (r.get("desc") or "").strip(), "questions": qs[:3]}
    missing = [c for c in corners if c not in notes or not notes[c]["name"]]
    print(f"{len(notes)} corners named of {len(corners)}; missing {missing[:10]}; problems {dict(bad)}")
    tribes = []
    for t in TRIBES["tribes"]:
        tribes.append({"id": t["id"], "name": t["name"], "shape": t["shape"], "symbol": SYMBOL[t["shape"]],
                       "color": COLOR[t["id"]], "desc": t["desc"], "subcommittees": t["subcommittees"]})
    out = {"version": TRIBES["version"], "tribes": tribes,
           "items": {str(i): [v["main"], v["sub"], None, v["keywords"], v["evidence"], v["quote"]] for i, v in sorted(lab.items())},
           "corners": []}
    for cid, c in corners.items():
        n = notes.get(cid) or {"name": "", "desc": "", "questions": []}
        out["corners"].append({"id": cid, "tribe": c["tribe"], "name": n["name"], "desc": n["desc"], "ids": c["ids"],
                               "questions": n["questions"]})
        for i in c["ids"]:
            out["items"][str(i)][2] = cid
    with open(P("data", "processed", "library.json"), "w") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    nq = sum(len(c["questions"]) for c in out["corners"])
    print(f"library.json: {len(out['items'])} items, {len(out['corners'])} corners, {nq} questions, "
          f"{os.path.getsize(P('data', 'processed', 'library.json')) / 1e6:.2f} MB")


if __name__ == "__main__":
    {"inputs": cmd_inputs, "tribes": cmd_tribes, "corners": cmd_corners, "notes": cmd_notes}[sys.argv[1]]()
