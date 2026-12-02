#!/usr/bin/env python3
"""Train the phone's tribe model: which tribe a typed question or word belongs to.

Features, all things the phone already has for what was typed:
  - its 128-dim vector from the on-device encoder (normalised)
  - the tribes of the first 20 talks the search finds (each talk's score share)
  - the typed words' naive Bayes share (tribe_words.json)
  - which tribe keyword rules fire, and a tribe named outright ("AI", "VR")
A multinomial logistic regression over them gives every tribe a probability; the phone shows
the first, and the second when it is close. The weights are 8 x 160 numbers.

Training data (scripts/gen_tribe_data.py): what attendees would type to find each CHI 2026
talk, questions and short terms, each labelled with its tribe (and a second one when it sits
between two; it counts SECOND_W). Items too close to the evaluation sets are left out: the
80 evaluation questions (data/eval) and the 100 hand-labelled words (TRIBE_WORDS below).
The model is chosen by talk-grouped cross-validation on the training data, then checked once
on the evaluation sets.

Optional weak data (CHI_TRIBE_WEAK=1): the synthetic search queries and the written questions
of each talk, labelled with the talk's own tribe.

Output: data/processed/tribe_model.json  {"tribes": [...], "W": [[...]], "b": [...], "features": {...}}

  CHI_WORKERS=16 python scripts/train_tribe.py      (sbatch scripts/train_tribe.slurm, CPU)
"""
import glob
import json
import os
import re
import sys
from collections import Counter

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "src", "package"))
os.environ.setdefault("CHI_ANGLES_DIR", os.path.join(ROOT, "data", "processed"))
import angles as A  # noqa: E402

PKG = os.path.join(ROOT, "dist", "chi2026-retriever")
PROC = os.path.join(ROOT, "data", "processed")
SECOND_W = 0.4
NEAR_EVAL = 0.92     # an item this close (cosine) to an evaluation question is left out
CACHE = os.path.join(PROC, "tribe_feats.npz")

# the 100 hand-labelled words (11/27): best fit first, then also acceptable
_AI, _XR, _AC, _HE, _LE, _SO, _DE, _DS = ("AI & agents", "XR & immersive", "Accessibility & aging", "Health & wellbeing",
                                          "Learning & families", "Society & communities", "Devices & interaction",
                                          "Design & creativity")
TRIBE_WORDS = {
    "VR": [_XR], "AR": [_XR], "AI": [_AI], "LLM": [_AI], "LLMs": [_AI], "chatbots": [_AI], "robots": [_DE, _AI],
    "haptics": [_DE], "accessibility": [_AC], "privacy": [_SO], "trust": [_AI, _SO], "loneliness": [_HE, _SO],
    "wellbeing": [_HE], "creativity": [_DS], "education": [_LE], "learning": [_LE], "games": [_DS], "gaming": [_DS],
    "health": [_HE], "sleep": [_HE], "stress": [_HE], "children": [_LE], "older adults": [_AC], "blind": [_AC],
    "deaf": [_AC], "autism": [_AC], "visualization": [_DS], "wearables": [_DE, _HE], "smartwatch": [_DE],
    "fitness": [_HE, _DE], "social media": [_SO], "TikTok": [_SO], "misinformation": [_SO], "sustainability": [_SO],
    "climate": [_SO], "fabrication": [_DE], "3D printing": [_DE, _DS], "typing": [_DE], "gestures": [_DE],
    "gaze": [_DE, _XR], "voice assistants": [_AI, _DE], "speech": [_DE, _AI, _AC], "music": [_DS], "art": [_DS],
    "design": [_DS], "writing": [_DS, _AI, _LE], "programming": [_LE, _AI], "security": [_SO], "passwords": [_SO],
    "autonomous vehicles": [_DE, _AI, _SO], "drones": [_DE], "smart home": [_DE, _SO], "mental health": [_HE],
    "therapy": [_HE], "meditation": [_HE], "mindfulness": [_HE], "empathy": [_HE, _SO], "collaboration": [_SO, _AI],
    "remote work": [_SO], "crowdsourcing": [_SO], "explainability": [_AI], "fairness": [_AI, _SO], "bias": [_AI, _SO],
    "ethics": [_SO], "gig work": [_SO], "dating": [_SO], "parenting": [_LE], "emotions": [_HE], "agents": [_AI],
    "conversational agents": [_AI],
    "eye tracking": [_DE, _XR], "virtual reality": [_XR], "explainable AI": [_AI], "persuasive technology": [_HE, _SO],
    "online harassment": [_SO], "sign language": [_AC], "data visualization": [_DS], "museums": [_DS, _XR, _SO],
    "elderly care": [_AC, _HE], "agriculture": [_SO], "wearable sensors": [_DE, _HE], "public displays": [_DE],
    "notifications": [_DE], "smart glasses": [_DE, _XR], "telepresence": [_XR, _SO], "brain-computer interface": [_DE],
    "sensemaking": [_DS, _AI], "citizen science": [_SO], "co-design": [_DS, _SO], "journaling": [_HE],
    "body image": [_HE], "self-tracking": [_HE], "serious games": [_DS, _LE, _HE], "e-textiles": [_DE],
    "privacy policies": [_SO], "generative AI": [_AI], "content moderation": [_SO], "pedestrians": [_DE, _SO, _AI],
    "chronic pain": [_HE], "sustainability in HCI": [_SO],
}

