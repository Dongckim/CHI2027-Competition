import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inAppOf, kakaoExternal, chromeIntent, bundleOf, encodeMove, decodeMove, mergeV7 } from '../../app/src/arc/handoff.js';

const arc = JSON.parse(readFileSync(new URL('../../contracts/examples/Arc.chi2026-presence.json', import.meta.url)));

test('handoff: in-app browsers are told apart from the phone browser', () => {
  assert.equal(inAppOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK 10.8.0').id, 'kakao');
  assert.equal(inAppOf('Mozilla/5.0 (Linux; Android 14) Instagram 320.0.0').id, 'instagram');
  assert.equal(inAppOf('Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/450.0]').id, 'facebook');
  assert.equal(inAppOf('Mozilla/5.0 (iPhone) Safari/604.1 Line/14.0.0').id, 'line');
  assert.equal(inAppOf('Mozilla/5.0 (iPhone) Mobile/15E148 [LinkedInApp]/9.30.1').id, 'linkedin');
  assert.equal(inAppOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile/15E148 Safari/604.1'), null);
  assert.equal(kakaoExternal('https://arc2027.com/#/v7/home'), 'kakaotalk://web/openExternal?url=https%3A%2F%2Farc2027.com%2F%23%2Fv7%2Fhome');
  assert.equal(chromeIntent('https://arc2027.com/#/v7/move/zAB'), 'intent://arc2027.com/#/v7/move/zAB#Intent;scheme=https;package=com.android.chrome;end');
});

test('handoff: a move link carries the questions and lists, small enough for a link, and merges without losing anything', async () => {
  const v7 = { current: arc.id, saved: ['chi2026:1'], day: ['chi2026:2'], picks: { [arc.id]: ['chi2026:3'] }, why: { [arc.id]: { big: 'x'.repeat(5000) } }, welcomed: true };
  const data = await encodeMove(bundleOf([arc, { ...arc, id: 'second-question-id' }], v7, new Set(['chi2026:4'])));
  assert.ok(data.startsWith('z') && data.length < 6000, `link data ${data.length} chars`);
  const b = await decodeMove(data);
  assert.equal(b.arcs.length, 2); assert.deepEqual(b.arcs[0], arc);
  assert.ok(!('why' in b.v7), "Claude's cached answers do not travel");
  assert.deepEqual(b.heard, ['chi2026:4']);
  const here = { current: 'other', saved: ['chi2026:9'], day: [], picks: { [arc.id]: ['chi2026:8'] } };
  const m = mergeV7(here, b.v7);
  assert.deepEqual(m.saved, ['chi2026:9', 'chi2026:1']);
  assert.deepEqual(m.picks[arc.id], ['chi2026:8', 'chi2026:3']);
  assert.equal(m.current, 'other', 'the question open here stays open');
  assert.equal(mergeV7({ saved: [] }, b.v7).current, arc.id, 'with none open here, the moved one opens');
  assert.equal(await decodeMove('zbroken!!'), null);
  assert.equal(await decodeMove('xabc'), null);
});
