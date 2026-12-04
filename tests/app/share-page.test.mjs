import { test } from 'node:test';
import assert from 'node:assert/strict';
import share, { sharePage, describe } from '../../functions/share.mjs';
import { encodeLink } from '../../app/src/arc/link.js';

const arc = { edition: 'chi2026', query: 'Does <VR> "fidelity" raise presence?', tribe: 'xr',
  nodes: [{ key: 'chi2026:1', angle: 'S', evidence: null }, { key: 'chi2026:2', angle: 'T', evidence: { start: 0, end: 4 } }] };

test('share page: preview tags from the link, escaped, then on to #/r/<payload>', async () => {
  const p = encodeLink(arc);
  const html = sharePage(p, 'https://arc.example');
  // the card's line says what it is; the picture and the tab title carry the question (one card in Messages, 사용자 12/04)
  assert.match(html, /<meta property="og:title" content="How CHI( \d{4})? talks relate to this question">/);
  assert.match(html, /<title>Does &lt;VR&gt; &quot;fidelity&quot; raise presence\? · ARC<\/title>/);
  // Figma 16b: real counts, the first known talk's day, site arc2027.com
  const talks = { edition: 'chi2026', papers: { 2: ['Tue 14', 'r1', 0] } };
  const desc = '1 closest · 1 in another setting · 0 other lenses · Tue 14';
  const withDay = sharePage(p, 'https://arc.example', talks);
  for (const tag of ['property="og:description"', 'name="twitter:description"', 'name="description"']) assert.ok(withDay.includes(`<meta ${tag} content="${desc}">`), tag);
  assert.ok(withDay.includes('<meta property="og:site_name" content="arc2027.com">'));
  assert.match(withDay, /<meta name="twitter:title" content="How CHI( \d{4})? talks relate to this question">/);
  assert.ok(sharePage(p, 'https://arc.example', null).includes('content="1 closest · 1 in another setting · 0 other lenses">'), 'no index: no day');
  assert.ok(sharePage(p, 'https://arc.example', { ...talks, edition: 'chi2027' }).includes('other lenses">'), 'another edition\'s index: no day');
  assert.ok(html.includes(`location.replace("/#/r/${p}")`));
  assert.ok(!html.includes('<VR>'), 'no raw question in the page');
  const broken = sharePage('not!valid', 'https://arc.example');
  assert.match(broken, /An Arc for CHI/);
  assert.ok(broken.includes('location.replace("/#/r/")'));
  const r = await share(new Request(`https://arc.example/api/share?d=${p}`));
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.equal((await share(new Request('https://arc.example/api/share', { method: 'POST' }))).status, 405);
});

test('share page: a topic link gives no agree/depends counts (UX review 12/02: they read as a verdict)', () => {
  assert.equal(describe([[1, 'R'], [2, 'R']], 'chi2026', null, 'VR'), '2 CHI talks on this topic');
  assert.match(describe([[1, 'S']], 'chi2026', null, 'Does VR help?'), /1 closest/);
});

test('share: the day is the span of the talks\' days, not the first talk\'s (review 12/02)', async () => {
  const { dayRange } = await import('../../app/src/arc/link.js');
  assert.equal(dayRange(['Tue 14', 'Mon 13', 'Thu 16', 'Tue 14']), 'Mon 13–Thu 16');
  assert.equal(dayRange(['Wed 15', null]), 'Wed 15');
  assert.equal(dayRange([]), null);
});
