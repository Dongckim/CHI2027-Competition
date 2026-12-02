#!/usr/bin/env python3
"""What kind of thing each card phrase is, picked from words attendees use (LLM, offline).

A question names a kind ("conversational agents", "mental health apps"); a result names the
one thing it tested ("an LLM-powered avatar", "an AR chatbot"). The earlier broader names
(gen_concepts.py, gen_results.py) were written freely and often went sideways ("digital
companion", "digital stress intervention"), so a question in the usual words missed the
result (11/30: 66 of 92 gold Supports and Challenges landed in Angles or Wildcards, most with
no word in common).

Here the names come from a fixed list: the short terms the offline passes already wrote in
question words (the questions each result answers, the cards restated as claims, the general
and broader names, what each talk is about), kept when at least KIND_TALKS talks use them,
singular and plural as one. A phrase already on the list is skipped. For every other card
phrase the fine-tuned teacher (bge-m3-chi) proposes the closest terms, and the LLM is asked,
which of them the phrase is an example of in this work (the title and the sentence it comes
from), with "none of these" among the choices. The answer is kept as the probability of each
letter (one forward pass, no generation), so build_angles.py can set the bar (KIND_P) on the
dev questions. Asked to pick freely, the LLM picked two terms for every phrase; asked yes or
no pair by pair, it said yes to nearly all; set against each other and "none", it can decline.

The prompt's examples are made up and share no subject with the evaluation questions.

Output: data/processed/kinds_raw/shard_<k>.json  {"<item id>": {"<phrase>": [[term, p], ..., ["(none)", p]]}}

  sbatch scripts/gen_kinds.slurm            (4 shards; a rerun skips items done)
  CHI_LIMIT=12 sbatch --array=0 scripts/gen_kinds.slurm   (a look first, papers only)
"""
import argparse
import json
import os
import re
import sys
import time
from collections import defaultdict

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
import config  # noqa: E402

GEN_MODEL = os.environ.get("CHI_GEN_MODEL", "Qwen/Qwen3-14B")
BATCH = int(os.environ.get("CHI_GEN_BATCH", "32"))
PROC = os.path.join(config.ROOT, "data", "processed")
# CHI_KIND_MODE=broad: only broad terms (BROAD_TALKS talks or more: "motivation", "wellbeing",
# "performance"), asked for every phrase, also those already in attendees' words
# ("self-efficacy" -> "motivation"); written to kinds_broad_raw/
BROAD = os.environ.get("CHI_KIND_MODE", "") == "broad"
OUT_DIR = os.path.join(PROC, "kinds_broad_raw" if BROAD else "kinds_raw")
KIND_TALKS = 2       # a term enters the list when at least this many talks use it
BROAD_TALKS = 15
CAND_K = 6           # candidates per phrase by the phrase alone ...
CAND_CTX = 3         # ... and by the phrase in its talk's title
MAX_PHRASES = 20

PROMPT = """Paper at CHI 2026: "{title}"
Sentence: "{sentence}"

Phrase: "{phrase}"
Which term below is the phrase an example of in this work, so that a research question asked with that term is answered by a finding about the phrase? A term that is only related, a part, an aspect, a cause or an effect does not count, nor the phrase with words added.
For instance, "MuseBot, a docent robot in the gallery" is an example of "social robots", but not of "visitor engagement" or "museum robot design".

{options}
(z) none of these

Answer with one letter."""
LETTERS = "abcdefghijklmnopqrstuvwxy"


def norm(t):
    return " ".join(t.lower().split()).strip(" .,;:")


def _key(t):
    w = t.split()
    last = w[-1]
    if len(last) > 3 and last.endswith("s") and not last.endswith("ss"):
        last = last[:-1]
    return " ".join(w[:-1] + [last])


def vocabulary(ang):
    """The short terms the offline passes wrote in question words, with how many talks use
    them; singular and plural are one term (its more common spelling)."""
    ph = ang["phrases"]
    talks = defaultdict(set)
    for xid, rec in ang["items"].items():
        for row in rec.get("cq", []):
            for p in row[2:4]:
                talks[ph[p]].add(xid)
        for row in rec.get("claims", []):
            for p in row[1:3]:
                talks[ph[p]].add(xid)
        for _, ts in rec.get("gen", []):
            for t in ts:
                talks[ph[t]].add(xid)
        for _, l1, l2 in rec.get("up", []):
            for t in l1 + l2:
                talks[ph[t]].add(xid)
        for lst in rec.get("about", []):
            for t in lst:
                talks[ph[t]].add(xid)
    by = defaultdict(lambda: defaultdict(set))
    for t, s in talks.items():
        n = norm(t)
        if 1 <= len(n.split()) <= 4 and re.fullmatch(r"[a-z0-9][a-z0-9 \-'&/]*", n):
            by[_key(n)][n] |= s
    out = {}
    for forms in by.values():
        s = set().union(*forms.values())
        if len(s) >= (BROAD_TALKS if BROAD else KIND_TALKS):
            out[max(forms, key=lambda f: (len(forms[f]), f))] = len(s)
    return dict(sorted(out.items()))


