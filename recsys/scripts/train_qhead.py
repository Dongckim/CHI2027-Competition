#!/usr/bin/env python3
"""A question head (12/2): a 128 x 128 map on the phone's question vectors, so that two
questions that mean the same thing come closer ("Do AI writing assistants reduce people's sense
of ownership?" and "does using highlighting in ai-assisted writing reduce a writer's sense of
ownership?" were at cosine 0.71, under the 0.75 the Support-from-questions rule needs). Search and
every other vector stay as they are: the head is used only where a typed question meets the
questions a result answers (angles.py _judge_questions).

Pairs: for every talk, each question an attendee would type (tribe_opus / tribe_raw, written by
Opus and Qwen) with the question the talk's results answer (angles.json "cq") nearest to it.
Contrastive training (in-batch negatives) from the identity; items near an evaluation question
are left out. Output: data/processed/qhead.json {"W": 128 x 128}

  python scripts/train_qhead.py
"""
import glob
import json
import os
import random
import sys

import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "src", "package"))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
os.environ.setdefault("CHI_ANGLES_DIR", os.path.join(ROOT, "data", "processed"))
import angles as A  # noqa: E402

PKG = os.path.join(ROOT, "dist", "chi2026-retriever")
PROC = os.path.join(ROOT, "data", "processed")


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def main():
    import torch
    eng = A.Angles(PKG)
    import eval_angles as E
    evq = [g["q"] for g in E.load_gold() + E.load_gold(True)]
    ev = unit(np.stack([eng.ex.embed(t) for t in dict.fromkeys(evq)]).astype(np.float64))
    # attendee questions by talk
    asked = {}
    for d in ("tribe_opus", "tribe_raw"):
        for f in glob.glob(os.path.join(PROC, d, "shard_*.json")):
            for tid, r in json.load(open(f, encoding="utf-8")).items():
                asked.setdefault(int(tid), []).extend(t for t, _, _ in r.get("questions", []))
    pairs = []
    for i, info in eng.info.items():
        tid = eng.items[i]["id"]
        cq = [row[1] for row in info.get("cq", [])]
        qs = list(dict.fromkeys(asked.get(tid, [])))
        if not cq or not qs:
            continue
        C = eng.pvec[cq]
        Q = unit(np.stack([eng.ex.embed(t) for t in qs]).astype(np.float64))
        S = Q @ C.T
        for a, row in enumerate(S):
            if (Q[a] @ ev.T).max() >= 0.92:
                continue
            b = int(row.argmax())
            if row[b] >= 0.35:
                pairs.append((Q[a], C[b], tid))
    random.seed(0)
    random.shuffle(pairs)
    talks = sorted({p[2] for p in pairs})
    held = set(random.sample(talks, len(talks) // 10))
    tr = [p for p in pairs if p[2] not in held]
    va = [p for p in pairs if p[2] in held]
    print(f"{len(pairs)} pairs, train {len(tr)}, held-out talks {len(held)} ({len(va)} pairs)", flush=True)
    Xq = torch.tensor(np.stack([p[0] for p in tr]), dtype=torch.float32)
    Xc = torch.tensor(np.stack([p[1] for p in tr]), dtype=torch.float32)
    Vq = torch.tensor(np.stack([p[0] for p in va]), dtype=torch.float32)
    Vc = torch.tensor(np.stack([p[1] for p in va]), dtype=torch.float32)
    W = torch.nn.Parameter(torch.eye(128))
    opt = torch.optim.Adam([W], lr=1e-3, weight_decay=0.0)
    tau = 0.05

    def enc(x):
        return torch.nn.functional.normalize(x @ W, dim=-1)

    def recall1(q, c):
        with torch.no_grad():
            s = enc(q) @ enc(c).T
            return float((s.argmax(1) == torch.arange(len(q))).float().mean())
    print("held-out recall@1 before:", round(recall1(Vq[:2000], Vc[:2000]), 3), flush=True)
    best = (recall1(Vq[:2000], Vc[:2000]), W.detach().clone())
    for ep in range(8):
        perm = torch.randperm(len(Xq))
        for b in range(0, len(Xq), 512):
            idx = perm[b:b + 512]
            s = enc(Xq[idx]) @ enc(Xc[idx]).T / tau
            loss = torch.nn.functional.cross_entropy(s, torch.arange(len(idx)))
            # stay near the identity, so unrelated questions do not drift together
            loss = loss + 0.1 * ((W - torch.eye(128)) ** 2).sum()
            opt.zero_grad()
            loss.backward()
            opt.step()
        r = recall1(Vq[:2000], Vc[:2000])
        print(f"epoch {ep + 1}: held-out recall@1 {r:.3f}", flush=True)
        if r > best[0]:
            best = (r, W.detach().clone())
    json.dump({"W": np.round(best[1].numpy().astype(np.float64), 6).tolist(), "heldout_recall1": round(best[0], 3)},
              open(os.path.join(PROC, "qhead.json"), "w"))
    print("wrote data/processed/qhead.json")


if __name__ == "__main__":
    main()
