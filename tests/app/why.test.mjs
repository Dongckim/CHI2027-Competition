import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { checkWhy, partialField, highlightAt, sessionReason } from '../../app/src/arc/why.js';
import { handle, userText, MODEL, WILD_NOTE } from '../../functions/why.mjs';
import { memoryStore } from '../../functions/qa.mjs';

const abstract = 'We ran a study with 240 clinicians. Results show that explanations increased trust in the AI by 12%, but only for experts. We also discuss design implications.';
const cand = {
  id: 1, title: 'Explaining AI to clinicians', abstract, session: 'Trust in AI', when: 'Tue 14 10:00', room: '111',
  cards: [
    { n: 1, status: 'prior', factor: 'ai', outcome: 'trust', direction: 'related', population: '', sentence: 'We also discuss design implications.' },
    { n: 2, status: 'result', factor: 'explanations', outcome: 'trust', direction: 'increases', population: 'clinicians', sentence: 'Results show that explanations increased trust in the AI by 12%, but only for experts.' },
  ],
};
const good = { verdict: 'depends', card: 2, highlight: 'only for experts', explanation: 'With 240 clinicians, explanations raised trust by 12%. For your question the catch is who: it held only for experts.', ask_them: 'Would the 12% hold for nurses as well?' };

test('why: a checked answer and where its highlight sits in our abstract', () => {
  assert.deepEqual(checkWhy(good, cand, abstract), { ok: true, why: null });
  const h = highlightAt(abstract, good, cand);
  assert.equal(abstract.slice(h.start, h.end), 'only for experts');
});

test('why: each check drops an answer that is not word for word, invents a number or is not one short question', () => {
  const bad = change => checkWhy({ ...good, ...change }, cand, abstract).ok;
  assert.equal(bad({ card: 1 }), false, 'a background card');
  assert.equal(bad({ card: 9 }), false, 'no such card');
  assert.equal(bad({ highlight: 'only for novices' }), false, 'highlight not in the sentence');
  assert.equal(bad({ explanation: '' }), false, 'no explanation');
  assert.equal(bad({ explanation: 'With 300 clinicians it raised trust.' }), false, 'a number the abstract does not have');
  assert.equal(bad({ ask_them: 'Would it hold for nurses' }), false, 'not a question');
  assert.equal(bad({ ask_them: `${'Why '.repeat(31)}?` }), false, 'over 120 characters');
  assert.equal(bad({ ask_them: 'Would the 30% hold for nurses?' }), false, 'a number the abstract does not have');
  assert.equal(checkWhy(good, cand, 'another abstract').ok, false, 'the card sentence must be in our abstract');
});

test('why: the explanation is read out of JSON that is still arriving', () => {
  const full = JSON.stringify(good);
  const at = n => partialField(full.slice(0, n), 'explanation');
  assert.equal(at(full.indexOf('explanation')), '');
  const mid = full.indexOf('raised') + 3;
  assert.ok(good.explanation.startsWith(at(mid)) && at(mid).endsWith('rai'));
  assert.equal(partialField(full, 'explanation'), good.explanation);
  assert.equal(partialField('{"explanation":"a \\"quoted\\" word and \\u00e9', 'explanation'), 'a "quoted" word and é');
  assert.equal(partialField('{"explanation":"cut at \\u00', 'explanation'), 'cut at ', 'half an escape waits');
});

test('why: a session reason by code', () => {
  assert.equal(sessionReason([{ verdict: 'agrees' }, { verdict: 'depends' }, { verdict: 'new_angle' }]), '2 talks answer your question. Stay for both.');
  assert.equal(sessionReason([{ verdict: 'new_angle' }]), null);
});

// a fake client that streams its answer in small pieces, like the API
const fakeClient = (answers, seen = []) => ({ messages: { stream: body => {
  seen.push(body);
  const title = body.messages[0].content.match(/Title: (.*)/)[1], text = JSON.stringify(answers[title]);
  const parts = text.match(/.{1,7}/gs);
  return {
    async *[Symbol.asyncIterator]() { for (const t of parts) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: t } }; },
    finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 900, output_tokens: 120, cache_read_input_tokens: 800 } }),
  };
} } });
const req = (body, headers = { 'x-arc-device': 'device-token-123' }) => new Request('http://x/api/why', { method: 'POST', headers, body: JSON.stringify(body) });
const lines = async r => (await r.text()).trim().split('\n').map(l => JSON.parse(l));
const ON = { WHY_ENABLED: '1', ANTHROPIC_API_KEY: 'test' };

test('why server: off by default, POST only, a device token, closed in production without Upstash', async () => {
  assert.equal((await handle(req({}), {}, { client: fakeClient({}), store: memoryStore() })).status, 503);
  assert.equal((await handle(new Request('http://x/api/why'), ON, { store: memoryStore() })).status, 405);
  assert.equal((await handle(req({ question: 'q', talks: [cand] }, {}), ON, { client: fakeClient({}), store: memoryStore() })).status, 400);
  const prod = await handle(req({ question: 'q', talks: [cand] }), { ...ON, VERCEL_ENV: 'production' }, { client: fakeClient({}), store: Object.assign(memoryStore(), { kind: 'memory' }) });
  assert.equal(prod.status, 503);
});