def todo_items(ang, vocab):
    with open(os.path.join(PROC, "program.json"), encoding="utf-8") as f:
        prog = {str(it["id"]): it for it in json.load(f)}
    ph = ang["phrases"]
    vkeys = {_key(t) for t in vocab}  # broad mode: the phrase itself a broad term
    out = []
    for xid, rec in ang["items"].items():
        it = prog[xid]
        ab = it["abstract"]
        sent = {}
        for c in rec["cards"]:
            for k in (c[0], c[1]):
                sent.setdefault(ph[k], ab[c[5]:c[6]].strip())
        for m in rec.get("measures", []):
            sent.setdefault(ph[m[0]], ab[m[1]:m[2]].strip())
        # a phrase already in attendees' words needs no broader name
        seen = [p for p in sent if _key(norm(p)) not in vkeys][:MAX_PHRASES]
        if seen:
            out.append({"id": xid, "type": it["type"], "title": it["title"],
                        "phrases": seen, "sentences": [sent[p][:400] for p in seen]})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shard", type=int, default=0)
    ap.add_argument("--of", type=int, default=1)
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    import numpy as np
    import torch
    from sentence_transformers import SentenceTransformer
    from transformers import AutoModelForCausalLM, AutoTokenizer

    os.environ.setdefault("HF_HOME", config.HF_CACHE)
    with open(os.path.join(PROC, "angles.json"), encoding="utf-8") as f:
        ang = json.load(f)
    vocab = list(vocabulary(ang))
    todo = todo_items(ang, vocab)[args.shard::args.of]
    if args.limit:
        todo = [it for it in todo if it["type"] == "Paper"][:args.limit]
    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, "sample.json" if args.limit else f"shard_{args.shard}.json")
    done = {}
    if os.path.exists(out_path) and not args.limit:
        with open(out_path, encoding="utf-8") as f:
            done = json.load(f)
    todo = [it for it in todo if it["id"] not in done]
    print(f"vocabulary {len(vocab)} terms | shard {args.shard}/{args.of} N={len(todo)}", flush=True)

    # candidates by the teacher: the phrase alone, and the phrase in its talk
    emb = SentenceTransformer(os.path.join(config.MODELS_DIR, "bge-m3-chi"), device="cuda")
    emb.max_seq_length = 96
    V = emb.encode(vocab, batch_size=512, convert_to_numpy=True, normalize_embeddings=True)
    V = torch.tensor(V, device="cuda")
    for it in todo:
        P = emb.encode(it["phrases"], batch_size=64, convert_to_numpy=True, normalize_embeddings=True)
        C = emb.encode([f"{p} ({it['title']})" for p in it["phrases"]], batch_size=64, convert_to_numpy=True,
                       normalize_embeddings=True)
        s1 = torch.tensor(P, device="cuda") @ V.T
        s2 = torch.tensor(C, device="cuda") @ V.T
        cands = []
        for k, p in enumerate(it["phrases"]):
            idx = list(dict.fromkeys(s1[k].topk(CAND_K + 1).indices.tolist() + s2[k].topk(CAND_CTX + 1).indices.tolist()))
            cs = [vocab[j] for j in idx if norm(vocab[j]) != norm(p)][:CAND_K + CAND_CTX]
            cands.append((p, cs))
        it["cands"] = cands
    del emb, V
    torch.cuda.empty_cache()

    tok = AutoTokenizer.from_pretrained(GEN_MODEL, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(GEN_MODEL, dtype=torch.bfloat16, device_map="cuda")
    model.eval()
    letter_ids = [tok.encode(c, add_special_tokens=False)[0] for c in LETTERS + "z"]
    print(f"Loaded {GEN_MODEL}", flush=True)

    def chat(it, k):
        cs = it["cands"][k][1]
        opts = "\n".join(f"({LETTERS[j]}) {c}" for j, c in enumerate(cs))
        p = PROMPT.format(title=it["title"], sentence=it["sentences"][k], phrase=it["phrases"][k], options=opts)
        return tok.apply_chat_template([{"role": "user", "content": p}], tokenize=False,
                                       add_generation_prompt=True, enable_thinking=False)

    @torch.no_grad()
    def letters(texts):
        enc = tok(texts, return_tensors="pt", padding=True).to("cuda")
        logits = model(**enc).logits[:, -1, :].float()
        return torch.softmax(logits[:, letter_ids], -1).tolist()

    jobs = [(it, k) for it in todo for k in range(len(it["phrases"]))]
    jobs.sort(key=lambda x: len(x[0]["sentences"][x[1]]))
    print(f"{len(jobs)} phrases", flush=True)
    got = {}
    t0 = time.time()
    for b in range(0, len(jobs), BATCH):
        chunk = jobs[b:b + BATCH]
        for (it, k), pr in zip(chunk, letters([chat(it, k) for it, k in chunk])):
            cs = it["cands"][k][1]
            row = [[c, round(pr[j], 4)] for j, c in enumerate(cs)] + [["(none)", round(pr[-1], 4)]]
            got.setdefault(it["id"], {})[it["phrases"][k]] = sorted(row, key=lambda x: -x[1])
        if (b // BATCH) % 100 == 0 or b + BATCH >= len(jobs):
            n = b + len(chunk)
            print(f"{n}/{len(jobs)} phrases | {(time.time() - t0) / n * 1000:.1f} ms/phrase", flush=True)
    for it in todo:
        rec = got.get(it["id"], {})
        done[it["id"]] = rec
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(done, f, ensure_ascii=False)
    print("done", out_path)


if __name__ == "__main__":
    main()
