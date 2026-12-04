import { test } from 'node:test';
import assert from 'node:assert/strict';
import qa, { handle, memoryStore, upstashStore, DELETE_AT, TEXT_MAX } from '../../functions/qa.mjs';
import { cleanKeys, checkExpiry, scanKeys } from '../../functions/qa-admin.mjs';

const A = 'deviceAAAAAAAAAAAAAAAA', B = 'deviceBBBBBBBBBBBBBBBB', C = 'deviceCCCCCCCCCCCCCCCC', D = 'deviceDDDDDDDDDDDDDDDD';
const call = async (store, method, token, body, query = '', now = Date.UTC(2026, 10, 21, 10), env = {}) => {
  const r = await handle(new Request(`http://x/api/qa${query}`, { method, headers: { 'x-arc-device': token, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }), env, store, now);
  return { status: r.status, body: await r.json() };
};
const paper = 'chi2026:222795';

test('qa: ask, list by votes, one vote per device, mine/voted flags, no device data kept', async () => {
  const s = memoryStore();
  const q1 = (await call(s, 'POST', A, { action: 'ask', paper, text: '  Did presence   hold after 20 minutes? ' })).body.question;
  assert.equal(q1.text, 'Did presence hold after 20 minutes?');
  const q2 = (await call(s, 'POST', B, { action: 'ask', paper, text: 'Which factor mattered most?' })).body.question;
  await call(s, 'POST', A, { action: 'vote', id: q2.id });
  await call(s, 'POST', A, { action: 'vote', id: q2.id }); // twice: still one
  await call(s, 'POST', C, { action: 'vote', id: q2.id });
  const own = await call(s, 'POST', A, { action: 'vote', id: q1.id }); // your own question: refused, not counted
  assert.equal(own.status, 403);
  const list = (await call(s, 'GET', A, null, `?paper=${paper}`)).body.questions;
  assert.deepEqual(list.map(q => [q.text, q.votes, q.mine, q.voted]), [['Which factor mattered most?', 2, false, true], ['Did presence hold after 20 minutes?', 0, true, false]]);
  const stored = JSON.parse(await s.cmd('GET', `development:qa:q:${q1.id}`));
  assert.deepEqual(Object.keys(stored).sort(), ['authorToken', 'createdAt', 'id', 'paperKey', 'text']);
  assert.notEqual(stored.authorToken, A, 'only a hash of the device token');
});

test('qa: three flags hide, only the asker deletes, limits and checks', async () => {
  const s = memoryStore();
  const q = (await call(s, 'POST', A, { action: 'ask', paper, text: 'q?' })).body.question;
  for (const t of [B, C, D]) await call(s, 'POST', t, { action: 'flag', id: q.id });
  assert.deepEqual((await call(s, 'GET', A, null, `?paper=${paper}`)).body.questions.map(x => [x.id, x.hidden]), [[q.id, true]], 'its author still sees it, marked, so they can delete it (11/27)');
  assert.equal((await call(s, 'GET', B, null, `?paper=${paper}`)).body.questions.length, 0, 'hidden after three flags');
  const q2 = (await call(s, 'POST', A, { action: 'ask', paper, text: 'another?' })).body.question;
  assert.equal((await call(s, 'DELETE', B, { id: q2.id })).status, 403);
  assert.equal((await call(s, 'DELETE', A, { id: q2.id })).status, 200);
  assert.equal((await call(s, 'POST', A, { action: 'ask', paper, text: 'x'.repeat(TEXT_MAX + 1) })).status, 400);
  assert.equal((await call(s, 'POST', A, { action: 'ask', paper: 'chi2026:<script>', text: 'q' })).status, 400);
  assert.equal((await call(s, 'GET', 'short', null, `?paper=${paper}`)).status, 400, 'no device token');
  const s2 = memoryStore();
  const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await call(s2, 'POST', A, { action: 'ask', paper, text: `q${i}` })).status);
  assert.deepEqual(codes, [201, 201, 201, 429], 'three a minute');
});

