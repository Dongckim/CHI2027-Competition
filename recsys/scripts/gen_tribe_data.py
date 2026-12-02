#!/usr/bin/env python3
"""Training data for the tribe of what a person types (LLM, offline, from the CHI talks).

The phone names the tribe of a typed question or word ("YOU'RE IN XR & immersive"). Until
12/1 that came from the talks the search finds, the typed words' naive Bayes and keyword
rules, checked on 80 questions and 100 words only. This writes a large labelled set from the
CHI 2026 programme itself: for every talk, Qwen3-14B writes what attendees would type to find
it (questions of different breadth, and short search terms of one to three words) and, for each
of them on its own, the tribe it belongs to and a second one when it sits between two. The
talk's own tribe is not shown, so a question about loneliness with chatbots can be labelled
Health with AI second even when the talk sits in AI.

Output: data/processed/tribe_raw/shard_<k>.json
  {"<talk id>": {"questions": [[text, tribe, second or null], ...], "terms": [[text, tribe, second], ...]}}

  sbatch scripts/gen_tribe_data.slurm         (4 shards; a rerun skips talks done)
  CHI_LIMIT=8 sbatch --array=0 scripts/gen_tribe_data.slurm   (a look first)
"""
import argparse
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
import config  # noqa: E402
from gen_findings import TRIBES  # noqa: E402

GEN_MODEL = os.environ.get("CHI_GEN_MODEL", "Qwen/Qwen3-14B")
BATCH = int(os.environ.get("CHI_GEN_BATCH", "24"))
PROC = os.path.join(config.ROOT, "data", "processed")
OUT_DIR = os.path.join(PROC, "tribe_raw")
NAMES = list(TRIBES)

SYSTEM = "You write what conference attendees type into a CHI app, and sort it into research areas."

PROMPT = """{kind} at CHI 2026: "{title}"
Abstract: {abstract}

1. Write 4 research questions an attendee might type to find talks like this one, in their own plain words, not the paper's terms: one broad (the general topic), two medium, one specific. Vary the wording; not all "Does X improve Y?".
2. Write 4 short search terms (1 to 3 words) someone might type instead, such as a topic, a technology, a group of people or an outcome. At least one is a single word.
3. For each question and term on its own (not the paper), pick the research area it belongs to, and a second area only when it clearly sits between two.

Research areas:
{areas}

Return only JSON: {{"questions": [{{"text": "...", "area": "<area>", "second": "<area or null>"}}, ...], "terms": [{{"text": "...", "area": "<area>", "second": "<area or null>"}}, ...]}}"""


def clean_area(a):
    if not isinstance(a, str):
        return None
    a = a.strip().lower()
    for n in NAMES:
        if a == n.lower() or a.split(" (")[0] == n.lower():
            return n
    for n in NAMES:
        if a.startswith(n.lower().split(" ")[0]):
            return n
    return None


def parse(text):
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        return None
    try:
        obj = json.loads(m.group(0))
    except json.JSONDecodeError:
        return None
    out = {}
    for key, lo, hi in (("questions", 3, 30), ("terms", 1, 5)):
        rows = []
        for r in obj.get(key) or []:
            if not isinstance(r, dict) or not isinstance(r.get("text"), str):
                continue
            t = " ".join(r["text"].split()).strip(" .")
            n = len(t.split())
            a, s = clean_area(r.get("area")), clean_area(r.get("second"))
            if a and lo <= n <= hi:
                rows.append([t, a, s if s != a else None])
        out[key] = rows
    return out if out.get("questions") or out.get("terms") else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shard", type=int, default=0)
    ap.add_argument("--of", type=int, default=1)
    ap.add_argument("--limit", type=int, default=0)
    args = ap.parse_args()

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    os.environ.setdefault("HF_HOME", config.HF_CACHE)
    with open(os.path.join(PROC, "program.json"), encoding="utf-8") as f:
        prog = [it for it in json.load(f) if len(it.get("abstract") or "") > 200]
    todo = prog[args.shard::args.of]
    if args.limit:
        todo = [it for it in todo if it["type"] == "Paper"][:args.limit]
    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, "sample.json" if args.limit else f"shard_{args.shard}.json")
    done = {}
    if os.path.exists(out_path) and not args.limit:
        with open(out_path, encoding="utf-8") as f:
            done = json.load(f)
    todo = [it for it in todo if str(it["id"]) not in done]
    todo.sort(key=lambda it: -len(it["abstract"]))
    tok = AutoTokenizer.from_pretrained(GEN_MODEL, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(GEN_MODEL, dtype=torch.bfloat16, device_map="cuda")
    model.eval()
    areas = "\n".join(f"- {n}: {d}" for n, d in TRIBES.items())
    print(f"Loaded {GEN_MODEL} | shard {args.shard}/{args.of} N={len(todo)}", flush=True)

    def chat(it):
        p = PROMPT.format(kind=it["type"], title=it["title"], abstract=it["abstract"][:1500], areas=areas)
        return tok.apply_chat_template([{"role": "system", "content": SYSTEM}, {"role": "user", "content": p}],
                                       tokenize=False, add_generation_prompt=True, enable_thinking=False)

    @torch.no_grad()
    def generate(texts, max_new=700):
        enc = tok(texts, return_tensors="pt", padding=True).to("cuda")
        gen = model.generate(**enc, max_new_tokens=max_new, do_sample=False, temperature=None, top_p=None,
                             top_k=None, pad_token_id=tok.pad_token_id)
        return tok.batch_decode(gen[:, enc["input_ids"].shape[1]:], skip_special_tokens=True)

    t0, bad = time.time(), 0
    for b in range(0, len(todo), BATCH):
        recs = todo[b:b + BATCH]
        outs = generate([chat(r) for r in recs])
        for r, o in zip(recs, outs):
            got = parse(o) or parse(generate([chat(r)], max_new=1000)[0])
            if got is None:
                bad += 1
                continue
            done[str(r["id"])] = got
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(done, f, ensure_ascii=False)
        print(f"{min(b + BATCH, len(todo))}/{len(todo)}  {(time.time() - t0) / 60:.1f} min  failed {bad}", flush=True)
        if args.limit:
            for r in recs:
                print(json.dumps({"title": r["title"], **done.get(str(r["id"]), {})}, ensure_ascii=False))


if __name__ == "__main__":
    main()
