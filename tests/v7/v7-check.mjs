// ARC v7 end to end (docs/stages/B1-v7-plan.md): a first visit through every main flow on a 390×844 phone, mock engine,
// reduced motion. 01 → tour → 05 ask → 09 when → 10 → 11 → 13 Home (mixes) → 15 mix (⋯ swap, Undo) → 16 talk (save, add
// to day) → 27 My CHI → 25 search → 17 share sheet → 18 QR → link → 20 received → 21 pick → 23 This week → 37 After CHI.
// Also: no page errors, no horizontal overflow, every button ≥ 44 px tall or wide enough, no text under 12 px.
//   npm run build && node --experimental-websocket tests/v7/v7-check.mjs [--shots <dir>] [--motion] [--url <deploy>]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tempProfile, portFree, devtools } from '../qa/cdp.mjs';

const AXE = readFileSync(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
// --url <deploy>: run against a deploy (e.g. a preview with the ondevice engine) instead of a local vite preview
const URL_ARG = process.argv.includes('--url') ? process.argv[process.argv.indexOf('--url') + 1].replace(/\/+$/, '') + '/' : null;
const PORT = 4351, BASE = URL_ARG ?? `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });

if (!URL_ARG) await portFree(PORT);
const server = URL_ARG ? null : spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(250); }
const PROFILE = tempProfile('arc-v7');
const MOTION = process.argv.includes('--motion'); // with motion on: view transitions, reveal, count-ups, sheets all run
const chrome = spawn(CHROME, ['--headless=new', ...(MOTION ? [] : ['--force-prefers-reduced-motion']), '--remote-debugging-port=0', `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let targets;
const DEVTOOLS = await devtools(PROFILE);
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`${DEVTOOLS}/json`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200));
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return !r.result || r.result.exceptionDetails ? undefined : r.result.result?.value; };
const waitFor = async (expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr).catch(() => false)) return Date.now() - t; await sleep(120); } return null; };
const out = {}, fails = [];
const check = (name, ok, detail) => { out[name] = { ok: !!ok, ...detail }; if (!ok) fails.push(name); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + JSON.stringify(detail).slice(0, 200) : ''}`);
  if (!ok && !detail) ev(`location.hash + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`).then(w => console.log(`     at ${w}`)); };
const text = () => ev('document.body.innerText');
const has = async (s, ms) => (await waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(s.toLowerCase())})`, ms)) != null; // eyebrows are uppercased by CSS
// with motion on, wait until entry animations and view transitions have ended (infinite ones, like a pulse, aside)
const settle = () => waitFor(`!document.getAnimations().some(a => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity)`, 5000);
// press a button or link by its visible text (or aria-label), the first one that matches
const press = async label => { await settle(); return pressNow(label); };
const pressNow = label => ev(`(() => { const L = ${JSON.stringify(label)}; const els = [...document.querySelectorAll('button, a, [role=tab], [role=checkbox]')];
  const b = els.find(b => b.innerText.trim() === L || b.getAttribute('aria-label') === L) ?? els.find(b => b.innerText.trim().startsWith(L) || (b.getAttribute('aria-label') ?? '').startsWith(L));
  if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; })()`);
const type = (selector, value) => ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.focus();
  const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
  set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const route = () => ev('location.hash');
const shot = async name => { if (!shots) return; const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); writeFileSync(`${shots}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// layout rules on the screen as it is now
const layout = async name => {
  await settle();
  const r = await ev(`(() => {
    const W = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - W;
    const small = [], tiny = [];
    for (const el of document.querySelectorAll('.v7 button, .v7 a, .v7 [role=checkbox], .v7 input, .v7 textarea')) {
      const b = el.getBoundingClientRect(); if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
      // a ::before laid over the control with negative insets widens what a finger can press (Figma's shape stays)
      const bs = getComputedStyle(el, '::before'), pad = bs.content !== 'none' && bs.position === 'absolute';
      const px = v => (pad ? -Math.min(0, parseFloat(v) || 0) : 0);
      const hitH = b.height + px(bs.top) + px(bs.bottom), hitW = b.width + px(bs.left) + px(bs.right);
      if ((hitH < 44 || hitW < 44) && !el.closest('[aria-hidden=true]')) small.push((el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30) + ' ' + Math.round(hitW) + '×' + Math.round(hitH));
    }
    for (const el of document.querySelectorAll('.v7 *')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12 && el.getBoundingClientRect().width) tiny.push(el.textContent.trim().slice(0, 20) + ' ' + fs);
    }
    return { over, small: small.slice(0, 5), tiny: tiny.slice(0, 5) };
  })()`);
  check(`${name}: no sideways scroll, 44 px targets, 12 px text`, r && r.over <= 1 && !r.small.length && !r.tiny.length, r);
  // axe (WCAG 2.x A/AA): serious and critical violations fail
  const axe = await ev(`(async () => { if (!window.axe) { ${AXE}\n } const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } });
    // target-size is left to layout() above (44 px): axe also counts a row scrolled under the sticky tab bar as covered
    return r.violations.filter(v => (v.impact === 'serious' || v.impact === 'critical') && v.id !== 'target-size').map(v => v.id + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')); })()`);
  check(`${name}: axe serious 0`, Array.isArray(axe) && !axe.length, { axe: axe?.slice(0, 3) });
  await shot(name);
};

