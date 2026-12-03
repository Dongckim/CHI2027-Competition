import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkWhy, whyLine, highlightAt, sessionReason } from '../../app/src/arc/why.js';
import { handle, userText, MODEL } from '../../functions/why.mjs';
import { memoryStore } from '../../functions/qa.mjs';

const abstract = 'We ran a study with 240 clinicians. Results show that explanations increased trust in the AI by 12%, but only for experts. We also discuss design implications.';
const cand = {
  id: 1, title: 'Explaining AI to clinicians', abstract, session: 'Trust in AI', when: 'Tue 14 10:00', room: '111',
  cards: [
    { n: 1, status: 'prior', factor: 'ai', outcome: 'trust', direction: 'related', population: '', sentence: 'We also discuss design implications.' },
    { n: 2, status: 'result', factor: 'explanations', outcome: 'trust', direction: 'increases', population: 'clinicians', sentence: 'Results show that explanations increased trust in the AI by 12%, but only for experts.' },
  ],
};
const good = { verdict: 'depends', card: 2, highlight: 'only for experts', why_type: 'shows_the_limit', why_slots: ['only for experts'], ask_them: 'Would the 12% hold for nurses as well?' };

test('why: a checked answer gives the list line and a highlight in our abstract', () => {
  assert.deepEqual(checkWhy(good, cand, abstract), { ok: true, why: null });
  assert.equal(whyLine(good), 'Shows where it stops: only for experts.');
  const h = highlightAt(abstract, good, cand);
  assert.equal(abstract.slice(h.start, h.end), 'only for experts');
});

test('why: each check drops an answer that is not word for word or not one short question', () => {
  const bad = change => checkWhy({ ...good, ...change }, cand, abstract).ok;
  assert.equal(bad({ card: 1 }), false, 'a background card');
  assert.equal(bad({ card: 9 }), false, 'no such card');
  assert.equal(bad({ highlight: 'only for novices' }), false, 'highlight not in the sentence');
  assert.equal(bad({ why_slots: ['only for senior experts'] }), false, 'slot not in the abstract');
  assert.equal(bad({ why_slots: [] }), false, 'missing slot');
  assert.equal(bad({ why_type: 'opposite_result' }), false, 'a line that contradicts the verdict');
  assert.equal(bad({ ask_them: 'Would it hold for nurses' }), false, 'not a question');
  assert.equal(bad({ ask_them: `${'Why '.repeat(31)}?` }), false, 'over 120 characters');
  assert.equal(bad({ ask_them: 'Would the 30% hold for nurses?' }), false, 'a number the abstract does not have');
  assert.equal(checkWhy(good, cand, 'another abstract').ok, false, 'the card sentence must be in our abstract');
});

test('why: a session reason by code', () => {
  assert.equal(sessionReason([{ verdict: 'agrees' }, { verdict: 'depends' }, { verdict: 'new_angle' }]), '2 talks answer your question. Stay for both.');
  assert.equal(sessionReason([{ verdict: 'new_angle' }]), null);
});

const fakeClient = (answers, seen = []) => ({ messages: { create: async body => {
  seen.push(body);
  const title = body.messages[0].content.match(/Title: (.*)/)[1];
  return { stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(answers[title]) }], usage: { input_tokens: 900, output_tokens: 120, cache_read_input_tokens: 800 } };
} } });
const req = (body, headers = { 'x-arc-device': 'device-token-123' }) => new Request('http://x/api/why', { method: 'POST', headers, body: JSON.stringify(body) });
const lines = async r => (await r.text()).trim().split('\n').map(l => JSON.parse(l));
const ON = { WHY_ENABLED: '1', ANTHROPIC_API_KEY: 'test' };

test('why server: off by default, POST only, a device token', async () => {
  assert.equal((await handle(req({}), {}, { client: fakeClient({}), store: memoryStore() })).status, 503);
  assert.equal((await handle(new Request('http://x/api/why'), ON, { store: memoryStore() })).status, 405);
  assert.equal((await handle(req({ question: 'q', talks: [cand] }, {}), ON, { client: fakeClient({}), store: memoryStore() })).status, 400);
  const prod = await handle(req({ question: 'q', talks: [cand] }), { ...ON, VERCEL_ENV: 'production' }, { client: fakeClient({}), store: Object.assign(memoryStore(), { kind: 'memory' }) });
  assert.equal(prod.status, 503, 'production without Upstash stays off');
});