test('qa: Upstash gets plain Redis commands, every key expires on 2027-06-13', async () => {
  const sent = [];
  const store = upstashStore('https://redis.example', 't0ken', async (url, init) => {
    const c = JSON.parse(init.body); sent.push(c);
    assert.equal(init.headers.authorization, 'Bearer t0ken');
    return new Response(JSON.stringify({ result: c[0] === 'INCR' ? 1 : c[0] === 'SMEMBERS' ? [] : c[0] === 'SCARD' ? 0 : 'OK' }));
  });
  await call(store, 'POST', A, { action: 'ask', paper, text: 'q?' });
  const expiring = sent.filter(c => c[0] === 'EXPIREAT');
  assert.ok(expiring.length >= 2 && expiring.every(c => c[2] === DELETE_AT));
  assert.equal(new Date(DELETE_AT * 1000).toISOString(), '2027-06-13T00:00:00.000Z');
});

test('qa: the answer says which store it used (memory without Upstash env)', async () => {
  const r = await qa(new Request('http://x/api/qa?paper=chi2026:1', { headers: { 'x-arc-device': A } }), {});
  assert.equal(r.headers.get('x-arc-qa-store'), 'memory');
});

test('qa: keys start with the Vercel environment; clean removes preview only, never production', async () => {
  const s = memoryStore();
  const now = Date.now();
  await call(s, 'POST', A, { action: 'ask', paper, text: 'from production' }, '', now, { VERCEL_ENV: 'production' });
  const p = (await call(s, 'POST', B, { action: 'ask', paper, text: 'from a preview' }, '', now, { VERCEL_ENV: 'preview' })).body.question;
  await call(s, 'POST', C, { action: 'vote', id: p.id }, '', now, { VERCEL_ENV: 'preview' });
  assert.equal((await call(s, 'GET', A, null, `?paper=${paper}`, now, { VERCEL_ENV: 'production' })).body.questions.length, 1, 'production sees only its own');
  const prod = await scanKeys(s, 'production'), prev = await scanKeys(s, 'preview');
  assert.ok(prod.length && prod.every(k => k.startsWith('production:qa:')) && prev.every(k => k.startsWith('preview:qa:')));
  await assert.rejects(cleanKeys(s, 'production'), /not deleted/);
  await assert.rejects(cleanKeys(s, 'staging'), /environment/);
  assert.equal(await cleanKeys(s, 'preview'), prev.length);
  assert.deepEqual(await scanKeys(s, 'preview'), []);
  assert.deepEqual(await scanKeys(s, 'production'), prod, 'production untouched');
});

test('qa: the expiry check passes real keys and catches one that never expires', async () => {
  const s = memoryStore();
  const now = Date.now();
  const q = (await call(s, 'POST', A, { action: 'ask', paper, text: 'q?' }, '', now, { VERCEL_ENV: 'preview' })).body.question;
  await call(s, 'POST', B, { action: 'vote', id: q.id }, '', now, { VERCEL_ENV: 'preview' });
  const ok = await checkExpiry(s, 'preview', now);
  assert.ok(ok.content >= 3 && ok.rate === 2 && ok.bad.length === 0, JSON.stringify(ok));
  await s.cmd('SET', 'preview:qa:q:ffffffffffffffff', '{}');
  assert.deepEqual((await checkExpiry(s, 'preview', now)).bad.map(b => [b.key, b.ttl]), [['preview:qa:q:ffffffffffffffff', -1]]);
});

test('qa: one network cannot hide a question with made-up tokens (11/27 audit): flags and writes per address', async () => {
  const { resetIpLimits, IP_FLAGS_PER_10_MIN } = await import('../../functions/qa.mjs');
  resetIpLimits();
  const s = memoryStore(), now = Date.UTC(2026, 10, 21, 10);
  const q = (await call(s, 'POST', A, { action: 'ask', paper, text: 'A fair question?' })).body.question;
  const flag = async i => (await handle(new Request('http://x/api/qa', { method: 'POST', headers: { 'x-arc-device': `token${String(i).padStart(16, '0')}`, 'x-forwarded-for': '203.0.113.7', 'content-type': 'application/json' }, body: JSON.stringify({ action: 'flag', id: q.id }) }), {}, s, now)).status;
  const codes = []; for (let i = 0; i < IP_FLAGS_PER_10_MIN + 2; i++) codes.push(await flag(i));
  assert.equal(codes.filter(c => c === 429).length, 2, `past the limit, refused: ${codes}`);
  resetIpLimits();
});
