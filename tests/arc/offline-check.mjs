// Airplane-mode check (A4): a first visit, the service worker installs, then the server is switched off (a real offline:
// the page and the worker both lose the network). Reopened: 01, a new Arc from 07 → 12 (the mock engine reads the
// cached abstracts), 14 with its abstract, My Arcs. 390×844, CPU 4×.
// npm run build && node --experimental-websocket tests/arc/offline-check.mjs
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { tempProfile, portFree, devtools } from '../qa/cdp.mjs';
const PORT = 4337, BASE = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
await portFree(PORT);
let server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(250); }
const PROFILE = tempProfile('arc-offline');
const chrome = spawn(CHROME, ['--headless=new', '--force-prefers-reduced-motion', '--remote-debugging-port=0', `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let targets;
const DEVTOOLS = await devtools(PROFILE); // a free port: never a Chrome left by an earlier run
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`${DEVTOOLS}/json`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); });
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return !r.result || r.result.exceptionDetails ? undefined : r.result.result.value; };
const waitFor = async (expr, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr).catch(() => false)) return Date.now() - t; await sleep(150); } return null; };
const out = {}, fails = [];
const check = (name, ok, detail) => { out[name] = { ok, ...detail }; if (!ok) fails.push(name); };
const click = text => ev(`(() => { const b = [...document.querySelectorAll('button, a')].find(b => b.innerText.trim() === ${JSON.stringify(text)} || b.getAttribute('aria-label') === ${JSON.stringify(text)}); if (!b) return 'missing'; b.click(); return 'clicked'; })()`);

try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // first visit: 01 opens, the worker installs and keeps the precache list
  await send('Page.navigate', { url: BASE });
  await waitFor(`/Bring one question/.test(document.body.innerText)`);
  const installed = await waitFor(`navigator.serviceWorker.ready.then(async r => !!r.active && (await caches.keys()).length > 0 &&
    (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(q => q.url)))).flat().filter(u => u.includes('/app-data/')).length >= 10)`, 60000);
  const cached = await ev(`caches.keys().then(async ks => (await Promise.all(ks.map(async k => (await caches.open(k)).keys()))).flat().length)`);
  check('first visit: the worker keeps the app and all app-data (abstracts, people, topics, debut)', installed != null, { cachedFiles: cached, ms: installed });

  // airplane mode: the server goes away
  try { process.kill(-server.pid); } catch {}
  await sleep(1000);
  const down = await fetch(BASE).then(() => false, () => true);
  await send('Page.navigate', { url: BASE + '?offline=1' });
  const opened = await waitFor(`/Bring one question/.test(document.body.innerText)`, 20000);
  check('offline: the app opens (v7 01)', down && opened != null, { serverDown: down });
  // v7 (decision 008): 01 → 05 → 09 → 10 → 11 → 13 with the cached programme and the phone's engine
  await click('Get started');
  await waitFor(`location.hash === '#/v7/ask' && !!document.querySelector('main textarea')`); // the screen's chunk comes from the worker
  await ev(`(() => { const i = document.querySelector('main textarea'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    set.call(i, 'Does haptic feedback improve presence in VR?'); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await click('Next');
  const when = await waitFor(`location.hash === '#/v7/when' && /Make my mixes/.test(document.body.innerText)`, 30000);
  await click('Make my mixes');
  const hood = await waitFor(`location.hash.startsWith('#/v7/hood/') && /See my mixes/.test(document.body.innerText)`, 40000);
  await click('See my mixes');
  const home = await waitFor(`location.hash === '#/v7/home' && /Made for your question/.test(document.body.innerText) && document.querySelectorAll('main .t-title-row').length > 0`, 30000);
  check('offline: a new question from 05 to 13 with the cached programme', when != null && hood != null && home != null, {});
  await ev(`document.querySelector('main .t-title-row').closest('button').click()`);
  const talk = await waitFor(`location.hash.startsWith('#/v7/talk/') && /from the abstract/i.test(document.body.innerText)`, 20000);
  const qaSays = await waitFor(`/Questions need a connection|Questions are not available right now/.test(document.body.innerText)`, 20000);
  check('offline: 16 with the abstract; Q&A says it needs the network', talk != null && qaSays != null, {});
  await send('Page.navigate', { url: BASE + '?offline=2#/v7/home' });
  check('offline: Home shows the question again', (await waitFor(`/haptic feedback improve presence/i.test(document.body.innerText)`, 15000)) != null, {});
  check('no uncaught errors', errors.length === 0, { errors });
} catch (e) {
  fails.push(`stopped: ${e.message}`);
} finally {
  console.log(JSON.stringify(out, null, 2));
  console.log(fails.length ? `FAIL ${fails.length}: ${fails.join(' | ')}` : `PASS ${Object.keys(out).length}/${Object.keys(out).length}`);
  ws.close(); chrome.kill(); try { process.kill(-server.pid); } catch {}
  process.exit(fails.length ? 1 : 0);
}