test('why server: the explanation streams, then the checked answer; no result card → no call; no text in the log', async () => {
  const seen = [], logs = [];
  const invented = { ...cand, id: 2, title: 'Invented number' };
  const demo = { ...cand, id: 3, title: 'A demo', cards: [cand.cards[0]] };
  const client = fakeClient({ 'Explaining AI to clinicians': good, 'Invented number': { ...good, explanation: 'It raised trust for 500 nurses.' } }, seen);
  const r = await handle(req({ question: 'Do AI explanations increase clinician trust?', talks: [cand, invented, demo] }), ON, { client, store: memoryStore(), log: l => logs.push(l) });
  assert.equal(r.headers.get('content-type'), 'application/x-ndjson');
  const out = await lines(r);
  assert.equal(out[0].meta.model, MODEL);
  assert.equal(out.at(-1).done, true);
  const deltas = out.filter(l => l.id === 1 && 'delta' in l);
  assert.ok(deltas.length > 3, 'in several pieces');
  assert.equal(deltas.map(l => l.delta).join(''), good.explanation, 'the pieces add up to the explanation');
  const end = id => out.find(l => l.id === id && 'ok' in l);
  assert.equal(end(1).ok, true); assert.equal(end(1).highlight, 'only for experts');
  assert.equal(end(2).ok, false); assert.match(end(2).reason, /^check: number/, 'streamed, then dropped');
  assert.deepEqual(end(3), { id: 3, ok: false, reason: 'no_result_cards' });
  assert.equal(seen.length, 2, 'the demo costs no call');
  assert.equal(seen[0].output_config.format.type, 'json_schema');
  assert.ok(!('tool_choice' in seen[0]), 'Sonnet 5.5 rejects a forced tool call');
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes('clinician') && !logs[0].includes('nurses') && !logs[0].includes('Explaining'), 'no question or talk text in the log');
});

test('why server: the day caps count Claude calls per device and overall', async () => {
  const store = memoryStore(), client = fakeClient({ 'Explaining AI to clinicians': good }), log = () => {};
  const env = { ...ON, WHY_PER_DEVICE_DAY: '2' };
  assert.equal((await handle(req({ question: 'q?', talks: [cand, cand] }), env, { client, store, log })).status, 200);
  assert.deepEqual(await (await handle(req({ question: 'q?', talks: [cand] }), env, { client, store, log })).json(), { limit: 'device' });
  assert.equal((await handle(req({ question: 'q?', talks: [cand] }, { 'x-arc-device': 'another-device-1' }), env, { client, store, log })).status, 200);
  assert.equal((await handle(req({ question: 'q?', talks: [cand] }, { 'x-arc-device': 'third-device-1' }), { ...ON, WHY_CALLS_PER_DAY: '3' }, { client, store, log })).status, 429);
});

test('why prompt: only result cards are shown to Claude, as data', () => {
  const t = userText('Q?', cand);
  assert.match(t, /\[2\] factor: explanations/);
  assert.ok(!t.includes('[1]'));
  assert.match(t, /<question>\nQ\?\n<\/question>/);
});

test('why fixtures: every saved real answer still passes the checks (tests/why/sample.mjs)', () => {
  const dir = new URL('../fixtures/why/', import.meta.url);
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    for (const a of JSON.parse(readFileSync(new URL(f, dir), 'utf8')).answers) assert.ok(checkWhy(a.out, a.cand, a.cand.abstract).ok, `${f}: ${a.cand.title}`);
  }
});

test('why person: one call for all their talks, streamed, checked against their own abstracts', async () => {
  const { checkPerson } = await import('../../app/src/arc/why.js');
  const other = { ...cand, id: 7, title: 'Another talk of theirs', abstract: 'We built a tool used by 18 nurses. Results show nurses preferred short explanations.', cards: [{ n: 1, status: 'result', factor: '', outcome: '', direction: '', population: '', sentence: 'Results show nurses preferred short explanations.' }] };
  const ans = { talk: 1, card: 2, highlight: 'only for experts', explanation: 'Across 240 clinicians and 18 nurses, their work asks who explanations help.', ask_them: 'Would the 12% hold for nurses?' };
  const ab = c => c.abstract;
  assert.equal(checkPerson(ans, [cand, other], ab).ok, true, 'numbers may come from any of their abstracts');
  assert.equal(checkPerson({ ...ans, talk: 99 }, [cand, other], ab).ok, false, 'not one of their talks');
  assert.equal(checkPerson({ ...ans, explanation: 'They studied 500 doctors.' }, [cand, other], ab).ok, false, 'an invented number');
  const seen = [];
  const client = { messages: { stream: body => { seen.push(body); const text = JSON.stringify(ans); const parts = text.match(/.{1,9}/gs);
    return { async *[Symbol.asyncIterator]() { for (const t of parts) yield { type: 'content_block_delta', delta: { type: 'text_delta', text: t } }; },
      finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }], usage: { input_tokens: 1, output_tokens: 1 } }) }; } } };
  const r = await handle(req({ question: 'q?', person: { name: 'A. Person', affiliation: 'Somewhere' }, talks: [cand, other] }), ON, { client, store: memoryStore(), log: () => {} });
  const out = await lines(r);
  assert.equal(seen.length, 1, 'one call for the person');
  assert.match(seen[0].messages[0].content, /<person>\nName: A. Person/);
  assert.equal(out.filter(l => l.id === 'person' && 'delta' in l).map(l => l.delta).join(''), ans.explanation);
  assert.equal(out.find(l => l.id === 'person' && 'ok' in l).ok, true);
});

test('why: a wildcard asks for one short sentence on what to borrow, a normal talk does not', () => {
  const cand = { id: 1, title: 'T', abstract: 'A.', cards: [{ n: 1, status: 'result', sentence: 'A.' }] };
  assert.ok(userText('q', cand, true).includes(WILD_NOTE));
  assert.ok(!userText('q', cand).includes('<wildcard>'));
});