test('why server: one line per talk, checked; no result card → no call; no question text in the log', async () => {
  const seen = [], logs = [];
  const invented = { ...cand, id: 2, title: 'Invented slot' };
  const demo = { ...cand, id: 3, title: 'A demo', cards: [cand.cards[0]] };
  const client = fakeClient({ 'Explaining AI to clinicians': good, 'Invented slot': { ...good, why_slots: ['nurses in rural clinics'] } }, seen);
  const question = 'Do AI explanations increase clinician trust?';
  const r = await handle(req({ question, talks: [cand, invented, demo] }), ON, { client, store: memoryStore(), log: l => logs.push(l) });
  assert.equal(r.headers.get('content-type'), 'application/x-ndjson');
  const out = await lines(r);
  assert.deepEqual(out[0], { meta: { model: MODEL, version: out[0].meta.version } });
  assert.equal(out.at(-1).done, true);
  const by = Object.fromEntries(out.filter(l => 'id' in l).map(l => [l.id, l]));
  assert.equal(by[1].ok, true); assert.equal(by[1].highlight, 'only for experts');
  assert.equal(by[2].ok, false); assert.match(by[2].reason, /^check: slot/);
  assert.deepEqual(by[3], { id: 3, ok: false, reason: 'no_result_cards' });
  assert.equal(seen.length, 2, 'the demo with no result card costs no call');
  assert.equal(seen[0].model, MODEL);
  assert.equal(seen[0].output_config.format.type, 'json_schema');
  assert.ok(!('tool_choice' in seen[0]), 'Sonnet 5.5 rejects a forced tool call');
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes('explanations') && !logs[0].includes('clinician'), 'no question or talk text in the log');
  assert.match(logs[0], /"calls":2/);
});

test('why server: the day caps count Claude calls per device and overall', async () => {
  const store = memoryStore(), client = fakeClient({ 'Explaining AI to clinicians': good });
  const env = { ...ON, WHY_PER_DEVICE_DAY: '2' };
  assert.equal((await handle(req({ question: 'q?', talks: [cand, cand] }), env, { client, store, log: () => {} })).status, 200);
  assert.deepEqual(await (await handle(req({ question: 'q?', talks: [cand] }), env, { client, store, log: () => {} })).json(), { limit: 'device' });
  const other = req({ question: 'q?', talks: [cand] }, { 'x-arc-device': 'another-device-1' });
  assert.equal((await handle(other, env, { client, store, log: () => {} })).status, 200, 'another phone still has its own');
  assert.equal((await handle(req({ question: 'q?', talks: [cand] }, { 'x-arc-device': 'third-device-1' }), { ...ON, WHY_CALLS_PER_DAY: '3' }, { client, store, log: () => {} })).status, 429, 'the day cap');
});

test('why prompt: only result cards are shown to Claude, as data', () => {
  const t = userText('Q?', cand);
  assert.match(t, /\[2\] factor: explanations/);
  assert.ok(!t.includes('[1]'), 'a background card is never evidence');
  assert.match(t, /<question>\nQ\?\n<\/question>/);
});

test('why fixtures: every saved real answer still passes the checks (tests/why/sample.mjs)', async () => {
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const dir = new URL('../fixtures/why/', import.meta.url);
  if (!existsSync(dir)) return; // none recorded yet
  for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    for (const a of JSON.parse(readFileSync(new URL(f, dir), 'utf8')).answers) assert.ok(checkWhy(a.out, a.cand, a.cand.abstract).ok, `${f}: ${a.cand.title}`);
  }
});

test('why: an unrelated talk gets no reason line', () => {
  assert.equal(whyLine({ ...good, verdict: 'unrelated', why_type: 'tests_your_question', why_slots: ['240 clinicians'] }), null);
});
