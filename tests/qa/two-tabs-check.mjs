// Two tabs at once (QA 1), on v7: same origin, same profile. Tab B, on a talk (16), marks it heard, adds it to My day
// and saves it; tab A meanwhile types a question and makes its mixes. A's "Make my mixes" and B's "Save" are pressed
// together. Both tabs are reloaded; then the stored Arcs (IndexedDB arc/arcs) and DeviceState (localStorage arc.device)
// must hold everything: X and Y untouched, the new question, and the talk still heard, in My day and saved.
// This check reports; it does not fix (user, QA task).
// npm run build && node --experimental-websocket tests/qa/two-tabs-check.mjs
import { buildCorpus } from '../engine/corpus.mjs';
import { buildIndex, buildArc } from '../../app/src/engine/mock-core.js';
import { startServer, launchChrome, phone, reporter, sleep } from './cdp.mjs';

const AT = '2026-04-17T20:00'; // last day, evening: every talk has started, so 14 offers "I heard it"
const index = buildIndex(buildCorpus());
const opts = { angles: ['S', 'R', 'T'], days: [], types: [] };
const X = buildArc(index, 'Does VR fidelity raise presence?', opts, { id: 'twotab-x-0001', createdAt: 2 });
const Y = buildArc(index, 'haptic feedback', opts, { id: 'twotab-y-0001', createdAt: 1 });
const HEARD = X.nodes[0].key;
const draft = { query: '', topicsFor: null, topics: { S: [], R: [], T: [] }, when: 'all', what: ['talks', 'posters', 'demos'] };
const device = JSON.stringify({ version: 1, edition: 'chi2026', mode: null, step: 'research', builtAt: null,
  plan: { query: '', topicsFor: null, topics: [], nearbyAdded: [], days: [], needs: { stepFree: false, fewerRoomChanges: false, breaks: false, largerText: false, summaries: false }, language: 'en', see: ['papers'], howFull: 'balanced' },
  arc: { onboarded: true, firstChi: false, draft, heard: [] } });
const R = reporter('two-tabs');
const server = await startServer(4361);
const chrome = await launchChrome();
const click = (tab, text) => tab.ev(`(() => { const b = [...document.querySelectorAll('button, a')].find(b => b.innerText.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)}); if (!b) return false; b.click(); return true; })()`);
const stored = tab => tab.ev(`new Promise(r => { const q = indexedDB.open('arc', 1); q.onsuccess = () => { const g = q.result.transaction('arcs').objectStore('arcs').getAll();
  g.onsuccess = () => { const out = g.result.map(a => ({ id: a.id, query: a.query, keys: a.nodes.map(n => n.key) })); q.result.close(); r(out); }; }; q.onerror = () => r(null); })`);
