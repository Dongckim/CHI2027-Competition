#!/usr/bin/env node
// Five questions through /api/why's own function with the real model (사용자 「샘플로 질문 5개 돌려서 화면 문구 … 예시만」):
// prints what the screen would show (list line, the quote with the highlight, Ask them) and the time per talk, and saves
// each checked answer with its talk as a fixture (tests/fixtures/why/), so npm test re-checks real answers without a key.
//   CHI_PKG=<model folder> ANTHROPIC_API_KEY=… node tests/why/sample.mjs [--effort low|medium|high]
// Costs one Claude call per talk with a result card (at most 7 per question here).
import { writeFileSync, mkdirSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { loadPackage, Angles } from '../../recsys/src/web/load.mjs';
import { whyCandidate } from '../../app/src/engine/why-input.js';
import { judgeTalk, MODEL, PROMPT_VERSION } from '../../functions/why.mjs';

if (!process.env.ANTHROPIC_API_KEY || !process.env.CHI_PKG) { console.error('Needs CHI_PKG and ANTHROPIC_API_KEY'); process.exit(1); }
const a = process.argv.indexOf('--effort'), effort = a > 0 ? process.argv[a + 1] : 'medium';
const QUESTIONS = ['Do AI explanations increase user trust?', 'Do LLM tutors improve student learning?', 'Can conversational agents reduce loneliness?',
  'Do avatars increase presence in VR?', 'How do blind people navigate indoor spaces with smartphones?'];
const eng = new Angles(await loadPackage(process.env.CHI_PKG));
const client = new Anthropic();
const dir = new URL('../fixtures/why/', import.meta.url);
mkdirSync(dir, { recursive: true });
const times = [], firsts = [], reasons = {}, tokens = { in: 0, out: 0, cache: 0 };
for (const q of QUESTIONS) {
  const res = await eng.handle({ screen: 'arc', question: q, days: 'week', now: '2026-04-14T10:00:00+02:00' });
  const cands = res.nodes.map(n => whyCandidate(eng, n.id)).filter(Boolean);
  console.log(`\n### ${q}`);
  const keep = [];
  await Promise.all(cands.map(async cand => {
    const t0 = Date.now(); let first = 0;
    const r = await judgeTalk(client, q, cand, { effort, onDelta: () => { first ||= Date.now() - t0; } });
    if (r.usage) { times.push(Date.now() - t0); if (first) firsts.push(first); tokens.in += r.usage.input_tokens ?? 0; tokens.out += r.usage.output_tokens ?? 0; tokens.cache += r.usage.cache_read_input_tokens ?? 0; }
    if (!r.ok) { reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; console.log(`  ✗ ${cand.title.slice(0, 70)} — ${r.reason}`); return; }
    const o = r.out, s = cand.cards.find(c => c.n === o.card).sentence;
    console.log(`  ✓ ${cand.title.slice(0, 70)}  [${o.verdict}] first words ${first} ms, done ${Date.now() - t0} ms\n    why:   ${o.explanation}\n    quote: “${s.replace(o.highlight, `__${o.highlight}__`)}”\n    ask:   ${o.ask_them}`);
    keep.push({ question: q, cand, out: o });
  }));
  writeFileSync(new URL(`${q.replace(/\W+/g, '-').toLowerCase().slice(0, 40)}.json`, dir), `${JSON.stringify({ model: MODEL, version: PROMPT_VERSION, effort, answers: keep }, null, 1)}\n`);
}
const pct = (l, p) => [...l].sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(p * l.length))];
console.log(`\n${MODEL} ${PROMPT_VERSION} effort ${effort} · calls ${times.length} · first words p50 ${pct(firsts, 0.5)} ms p95 ${pct(firsts, 0.95)} ms (under 3 s ${firsts.filter(t => t < 3000).length}/${firsts.length}) · whole answer p50 ${pct(times, 0.5)} ms p95 ${pct(times, 0.95)} ms`);
console.log(`tokens in ${tokens.in} (cache read ${tokens.cache}) out ${tokens.out} · dropped ${JSON.stringify(reasons)}`);