_ENG = None
_TYPES = None


def _init():
    global _ENG, _TYPES
    _ENG = A.Angles(PKG)
    _TYPES = _ENG._types(_ENG._formats({}))


def features(eng, text, types):
    """The feature row for one typed text (see the module note)."""
    nt = len(eng.tribes)
    v = np.asarray(eng.ex.embed(text), dtype=np.float64)
    v = v / max(float(np.sqrt((v * v).sum())), 1e-9)
    score = eng._rank(text)
    pool = [int(i) for i in np.argsort(-score, kind="stable") if int(i) in eng.alive_set
            and eng.items[int(i)]["type"] in types][:20]
    vote = np.zeros(nt)
    for i in pool:
        t = (eng.info.get(i) or {}).get("tribe")
        if t is not None:
            vote[t] += float(score[i])
    vote = vote / vote.sum() if vote.sum() > 0 else vote
    nbd = eng._tribe_nb(text)
    nb = np.asarray([nbd[j] for j in range(nt)] if nbd else [0.0] * nt)
    rx = np.zeros(nt)
    for n, r in A._TRIBE_RX:
        if r.search(text):
            rx[next(j for j, t in enumerate(eng.tribes) if t["name"] == n)] = 1.0
    named = np.zeros(nt)
    k = eng._named_tribe(text)
    if k is not None:
        named[k] = 1.0
    return np.concatenate([v, vote, nb, rx, named])


def _feat(text):
    return features(_ENG, text, _TYPES)


def norm(t):
    return " ".join(re.findall(r"\w+", t.lower()))


def load_items(weak=False):
    """[(text, tribe, second, group, source)] from the LLM data (and the weak data)."""
    rows = []
    # CHI_TRIBE_DIRS: which data, "tribe_raw" (Qwen3-14B, 12/1), "tribe_opus" (Claude Opus 5.5, 12/2) or both
    for d_ in os.environ.get("CHI_TRIBE_DIRS", "tribe_raw").split(","):
        for f in sorted(glob.glob(os.path.join(PROC, d_, "shard_*.json"))):
            with open(f, encoding="utf-8") as fh:
                for tid, r in json.load(fh).items():
                    for key in ("questions", "terms"):
                        for t, a, s in r.get(key, []):
                            rows.append((t, a, s, tid, key))
    if weak:
        with open(os.path.join(PROC, "angles.json"), encoding="utf-8") as fh:
            ang = json.load(fh)
        names = [t["name"] for t in ang["tribes"]]
        tribe_of = {xid: names[r["tribe"]] for xid, r in ang["items"].items()}
        with open(os.path.join(PROC, "synth_queries.json"), encoding="utf-8") as fh:
            for q in json.load(fh):
                if q.get("lang") == "en" and str(q["id"]) in tribe_of:
                    rows.append((q["query"], tribe_of[str(q["id"])], None, str(q["id"]), "weak_query"))
        ph = ang["phrases"]
        for xid, r in ang["items"].items():
            for row in r.get("cq", [])[::3]:
                rows.append((ph[row[1]], tribe_of[xid], None, xid, "weak_cq"))
    return rows


def eval_sets():
    with open(os.path.join(ROOT, "data", "eval", "angle_questions.json"), encoding="utf-8") as f:
        qs = json.load(f)["questions"]
    with open(os.path.join(ROOT, "data", "eval", "holdout", "questions.json"), encoding="utf-8") as f:
        qs += json.load(f)["questions"]
    return [(x["q"], x["tribe"]) for x in qs], TRIBE_WORDS