const heardNow = tab => tab.ev(`(JSON.parse(localStorage.getItem('arc.device') ?? '{}').arc?.heard ?? [])`);
let code = 1;
try {
  const A = await chrome.first();
  await phone(A, { cpu: 2 });
  await A.send('Page.navigate', { url: `${server.base}?at=${AT}#/start/1` });
  await A.waitFor(`document.readyState === 'complete'`);
  await A.ev(`localStorage.setItem('arc.device', ${JSON.stringify(device)}); true`);
  await A.ev(`new Promise(r => { const q = indexedDB.open('arc', 1); q.onupgradeneeded = () => q.result.createObjectStore('arcs', { keyPath: 'id' });
    q.onsuccess = () => { const t = q.result.transaction('arcs', 'readwrite'); for (const a of ${JSON.stringify([X, Y])}) t.objectStore('arcs').put(a); t.oncomplete = () => { q.result.close(); r(true); }; }; })`);

  // both tabs open with the same stored state
  const QUESTION = 'Do children learn better with robots?';
  await A.send('Page.navigate', { url: `${server.base}?at=${AT}#/v7/ask` });
  const B = await chrome.openTab();
  await phone(B, { cpu: 2 });
  await B.send('Page.navigate', { url: `${server.base}?at=${AT}#/v7/talk/${encodeURIComponent(HEARD)}` });
  const aReady = await A.waitFor(`location.hash === '#/v7/ask' && !!document.querySelector('main textarea')`);
  const bReady = await B.waitFor(`/I heard it/.test(document.body.innerText)`);
  R.check('both tabs open (A on 05, B on 16 with "I heard it")', aReady != null && bReady != null, { aReady, bReady });

  // B: heard → stored
  await click(B, 'I heard it');
  const heardB = await B.waitFor(`(JSON.parse(localStorage.getItem('arc.device')).arc.heard ?? []).includes(${JSON.stringify(HEARD)})`, 5000);
  R.check('B: "I heard it" is written to DeviceState', heardB != null, {});

  // A: types a question (A's DeviceState was read before B's heard). Chrome hands a localStorage write to another tab's
  // process about 0.1 s later; a person cannot switch tabs faster, so A types once B's write has reached it.
  // shortcut: a write inside that 0.1 s overwrites the other tab's change; per-key merge if it ever matters (B1-v7 ④)
  await A.waitFor(`(JSON.parse(localStorage.getItem('arc.device')).arc.heard ?? []).includes(${JSON.stringify(HEARD)})`, 3000);
  await A.ev(`(() => { const i = document.querySelector('main textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(i, ${JSON.stringify(QUESTION)});
    i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await sleep(400);
  const afterTyping = await heardNow(A);
  R.check('after A types, B\'s heard talk is still in DeviceState', afterTyping?.includes(HEARD), { heard: afterTyping,
    why: afterTyping?.includes(HEARD) ? undefined : 'tab A wrote its whole DeviceState (read before B marked heard) back to localStorage' });

  // B: My day. A: to 09.
  await click(B, 'Add to my day');
  await click(A, 'Next');
  await A.waitFor(`location.hash === '#/v7/when' && /Make my mixes/.test(document.body.innerText)`, 15000);

  // together
  const [a, b] = await Promise.all([click(A, 'Make my mixes'), click(B, 'Save for later')]);
  const built = await A.waitFor(`location.hash.startsWith('#/v7/hood/')`, 40000);
  const screenA = built == null ? await A.ev(`location.hash + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`) : undefined;
  R.check('A made its mixes and B saved the talk, pressed together', a && b && built != null, { clickedA: a, clickedB: b, built, screenA });
  await sleep(1500);

  // reload both, then read what is stored
  await A.send('Page.reload'); await B.send('Page.reload');
  await A.waitFor(`document.readyState === 'complete'`); await B.waitFor(`document.readyState === 'complete'`);
  await sleep(1500);
  const arcs = await stored(A), heard = await heardNow(B);
  const v7 = await B.ev(`JSON.parse(localStorage.getItem('arc.device') ?? '{}').v7 ?? {}`);
  const x = arcs?.find(r => r.id === X.id), y = arcs?.find(r => r.id === Y.id), made = arcs?.filter(r => r.id !== X.id && r.id !== Y.id) ?? [];
  R.check('after reload: 3 questions (X, Y and the new one)', arcs?.length === 3 && !!x && !!y && made.length === 1, { stored: arcs?.map(r => `${r.id}:${r.keys.length}`) });
  R.check('X and Y untouched', !!x && !!y && JSON.stringify(x.keys) === JSON.stringify(X.nodes.map(n => n.key)) && JSON.stringify(y.keys) === JSON.stringify(Y.nodes.map(n => n.key)), {});
  R.check('the new question is A\'s', made[0]?.query === QUESTION, { query: made[0]?.query });
  R.check('the heard talk is still heard after both tabs wrote', heard?.includes(HEARD), { heard });
  R.check('B\'s talk is still in My day and Saved after both tabs wrote', v7.day?.includes(HEARD) && v7.saved?.includes(HEARD), { day: v7.day, saved: v7.saved });
  code = R.done();
} catch (e) {
  console.error(`stopped: ${e.message}`);
  R.done();
} finally {
  await chrome.close(); server.stop();
  process.exit(code);
}
