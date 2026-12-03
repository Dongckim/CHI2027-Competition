#!/usr/bin/env node
// "Why go" for the library's own questions (the shelf notes 05b·13b show), made once before the conference with the same
// function as /api/why (사용자 「제안 질문(코너 질문 쪽지)은 같은 함수를 빌드 때 돌려 저장하는 스크립트도」). The talks are the
// ones each note cites, so the saved answers match what the screen lists. Only checked answers are kept.
//   CHI_PKG=<model folder> ANTHROPIC_API_KEY=… node app/scripts/why-corners.mjs --limit 5      a few questions
//   … --all                                                                                    every note (~494 notes, ~2,000 calls)
// Resumes: a note already saved with this prompt version and model is skipped. Output: data/curated/why/<edition>.json
// (build input, CC BY-NC-SA like the rest of data/; the abstract words are the programme's, the template words ours).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { loadPackage, Angles } from '../../recsys/src/web/load.mjs';
import { whyCandidate } from '../src/engine/why-input.js';
import { judgeAll, MODEL, PROMPT_VERSION, effortOf } from '../../functions/why.mjs';

const args = process.argv.slice(2);
const all = args.includes('--all'), limit = Number(args[args.indexOf('--limit') + 1]) || 0;
if (!all && !limit) { console.error('Say how many: --limit <notes> or --all (each note is a few Claude calls)'); process.exit(1); }
if (!process.env.ANTHROPIC_API_KEY) { console.error('ANTHROPIC_API_KEY is not set'); process.exit(1); }
if (!process.env.CHI_PKG) { console.error('CHI_PKG=<unzipped model folder> is not set'); process.exit(1); }

const edition = process.env.EDITION ?? 'chi2026';
const file = new URL(`../../data/curated/why/${edition}.json`, import.meta.url);
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { model: MODEL, version: PROMPT_VERSION, notes: {} };
const fresh = saved.model === MODEL && saved.version === PROMPT_VERSION;
const notes = fresh ? saved.notes : {}; // a new prompt or model: start over, the old answers were checked against another prompt

const eng = new Angles(await loadPackage(process.env.CHI_PKG));
const client = new Anthropic({ maxRetries: 3 }); // offline, so retries are fine here (the live path keeps none)
const todo = [];
for (const c of eng.corners.values()) for (const q of c.questions ?? []) if (!notes[q.q]) todo.push({ corner: c.id, q: q.q, ids: q.evidence.map(e => e.id) });
const batch = all ? todo : todo.slice(0, limit);
let calls = 0, ok = 0, tokens = { in: 0, out: 0 };
for (const note of batch) {
  const cands = note.ids.map(id => whyCandidate(eng, id)).filter(Boolean);
  const answers = {};
  await judgeAll(client, note.q, cands, (cand, r) => {
    if (r.usage) calls++; tokens.in += r.usage?.input_tokens ?? 0; tokens.out += r.usage?.output_tokens ?? 0;
    if (r.ok) { ok++; answers[`${edition}:${cand.id}`] = r.out; }
  }, { effort: effortOf(process.env), maxRetries: 3 });
  notes[note.q] = { corner: note.corner, answers };
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ model: MODEL, version: PROMPT_VERSION, made: new Date().toISOString().slice(0, 10), notes }, null, 1)}\n`);
}
console.log(`${batch.length} notes, ${calls} calls, ${ok} checked answers kept · tokens in ${tokens.in} out ${tokens.out} · ${todo.length - batch.length} notes left`);
