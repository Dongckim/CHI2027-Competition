#!/usr/bin/env python3
"""The tribe of what is typed: the phone's trained model against an LLM asked directly.

Qwen3-14B (the model that wrote the training data, scripts/gen_tribe_data.py) is given the
eight tribe definitions and asked, for each of the 80 evaluation questions and 100
hand-labelled words, for the area and a second one when it sits between two. Its answers are
scored like the phone's (scripts/train_tribe.py): first choice right, acceptable, and the right
one among the first two. Its time per item on the GPU is reported beside.

Output: docs/tribe_llm_compare.json

  sbatch scripts/compare_tribe_llm.slurm     (GPU)
"""
import json
import os
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, os.path.join(ROOT, "src"))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import config  # noqa: E402
from gen_findings import TRIBES  # noqa: E402
from gen_tribe_data import clean_area  # noqa: E402

GEN_MODEL = os.environ.get("CHI_GEN_MODEL", "Qwen/Qwen3-14B")

PROMPT = """Sort what a CHI conference attendee typed into one research area, and a second one only when it clearly sits between two.

Research areas:
{areas}

Typed: "{text}"

Return only JSON: {{"area": "<area>", "second": "<area or null>"}}"""


def main():
    import re
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    import train_tribe as T

    os.environ.setdefault("HF_HOME", config.HF_CACHE)
    evq, evw = T.eval_sets()
    items = [(t, [g], "question") for t, g in evq] + [(w, g, "word") for w, g in evw.items()]
    tok = AutoTokenizer.from_pretrained(GEN_MODEL, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(GEN_MODEL, dtype=torch.bfloat16, device_map="cuda")
    model.eval()
    areas = "\n".join(f"- {n}: {d}" for n, d in TRIBES.items())

    def chat(t):
        return tok.apply_chat_template([{"role": "user", "content": PROMPT.format(areas=areas, text=t)}],
                                       tokenize=False, add_generation_prompt=True, enable_thinking=False)

    out = []
    t0 = time.time()
    with torch.no_grad():
        for b in range(0, len(items), 30):
            chunk = items[b:b + 30]
            enc = tok([chat(t) for t, _, _ in chunk], return_tensors="pt", padding=True).to("cuda")
            gen = model.generate(**enc, max_new_tokens=60, do_sample=False, temperature=None, top_p=None,
                                 top_k=None, pad_token_id=tok.pad_token_id)
            for (t, gold, kind), o in zip(chunk, tok.batch_decode(gen[:, enc["input_ids"].shape[1]:],
                                                                   skip_special_tokens=True)):
                m = re.search(r"\{.*\}", o, re.S)
                a = s = None
                if m:
                    try:
                        obj = json.loads(m.group(0))
                        a, s = clean_area(obj.get("area")), clean_area(obj.get("second"))
                    except json.JSONDecodeError:
                        pass
                out.append({"text": t, "kind": kind, "gold": gold, "llm": a, "second": s})
    per_item = (time.time() - t0) / len(items)

    def score(kind):
        rows = [r for r in out if r["kind"] == kind]
        first = sum(r["llm"] == r["gold"][0] for r in rows)
        ok = sum(r["llm"] in r["gold"] for r in rows)
        two = sum(r["gold"][0] in (r["llm"], r["second"]) for r in rows)
        return {"n": len(rows), "first": first, "acceptable": ok, "in_first_two": two,
                "unparsed": sum(r["llm"] is None for r in rows)}
    rep = {"model": GEN_MODEL, "questions": score("question"), "words": score("word"),
           "seconds_per_item_gpu_batched": round(per_item, 3), "items": out}
    with open(os.path.join(ROOT, "docs", "tribe_llm_compare.json"), "w", encoding="utf-8") as f:
        json.dump(rep, f, ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in rep.items() if k != "items"}, indent=1))


if __name__ == "__main__":
    main()