try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: `${BASE}#/v7/` });

  // 01 → tour → 05
  check('01 Welcome', await has('Bring one question'), { hash: await route() });
  await layout('01');
  await send('Page.navigate', { url: `${BASE}#/v7/home` });
  check('24 empty Home', await has('Start with one question'));
  await layout('24');
  await send('Page.navigate', { url: `${BASE}#/v7/mychi` });
  check('28 empty My CHI', await has('Nothing here yet'));
  await layout('28');
  await send('Page.navigate', { url: `${BASE}#/v7/find` });
  check('06 find your paper', await has('Find your paper'));
  await type('input', 'Kim');
  await layout('06');
  await send('Page.navigate', { url: `${BASE}#/v7/welcome` });
  await has('Bring one question');
  await press('New to CHI? 1 min tour'); check('02 tour 1/3', await has('What is CHI?'));
  await press('Next'); check('03 tour 2/3', await has('A day at CHI'));
  await press('Next'); check('04 tour 3/3', await has('How people talk'));
  await press('Ask my first question'); check('05 ask', await has('What do you want to explore at CHI?'));
  await layout('05');
  await type('textarea', 'Do AI explanations increase user trust?');
  await press('Next'); check('09 when', await has('When are you at CHI?'));
  await layout('09');
  await press('Make my mixes');
  check('10 building (or already past it)', await waitFor(`/making your mixes|your neighbourhood/i.test(document.body.innerText)`) != null);
  check('11 neighbourhood', await waitFor(`document.body.innerText.includes('Your neighbourhood') || /neighbourhood/i.test(document.body.innerText)`, 60000) != null);
  await layout('11');
  await press('See my mixes');
  check('13 home: mixes', await waitFor(`document.body.innerText.includes('Made for your question')`, 30000) != null);
  await waitFor(`!document.body.innerText.includes('Reading CHI talks')`, 15000);
  await layout('13');

  // 15 mix: ⋯ swap and Undo
  await press('All talks'); check('14 all talks', await has('Mixes'));
  await layout('14');
  // Back returns to where the list was (prototype saveY): scroll 14, open a talk lower down, come back
  await ev(`window.scrollTo(0, 700)`); await settle();
  const y0 = await ev('Math.round(window.scrollY)');
  await ev(`[...document.querySelectorAll('main .t-title-row')].find(e => e.getBoundingClientRect().top > 200)?.closest('button')?.click()`);
  await waitFor(`location.hash.includes('/talk/')`);
  await settle(); await ev('history.back()');
  await waitFor(`location.hash.includes('/q/')`);
  const y1 = await waitFor(`Math.abs(window.scrollY - ${y0}) <= 4`, 3000);
  check('14 → 16 → Back keeps the list where it was', y0 > 300 && y1 != null, { y0, y1: await ev('Math.round(window.scrollY)') });
  await ev('history.back()'); await has('Made for your question');
  const opened = await ev(`(() => { const t = [...document.querySelectorAll('button')].find(b => /AGREES|Agrees/.test(b.innerText) && b.getBoundingClientRect().height > 150); if (!t) return false; t.click(); return true; })()`);
  check('15 mix opens from its tile', opened && await has('Not useful?'));
  await layout('15');
  const firstTitle = await ev(`document.querySelector('main button .t-title-row')?.innerText`);
  const swapped = await press(`More for ${firstTitle}`);
  check('15c ⋯ swaps with Undo', swapped && await waitFor(`/Swapped for the next best talk|Removed from this mix/.test(document.body.innerText)`) != null);
  await press('Undo');
  check('15c Undo puts it back', await waitFor(`document.body.innerText.includes(${JSON.stringify(firstTitle ?? '')})`) != null);

  // 16 talk: save and add to my day
  await ev(`document.querySelector('main button .t-title-row')?.closest('button')?.click()`);
  check('16 talk', await has('From the abstract') || await has('Questions for the authors'));
  await layout('16');
  await press('Add to my day'); check('16 added to my day', await has('In your day'));
  await press('Save'); check('16 saved', await has('Saved'));

  // tabs
  await press('My CHI'); check('27 My CHI lists the talk', await has('Your day') && (await text()).includes('Saved'));
  await layout('27');
  await press('Search'); check('25 search', await has('Search every CHI talk'));
  await type('input', 'trust'); check('26 results', await waitFor(`document.querySelectorAll('main .t-title-row').length > 0`) != null);
  await layout('26');
  await press('Home'); await has('Made for your question');

  // 17 share → 18 QR, then the link opens 20 → 21
  await press('Share'); check('17 share sheet', await has('The link shows your question and talks'));
  await layout('17');
  const link = await ev(`document.querySelector('[data-share-url]')?.getAttribute('data-share-url') ?? null`);
  check('17 share link is a /s/ link', /\/s\/[A-Za-z0-9_.-]+$/.test(link ?? ''), { link: link?.slice(0, 60) });
  await press('Show QR'); check('18 QR', await has('Scan to open') && await waitFor(`!!document.querySelector('[role=dialog] svg, [role=dialog] canvas, [role=dialog] img')`) != null);
  await press('Close');
  if (link) {
    const hash = '#/v7/r/' + link.split('/s/')[1];
    await send('Page.navigate', { url: `${BASE}${hash}` });
    check('20 received', await has('shared a question'));
    await layout('20');
    await press('Pick some'); check('21 pick', await has('Pick what to keep'));
    await ev(`document.querySelector('[role=checkbox]')?.click()`);
    await press('Keep 1 talk'); check('21 kept one', await waitFor(`/Kept 1 talk/.test(document.body.innerText)`) != null);
  }

  // 23 This week, 37 After CHI
  await send('Page.navigate', { url: `${BASE}#/v7/home` });
  await press('This week'); check('23 this week', await waitFor(`/talks? across|Timeline|Nothing from your mixes/.test(document.body.innerText)`) != null);
  await layout('23');
  await press('After CHI'); check('37 after CHI', await has('Your CHI'));
  await layout('37');
  // the rest of the screens, each opened on its own (state from the run above)
  const talkKey = await ev(`JSON.parse(localStorage.getItem('arc.device')).v7.day[0] ?? null`);
  const enc = encodeURIComponent(talkKey ?? '');
  for (const [name, hash, want, then] of [
    ['31', `#/v7/talk/${enc}/ask`, 'Ask the authors'],
    ['32', `#/v7/talk/${enc}/find`, 'Hold your phone up'],
    ['34', `#/v7/talk/${enc}/translate`, 'Live translation'],
    ['36', `#/v7/present/${enc}`, 'From the abstract'], // 36 hidden: an old presenter link opens the talk
    ['08', `#/v7/confirm/${enc}`, 'Your paper'],
    ['15b', `#/v7/home`, 'Today', async () => {
      await press('Today'); await has('Made for your question');
      await ev(`[...document.querySelectorAll('main button')].find(b => /AGREES|Agrees/.test(b.innerText) && b.getBoundingClientRect().height > 150)?.click()`);
      await has('Not useful?'); await press('+ Add talks'); return (await waitFor(`!!document.querySelector('[role=dialog] input')`)) != null; }],
    ['19', `#/v7/home`, 'Today', async () => { await press('Today'); await has('Made for your question'); await press('Share'); await has('The link shows'); await press('Preview in a chat'); return has('How it looks in a chat'); }],
  ]) {
    await send('Page.navigate', { url: `${BASE}${hash}` });
    let ok = await has(want);
    if (ok && then) ok = await then();
    check(`${name} opens`, ok);
    if (ok) await layout(name);
  }
  // 13b: a topic (a word, not a question) → themes
  await send('Page.navigate', { url: `${BASE}#/v7/ask` });
  await has('What do you want to explore at CHI?');
  await type('textarea', 'Accessibility');
  await press('Explore');
  await has('When are you at CHI?');
  await press('Make my mixes');
  await has('See my mixes', 60000); await press('See my mixes');
  check('13b topic home', await has('What CHI talks study about this', 30000));
  await layout('13b');
  // 22 make it yours, from a shared link
  if (link) {
    await send('Page.navigate', { url: `${BASE}#/v7/r/${link.split('/s/')[1]}/yours` });
    check('22 make it yours', await has('Make it yours'));
    await layout('22');
  }
  check('no page errors', !errors.length, { errors: errors.slice(0, 3) });
} catch (e) {
  check('ran to the end', false, { error: String(e).slice(0, 200) });
} finally {
  try { chrome.kill(); } catch {}
  try { if (server) process.kill(-server.pid); } catch {}
}
console.log(fails.length ? `v7-check: ${fails.length} of ${Object.keys(out).length} failed` : `v7-check: ${Object.keys(out).length}/${Object.keys(out).length}`);
process.exit(fails.length ? 1 : 0);