def main():
    import multiprocessing as mp
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import GroupKFold

    workers = int(os.environ.get("CHI_WORKERS", "1"))
    weak = os.environ.get("CHI_TRIBE_WEAK", "0") == "1"
    _init()
    eng = _ENG
    names = [t["name"] for t in eng.tribes]
    evq, evw = eval_sets()
    rows = load_items(weak)
    # leave out what is too close to the evaluation sets: the same words, or a near paraphrase
    ev_norm = {norm(t) for t, _ in evq} | {norm(w) for w in evw}
    ev_vec = np.stack([features(eng, t, _TYPES)[:128] for t, _ in evq])
    seen, kept, dropped = set(), [], Counter()
    for r in rows:
        n = norm(r[0])
        if not n or n in seen:
            dropped["duplicate"] += 1
            continue
        if n in ev_norm:
            dropped["same as evaluation"] += 1
            continue
        seen.add(n)
        kept.append(r)
    texts = [r[0] for r in kept]
    cache = {}
    if os.path.exists(CACHE):
        z = np.load(CACHE, allow_pickle=True)
        cache = dict(zip(z["texts"].tolist(), z["X"]))
    todo = [t for t in texts if t not in cache]
    print(f"{len(rows)} items, {len(kept)} kept {dict(dropped)}; features for {len(todo)} new", flush=True)
    if todo:
        with mp.Pool(workers, initializer=_init) as pool:
            for k, (t, x) in enumerate(zip(todo, pool.imap(_feat, todo, chunksize=64)), 1):
                cache[t] = x
                if k % 2000 == 0:
                    print(f"  {k}/{len(todo)}", flush=True)
        np.savez(CACHE, texts=np.array(list(cache), dtype=object), X=np.stack(list(cache.values())))
    X = np.stack([cache[t] for t in texts])
    near = (X[:, :128] @ ev_vec.T).max(1) >= NEAR_EVAL
    print(f"near an evaluation question (cosine >= {NEAR_EVAL}): {int(near.sum())} left out", flush=True)
    keep = ~near
    X, kept = X[keep], [r for r, k in zip(kept, keep) if k]
    # each item once for its tribe, and once more, lighter, for its second tribe
    Xs, ys, ws, gs = [], [], [], []
    for x, (t, a, s, g, src) in zip(X, kept):
        w = 0.5 if src.startswith("weak") else 1.0
        Xs.append(x); ys.append(names.index(a)); ws.append(w); gs.append(g)
        if s:
            Xs.append(x); ys.append(names.index(s)); ws.append(w * SECOND_W); gs.append(g)
    Xs, ys, ws, gs = np.stack(Xs), np.array(ys), np.array(ws), np.array(gs)
    print("labels:", Counter(names[y] for y in ys).most_common(), flush=True)

    EX = np.stack([features(eng, t, _TYPES) for t, _ in evq])
    EW = np.stack([features(eng, w, _TYPES) for w in evw])

    def score_eval(clf):
        pq = clf.predict(EX)
        pw = clf.predict(EW)
        q_ok = sum(names[p] == g for p, (_, g) in zip(pq, evq))
        w_best = sum(names[p] == g[0] for p, g in zip(pw, evw.values()))
        w_ok = sum(names[p] in g for p, g in zip(pw, evw.values()))
        return q_ok, w_best, w_ok

    # the regularisation by talk-grouped cross-validation on the training data only
    best = None
    for C in (0.3, 1.0, 3.0, 10.0):
        accs = []
        for tr, te in GroupKFold(n_splits=4).split(Xs, ys, gs):
            clf = LogisticRegression(C=C, max_iter=3000)
            clf.fit(Xs[tr], ys[tr], sample_weight=ws[tr])
            first = ws[te] >= 0.5  # score each item on its first tribe
            accs.append(float((clf.predict(Xs[te][first]) == ys[te][first]).mean()))
        cv = sum(accs) / len(accs)
        print(f"C {C}: cross-validated accuracy {cv:.3f}", flush=True)
        if best is None or cv > best[0]:
            best = (cv, C)
    clf = LogisticRegression(C=best[1], max_iter=3000)
    clf.fit(Xs, ys, sample_weight=ws)
    q_ok, w_best, w_ok = score_eval(clf)
    print(f"chosen C {best[1]} (cv {best[0]:.3f}) | evaluation: questions {q_ok}/{len(evq)}, "
          f"words best {w_best}/{len(evw)}, acceptable {w_ok}/{len(evw)}", flush=True)
    out = {"tribes": names, "data": os.environ.get("CHI_TRIBE_DIRS", "tribe_raw"), "W": np.round(clf.coef_, 5).tolist(), "b": np.round(clf.intercept_, 5).tolist(),
           "features": {"vec": 128, "vote": len(names), "nb": len(names), "rules": len(names), "named": len(names)},
           "trained_on": {"items": len(kept), "weak": weak, "C": best[1], "cv_accuracy": round(best[0], 3)},
           "evaluation": {"questions": [q_ok, len(evq)], "words_best": [w_best, len(evw)], "words_acceptable": [w_ok, len(evw)]}}
    name = os.environ.get("CHI_TRIBE_OUT", "tribe_model.json")
    with open(os.path.join(PROC, name), "w", encoding="utf-8") as f:
        json.dump(out, f)
    print(f"wrote data/processed/{name}")


if __name__ == "__main__":
    main()
