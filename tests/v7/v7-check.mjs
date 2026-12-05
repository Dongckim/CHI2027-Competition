// ARC v7 end to end (docs/stages/B1-v7-plan.md): a first visit through every main flow on a 390×844 phone, mock engine,
// reduced motion. 01 → tour → 05 ask → 09 when → 10 → 11 → 13 Home (mixes) → 15 mix (⋯ swap, Undo) → 16 talk (save, add
// to day) → 27 My CHI → 25 search → 17 share sheet → 18 QR → link → 20 received → 21 pick → 23 This week → 37 After CHI.
// Also: no page errors, no horizontal overflow, every button ≥ 44 px tall or wide enough, no text under 12 px; per screen,
// contrast under the glyphs in light and dark mode, and at 390×664 no fixed or sticky bar covering text or a control.
//   npm run build && node --experimental-websocket tests/v7/v7-check.mjs [--shots <dir>] [--motion] [--url <deploy>]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tempProfile, portFree, devtools } from '../qa/cdp.mjs';
import { mirrorModel, prefetchModel } from '../qa/model-mirror.mjs';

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
let id = 0; const pending = new Map(); const errors = [], listeners = new Map();
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown' && !m.sessionId) errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200));
  if (m.method) for (const f of listeners.get(m.method) ?? []) f(m.params, m.sessionId);
});
const send = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
const on = (method, f) => (listeners.get(method) ?? listeners.set(method, []).get(method)).push(f);
// against a deploy, the model's 36 MB come from a local mirror after the first run (tests/qa/model-mirror.mjs)
if (URL_ARG) { const t = Date.now(), m = await prefetchModel(URL_ARG); console.log(`model mirror ${m.sha}: ${m.files} files, ${m.fetched} downloaded now (${Date.now() - t} ms)`); }
const mirror = URL_ARG ? await mirrorModel(send, on, { blockWhy: process.argv.includes('--no-why') }) : null;
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return !r.result || r.result.exceptionDetails ? undefined : r.result.result?.value; };
const waitFor = async (expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(expr).catch(() => false)) return Date.now() - t; await sleep(120); } return null; };
const out = {}, fails = [];
const check = (name, ok, detail) => { out[name] = { ok: !!ok, ...detail }; if (!ok) fails.push(name); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + JSON.stringify(detail).slice(0, 200) : ''}`);
  if (!ok && !detail) ev(`location.hash + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`).then(w => console.log(`     at ${w}`)); };
const text = () => ev('document.body.innerText');
const has = async (s, ms) => (await waitFor(`document.body.innerText.toLowerCase().includes(${JSON.stringify(s.toLowerCase())})`, ms)) != null; // eyebrows are uppercased by CSS
// with motion on, wait until entry animations and view transitions have ended (infinite ones, like a pulse, aside)
// and stay ended for 600 ms: tiles arrive one after another and "Meet and ask" rises after them, so a single quiet moment
// between two of them let axe measure text still fading in (V12 13b: 0.89 opacity read as low contrast; 6.28:1 once in)
const QUIET_MS = MOTION ? 600 : 0;
const settle = async () => { await ev('window.__quiet = 0'); return waitFor(`(() => { const busy = document.getAnimations().some(a => a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity);
  const t = performance.now(); if (busy) { window.__quiet = 0; return false; } window.__quiet = window.__quiet || t; return t - window.__quiet >= ${QUIET_MS}; })()`, 8000); };
// press a button or link by its visible text (or aria-label), the first one that matches
const press = async label => { await settle(); return pressNow(label); };
const pressNow = label => ev(`(() => { const L = ${JSON.stringify(label)}; const els = [...document.querySelectorAll('button, a, [role=tab], [role=checkbox]')];
  const b = els.find(b => b.innerText.trim() === L || b.getAttribute('aria-label') === L) ?? els.find(b => b.innerText.trim().startsWith(L) || (b.getAttribute('aria-label') ?? '').startsWith(L));
  if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; })()`);
// touch on a talk row (사용자 12/03 B): swipe by dx, or hold; the first row under main, or the one with `title`
const rowAt = title => ev(`(() => { const rows = [...document.querySelectorAll('main [class*="touch-action"]')]; const r = ${JSON.stringify(title ?? null)} ? rows.find(x => x.innerText.includes(${JSON.stringify(title ?? '')})) : rows[0];
  if (!r) return null; r.scrollIntoView({ block: 'center' }); const b = r.getBoundingClientRect(); return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + Math.min(30, b.height / 2)) }; })()`);
const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
async function swipeRow(dx, title) { await settle(); const r = await rowAt(title); if (!r) return false; await sleep(200);
  await touch('touchStart', r.x, r.y); for (let i = 1; i <= 10; i++) { await touch('touchMove', r.x + Math.round(dx * i / 10), r.y); await sleep(16); } await touch('touchEnd'); return true; }
async function holdRow(title) { await settle(); const r = await rowAt(title); if (!r) return false; await sleep(200); await touch('touchStart', r.x, r.y); await sleep(650); await touch('touchEnd'); return true; }
const type = (selector, value) => ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.focus();
  const set = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set;
  set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const route = () => ev('location.hash');
const shot = async name => { if (!shots) return; const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !process.argv.includes('--fold') }); /* --fold: only what the phone shows first */ writeFileSync(`${shots}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
// layout rules on the screen as it is now
const layout = async name => {
  await settle();
  const r = await ev(`(() => {
    const W = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - W;
    const small = [], tiny = [];
    for (const el of document.querySelectorAll('.v7 button, .v7 a, .v7 [role=checkbox], .v7 input, .v7 textarea')) {
      const b = el.getBoundingClientRect(); if (!b.width || !b.height || getComputedStyle(el).visibility === 'hidden') continue;
      if (el.classList.contains('sr-only') && document.activeElement !== el) continue; // visually hidden until focused (then 44 px): not a target on screen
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
  // text axe cannot decide (on a tile colour, gradient, image or another layer): contrast from the pixels under the glyphs,
  // with the phone in light and in dark mode (v7 has one light theme; dark mode must not change what is drawn)
  for (const scheme of ['light', 'dark']) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    await sleep(120);
    const cc = await ev(`(async () => { if (!window.axe) { ${AXE}\n } const r = await axe.run(document, { runOnly: { type: 'rule', values: ['color-contrast'] } });
      return { bad: r.violations.flatMap(v => v.nodes.map(n => n.target.join(' '))), undecided: r.incomplete.flatMap(v => v.nodes.map(n => n.target[0])).filter(t => typeof t === 'string') }; })()`);
    const px = cc ? await pixelContrast(cc.undecided) : null;
    const low = px?.filter(p => p.ratio != null && p.ratio < p.need) ?? [];
    check(`${name}: contrast in ${scheme} mode (axe + ${px?.filter(p => p.ratio != null).length ?? 0} from pixels)`, cc && !cc.bad.length && px && !low.length,
      { bad: cc?.bad.slice(0, 3), low: low.slice(0, 3), lowest: px?.length ? Math.min(...px.filter(p => p.ratio != null).map(p => p.ratio)) : null });
  }
  await send('Emulation.setEmulatedMedia', { features: [] });
  // 390×664 (Safari with its toolbars): fixed and sticky bars (tab bar, mini player, bottom buttons) never sit on text or a
  // control for good: at the top of the page nothing is under a top bar, at the bottom nothing is under a bottom bar
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 664, deviceScaleFactor: 2, mobile: true });
  await sleep(200);
  const covered = await ev(`(async () => {
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const dialog = [...document.querySelectorAll('[role=dialog]')].at(-1);
    const shown = e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && Number(cs.opacity) > 0; };
    const bars = () => [...document.querySelectorAll('.v7 *')].filter(e => { const p = getComputedStyle(e).position; return (p === 'fixed' || p === 'sticky') && shown(e)
      && !e.matches('[aria-live], [role=status], [role=alert]') && (!dialog || (dialog.contains(e) && e !== dialog)) /* a sheet sits above the page's bars */ && !e.parentElement.closest('[data-bar]'); });
    const content = () => [...(dialog ?? document).querySelectorAll('.v7 *, [role=dialog] *')].filter(e => shown(e) && !e.closest('[aria-hidden=true]')
      && (e.matches('button, a, input, textarea, [role=checkbox]') || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())));
    const out = [];
    for (const end of ['top', 'bottom']) {
      window.scrollTo(0, end === 'top' ? 0 : document.documentElement.scrollHeight); await frame();
      const bs = bars(); bs.forEach(b => b.dataset.bar = ''); 
      const H = innerHeight, rects = bs.map(b => ({ b, r: b.getBoundingClientRect() })).filter(({ r }) => end === 'top' ? r.top < H / 2 && r.bottom < H / 2 + 1 : r.bottom > H / 2 && r.top > H / 2 - 1);
      for (const el of content()) { if (bs.some(b => b.contains(el))) continue; const q = el.getBoundingClientRect();
        for (const { b, r } of rects) if (Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2 && Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2) { out.push(end + ': "' + (el.innerText || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30) + '" under ' + (b.getAttribute('aria-label') || b.className.slice(0, 30))); break; } }
      bs.forEach(b => delete b.dataset.bar);
    }
    window.scrollTo(0, 0); return out; })()`);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  check(`${name}: 390×664 bars cover nothing`, Array.isArray(covered) && !covered.length, { covered: covered?.slice(0, 3) });
  await sleep(120);
  await shot(name);
};

// Contrast from pixels (as tests/arc/a11y-check.mjs): the text box captured with and without its text; under the glyphs
// (pixels that differ) the worst 2% of the background against the text colour must reach 4.5:1 (3:1 large text)
const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
async function pixelContrast(selectors) {
  const boxes = await ev(`(() => ${JSON.stringify(selectors)}.map(sel => { const el = document.querySelector(sel); const dlg = [...document.querySelectorAll('[role=dialog]')].at(-1); if (!el || !el.innerText.trim() || el.closest('[disabled], [aria-disabled=true]') || (dlg && !dlg.contains(el))) return null; /* inactive controls are exempt (1.4.3); with a sheet open, only the sheet is seen */
    const cs = getComputedStyle(el), g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d'); g.fillStyle = cs.color; g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data, px = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700;
    return { sel, text: el.innerText.trim().slice(0, 40), color: [d[0], d[1], d[2], d[3] / 255], opacity: [...function* () { for (let e = el; e; e = e.parentElement) yield Number(getComputedStyle(e).opacity); }()].reduce((a, b) => a * b, 1),
      large: px >= 24 || (bold && px >= 18.66) }; }).filter(Boolean))()`);
  if (!Array.isArray(boxes)) return null;
  const out = [];
  for (const b of boxes) {
    const sel = JSON.stringify(b.sel);
    await ev(`document.querySelector(${sel}).scrollIntoView({ block: 'center', inline: 'center' })`);
    await sleep(250); // a snapping row (people near your question) settles after the scroll
    // …and may still be moving: wait until the box stops, or the two captures differ by the move, not the glyphs (a name at the
    // end of the people row measured 1:1 once the first Home was whole)
    for (let k = 0, last = ''; k < 12; k++) { const at = await ev(`JSON.stringify(document.querySelector(${sel}).getBoundingClientRect())`); if (at === last) break; last = at; await sleep(100); }
    const r = await ev(`(() => { const el = document.querySelector(${sel}); const q = el.getBoundingClientRect();
      return { x: q.x + scrollX, y: q.y + scrollY, w: q.width, h: q.height, off: q.right <= 0 || q.left >= innerWidth || q.bottom <= 0 || q.top >= innerHeight }; })()`);
    if (!r || r.w < 2 || r.h < 2) continue;
    await sleep(80);
    const clip = { x: r.x, y: r.y, width: r.w, height: r.h, scale: 1 };
    const withText = (await send('Page.captureScreenshot', { format: 'png', clip })).result.data;
    await ev(`(() => { document.querySelector(${sel}).dataset.a11yHide = '1';
      if (!document.getElementById('a11y-hide')) document.head.insertAdjacentHTML('beforeend', '<style id=a11y-hide>[data-a11y-hide], [data-a11y-hide] * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important }</style>'); return true; })()`);
    await sleep(80);
    const without = (await send('Page.captureScreenshot', { format: 'png', clip })).result.data;
    await ev(`(() => { delete document.querySelector(${sel}).dataset.a11yHide; return true; })()`);
    const bg = await ev(`Promise.all([${JSON.stringify(withText)}, ${JSON.stringify(without)}].map(d => new Promise(res => { const im = new Image();
      im.onload = () => { const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }); const g = c.getContext('2d'); g.drawImage(im, 0, 0); res(g.getImageData(0, 0, c.width, c.height).data); };
      im.src = 'data:image/png;base64,' + d; }))).then(([a, z]) => { const out = []; for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - z[i]) + Math.abs(a[i + 1] - z[i + 1]) + Math.abs(a[i + 2] - z[i + 2]) > 60) out.push([z[i], z[i + 1], z[i + 2]]); return out; })`);
    if (!bg?.length) { out.push({ text: b.text, ratio: r.off ? null : 0, need: r.off ? 0 : b.large ? 3 : 4.5 }); continue; } // off screen: not measured; on screen with no visible glyph: fails
    const [cr, cg, cb, ca = 1] = b.color, alpha = ca * b.opacity;
    const ratios = bg.map(p => ratio([cr, cg, cb].map((c, k) => c * alpha + p[k] * (1 - alpha)), p)).sort((p, q) => p - q);
    out.push({ text: b.text, ratio: Math.round(ratios[Math.floor(ratios.length * 0.02)] * 100) / 100, need: b.large ? 3 : 4.5 }); // worst 2%
  }
  await ev('window.scrollTo(0, 0)');
  return out;
}

try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Page.navigate', { url: `${BASE}#/v7/` });

  // 01 → tour → 05
  check('01 Welcome', await has('Bring one question'), { hash: await route() });
  await layout('01');
  // Privacy from the credit line (사용자 12/04): what stays, what is sent, what is public, what ARC never does
  await press('Privacy'); check('Privacy opens from the credit line', await has('Stays on this phone', 4000) && await has('Sent, not kept') && await has('Never'));
  await layout('privacy');
  await send('Page.navigate', { url: `${BASE}#/v7/home` });
  check('24 Home with no question opens Welcome', await waitFor(`location.hash === '#/v7/welcome'`, 5000) != null && await has('Bring one question'));
  await send('Page.navigate', { url: `${BASE}#/v7/mychi` });
  check('28 empty My CHI', await has('Nothing in your day on'));
  await layout('28');
  await send('Page.navigate', { url: `${BASE}#/v7/find` });
  check('06 find your paper', await has('Find your paper'));
  await type('input', 'Kim');
  await layout('06');
  await send('Page.navigate', { url: `${BASE}#/v7/welcome` });
  await has('Bring one question');
  // 01 → Search without a question (V13 fresh judge)
  await press('Browse the programme'); check('01 Browse the programme opens Search', await has('Browse neighbourhoods'));
  await send('Page.navigate', { url: `${BASE}#/v7/welcome` });
  await has('Bring one question');
  // 02 guide (사용자 12/03): contents → How ARC works (10 pages) → Back to guides → CHI 101 (6 pages) → 05
  await press('Two short guides'); check('02 guide contents', await has('Get the most out of CHI'));
  await layout('02');
  await press('How ARC works'); check('02a How ARC works 1', await has('Start with one question.'));
  await layout('02a');
  for (let k = 0; k < 9; k++) await press('Continue');
  check('02a last page', await has('Ask your first question'));
  await press('Back to guides'); await has('Get the most out of CHI'); // with motion the swap waits for a frame of the view transition
  await press('CHI 101'); check('02b CHI 101 1', await has('The biggest week in HCI'));
  await layout('02b');
  for (let k = 0; k < 5; k++) await press('Continue');
  await press('Ask your first question'); check('05 ask', await has('What do you want to explore at CHI?'));
  // after a move focus lands on the new screen: on Ask, its field (V13 fresh judge: it stayed on <body>)
  check('05 focus is in the question field', await waitFor(`document.activeElement?.tagName === 'TEXTAREA'`, 3000) != null, { on: await ev('document.activeElement?.tagName') });
  await layout('05');
  check('05 grey Next says why', await has('Type a word or question to continue'));
  await type('textarea', 'Do AI explanations increase user trust?');
  await press('Next'); check('09 when', await has('When are you at CHI?'));
  await layout('09');
  // All week is the one lit chip at first; a day turns it off; All week turns every day back on (사용자 결정 12/02)
  const lit = () => ev(`[...document.querySelectorAll('main [aria-pressed=true]')].map(b => b.innerText.replace('✓', '').trim()).join(',')`);
  const lit0 = await lit(); await press('Tue'); const lit1 = await lit(); await press('All week'); const lit2 = await lit();
  check('09 All week, then one day, then All week again', lit0.startsWith('All week') && !lit0.includes('Tue') && lit1.startsWith('Tue') && !lit1.includes('All week') && lit2 === lit0, { lit0, lit1, lit2 });
  await settle(); await pressNow('Make my mixes'); await pressNow('Make my mixes'); // a quick second tap (V12 P2-23)
  check('10 building (or already past it)', await waitFor(`/making your mixes|your neighbourhood/i.test(document.body.innerText)`) != null);
  check('11 neighbourhood', await waitFor(`document.body.innerText.includes('Your neighbourhood') || /neighbourhood/i.test(document.body.innerText)`, 60000) != null);
  await layout('11');
  await press('See my mixes');
  check('13 home: mixes', await waitFor(`document.body.innerText.includes('Made for your question')`, 30000) != null);
  await waitFor(`!document.body.innerText.includes('Reading CHI talks')`, 15000);
  const sameQ = await ev(`new Promise(r => { const o = indexedDB.open('arc'); o.onsuccess = () => { const g = o.result.transaction('arcs').objectStore('arcs').getAll();
    g.onsuccess = () => r(g.result.filter(a => a.query === 'Do AI explanations increase user trust?').length); }; o.onerror = () => r(-1); })`);
  check('10 two quick taps on Make my mixes make one question', sameQ === 1, { sameQ });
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
  const opened = await ev(`(() => { const t = [...document.querySelectorAll('button')].find(b => /CLOSEST|Closest/.test(b.innerText) && b.getBoundingClientRect().height > 150); if (!t) return false; t.click(); return true; })()`);
  check('15 mix opens from its tile', opened && await has('Not useful?'));
  await layout('15');
  check('15 rows carry no angle tag inside their own mix', await ev(`document.querySelectorAll('main .t-label-tag').length`) === 0);
  const firstTitle = await ev(`document.querySelector('main button .t-title-row')?.innerText`);
  const swapped = await press(`More for ${firstTitle}`) && await has('Not relevant', 3000) && await press('Not relevant'); // ⋯ only holds what a row cannot: Not relevant (사용자 12/03)
  check('15c ⋯ swaps with Undo', swapped && await waitFor(`/Swapped for the next best talk|Removed from this mix/.test(document.body.innerText)`) != null);
  await press('Undo');
  check('15c Undo puts it back', await waitFor(`document.body.innerText.includes(${JSON.stringify(firstTitle ?? '')})`) != null);
  // ← on a row is the same Not relevant, with Undo (사용자 12/03 B)
  check('15c swipe left swaps it', await swipeRow(-170, firstTitle) && await waitFor(`/Swapped for the next best talk|Removed from this mix/.test(document.body.innerText)`, 5000) != null);
  await press('Undo');
  check('15c and Undo after the swipe puts it back', await waitFor(`document.body.innerText.includes(${JSON.stringify(firstTitle ?? '')})`) != null);

  // 16 talk: save and add to my day
  await ev(`document.querySelector('main button .t-title-row')?.closest('button')?.click()`);
  check('16 talk', await has('Why it’s here') || await has('From the abstract') || await has('Questions for the authors'));
  check('16 focus is on the talk title', await waitFor(`document.activeElement?.tagName === 'H1'`, 3000) != null, { on: await ev('document.activeElement?.tagName') });
  await waitFor(`!document.querySelector('[aria-busy=true]')`, 20000); // Claude's explanation still streaming moves the page under the pixel check
  await layout('16');
  // Add to my day / Save pinned at the bottom, sitting on top of the mini player and tab bar, never over them
  const bar = await ev(`(() => { const b = [...document.querySelectorAll('main button')].find(x => /Add to my day|Added to my day/.test(x.innerText))?.parentElement;
    const c = document.querySelector('.v7-chrome'); if (!b || !c) return null; const r = b.getBoundingClientRect(), q = c.getBoundingClientRect();
    return { sticky: getComputedStyle(b).position, gap: Math.round(q.top - r.bottom) }; })()`);
  check('16 actions pinned above the mini player', bar?.sticky === 'sticky' && bar.gap >= -1 && bar.gap <= 1, bar ?? {});
  await press('Add to my day'); check('16 added to my day', await has('Added to my day'));
  await press('Save'); check('16 saved', await has('Saved'));

  // tabs
  await press('My CHI'); check('27 My CHI lists the talk', await waitFor(`location.hash.includes('/mychi') && document.querySelector('main')?.getAttribute('aria-label') === 'My CHI'`, 5000) != null && await has('Up next', 4000) && (await text()).includes('Saved'));
  await layout('27');
  await press('Search'); check('25 search', await has('Search every CHI talk'));
  await type('input', 'trust'); check('26 results', await waitFor(`document.querySelectorAll('main .t-title-row').length > 0`) != null);
  await layout('26');
  // one box for everything (사용자 12/03): a person, an institution by its short name, then + makes My picks on Home
  check('26 talks section', await waitFor(`/Talks/.test(document.querySelector('main').innerText)`, 8000) != null);
  await type('input', 'lee'); check('26 people by name', await waitFor(`/People/.test(document.querySelector('main').innerText) && !!document.querySelector('main button[class*="border-b"]')`, 8000) != null);
  await type('input', 'kaist'); check('26 an institution by its short name', await waitFor(`/Institutions/.test(document.querySelector('main').innerText) && /Korea Advanced Institute/i.test(document.querySelector('main').innerText)`, 8000) != null);
  await type('input', 'trust');
  // a search row: + Add = My picks, ♡ = Saved, a tap opens the talk, no ⋯ (사용자 12/03 「통합 검색에서는 ADD를 MyPicks로 … SAVE는 하트」)
  const addSel = `[...document.querySelectorAll('main button[aria-pressed] .sr-only')].find(e => /My picks/.test(e.innerText))?.parentElement`;
  await waitFor(`!!${addSel}`, 8000);
  check('26 search rows show one button: ＋', await ev(`(() => { const r = document.querySelector('main [class*="touch-action"]'); return !!r && [...r.querySelectorAll(':scope > button')].filter(b => getComputedStyle(b).position !== 'absolute' && b.getBoundingClientRect().width > 2).length === 2; })()`));
  // ＋ asks which ARC: a checkbox per ARC, as All ARCs in My CHI (사용자 12/03)
  await ev(`${addSel}.click()`);
  check('26 ＋ asks which ARC', await waitFor(`!!document.querySelector('[role=dialog][aria-label="Add to My picks"] input[type=checkbox]')`, 3000) != null);
  await layout('26-pick');
  await ev(`document.querySelector('[role=dialog][aria-label="Add to My picks"] input[type=checkbox]').click()`);
  check('26 a ticked ARC gets it in My picks', await has('Added to My picks', 4000) && await ev(`document.querySelector('[role=dialog][aria-label="Add to My picks"] input[type=checkbox]').checked`));
  await press('Done'); await sleep(400);
  check('26 the row reads ✓ after', await waitFor(`[...document.querySelectorAll('main button[aria-pressed=true] .sr-only')].some(e => /My picks/.test(e.innerText) && /^Added/.test(e.innerText))`, 3000) != null);
  // the toast's View opens that question's My picks (사용자 12/03 「MYPicks가 어디에 추가 되는지 모르겠어」), Back returns to the results
  await pressNow('View');
  check('26 toast View opens My picks', await waitFor(`location.hash.includes('/mix/') && location.hash.endsWith('/P')`, 4000) != null && await waitFor(`document.querySelector('main')?.getAttribute('aria-label') === 'Yours: My picks'`, 4000) != null);
  await ev('history.back()'); await waitFor(`!!${addSel}`, 8000);
  // → saves (no heart button on the row any more), hold opens the menu (사용자 12/03 B)
  check('26 swipe right saves it', await swipeRow(170) && await has('Saved for later', 4000) && await has('♥ Saved', 3000));
  check('26 hold opens the talk menu', await holdRow() && await waitFor(`!!document.querySelector('[role=dialog][aria-label="Talk options"]')`, 3000) != null && await has('’s My picks', 2000) || await has('Remove from My picks', 1)); // "Add to a question’s My picks" (V12 P1-6)
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`); await sleep(400);
  // Back to the search keeps the results and where you were (사용자 12/03 「다시 백하면 스크롤이 초기화」)
  await ev('window.scrollTo(0, 700)'); await sleep(300);
  const sy0 = await ev('scrollY');
  await ev(`[...document.querySelectorAll('main .t-title-row')][6]?.closest('button, a')?.click()`);
  await waitFor(`location.hash.includes('/talk/')`, 5000);
  await ev('history.back()');
  await waitFor(`location.hash.endsWith('/search')`, 5000); await sleep(1200);
  const sy1 = await ev('scrollY');
  check('25 search → talk → Back keeps the results and the scroll', sy0 > 300 && Math.abs(sy1 - sy0) < 8 && (await text()).includes('Talks'), { sy0, sy1 });
  await press('Home'); await has('Made for your question');
  check('13 My picks folder leads the mixes', await waitFor(`[...document.querySelectorAll('main .grid-cols-2')].some(g => g.innerText.trim().toLowerCase().startsWith('yours'))`, 6000) != null);
  // ＋ outside Search is your day, at once (사용자 12/04 「+ 하면 당연히 MYCHI로」); only Search's folder button asks for a question
  const plusDay = await ev(`(() => { const b = [...document.querySelectorAll('main button[aria-pressed=false] .sr-only')].find(e => /^Add to My CHI/.test(e.innerText))?.parentElement; if (!b) return false; b.click(); return true; })()`);
  check('13 ＋ on a Home row adds to My CHI', plusDay && await has('Added to My CHI', 4000) && !(await ev(`!!document.querySelector('[role=dialog][aria-label="Add to My picks"]')`)));

  // 17 share → 18 QR, then the link opens 20 → 21
  await press('Share'); check('17 share sheet', await has('The link shows your question and talks'));
  // one bar: Home's and the share preview's shares of agree / depends / new angle are the same (사용자 12/03)
  const bars = await ev(`(() => { const share = el => { const m = {}; let t = 0; el.forEach(x => { const g = Number(x.style.flexGrow) || 0; m[x.dataset.bar] = g; t += g; }); return Object.fromEntries(Object.entries(m).filter(([, g]) => g).map(([k, g]) => [k, Math.round(g / t * 100)])); };
    const home = share([...document.querySelectorAll('section[aria-label="How CHI talks relate to your question"] [data-bar]')]), sheet = share([...document.querySelectorAll('[role=dialog] [data-bar]')]);
    const map = { agree: 'S', depends: 'T', angle: 'R', wild: 'W', pick: 'P' }; return { home: Object.fromEntries(Object.entries(home).map(([k, v]) => [map[k], v])), sheet }; })()`);
  check('17 share bar = Home bar', bars && Object.keys(bars.sheet).length > 0 && JSON.stringify(Object.entries(bars.home).sort()) === JSON.stringify(Object.entries(bars.sheet).sort()), bars);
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
    // Home + New → "Open a link someone sent", and a pasted link opens in this tab (사용자 12/03; D1: Got a link? card removed)
    await send('Page.navigate', { url: `${BASE}#/v7/home` }); await has('Made for your question', 8000);
    await press('New question or link'); await press('Open a link someone sent');
    check('27 + New has Open a link someone sent with Paste link', await has('Paste link', 3000));
    await press('Type or paste it yourself');
    await type('[role=dialog] input', link);
    await press('Open here');
    check('27 a pasted link opens the shared question in this tab', await waitFor(`location.hash.includes('/v7/r/')`, 4000) != null && await has('shared a question', 6000));
    check('20 shows the CHI days of the shared question', await waitFor(`!!document.querySelector('[aria-label="Days at CHI"]')`, 4000) != null);
    if (await has('Add to my questions', 3000)) {
      await press('Add to my questions');
      check('20 Add lands on My CHI with it marked', await waitFor(`location.hash.includes('/v7/mychi')`, 8000) != null && await has('Just added', 4000));
      await send('Page.navigate', { url: `${BASE}#/v7/home` });
      check('10 the friend question sits in the chip row, marked friend', await waitFor(`[...document.querySelectorAll('[aria-label="Your questions"] button')].some(b => /friend$/.test(b.innerText.trim()))`, 6000) != null);
    }
    await send('Page.navigate', { url: `${BASE}#/v7/r/${link.split('/s/')[1]}` });
    check('20 the same link again says Already in your questions', await has('Already in your questions', 8000));
  }

  // D1 (사용자 결정 12/03): Home = the question, By mix | By day; My CHI = Today / This week / After CHI
  await send('Page.navigate', { url: `${BASE}#/v7/home` });
  await has('Made for your question', 8000); // Home drawn (with motion on, the move from the received screen is still animating)
  check('13 Home has no time segments (they moved to My CHI)', !(await ev(`!![...document.querySelectorAll('main [role=radio], main button')].find(b => b.innerText.trim() === 'This week')`)));
  await press('By day');
  check('23 By day shows the five days of this question', await waitFor(`!!document.querySelector('[aria-label="Days of CHI for this question"]')`) != null && await has('in your day · ○ suggested'));
  await layout('23');
  // two first talks of parallel paper sessions in different rooms (from data/build) go into your day: they overlap for real
  const pair = (() => {
    const ses = JSON.parse(readFileSync(new URL('../../data/build/chi2026/sessions.json', import.meta.url), 'utf8')).filter(x => x.type === 'Paper' && x.timing === 'talks' && x.contentKeys?.length);
    for (const x of ses) { const y = ses.find(z => z !== x && z.start === x.start && z.roomKey !== x.roomKey); if (y) return [x.contentKeys[0], y.contentKeys[0]]; }
    return null;
  })();
  await ev(`(() => { const d = JSON.parse(localStorage.getItem('arc.device')); d.v7.day = [...new Set([...d.v7.day, ...${JSON.stringify(pair ?? [])}])]; localStorage.setItem('arc.device', JSON.stringify(d)); })()`);
  await send('Page.reload'); await has('Made for your question', 8000);
  const dayIdx = await ev(`(() => { const b = [...document.querySelectorAll('[aria-label="Days of CHI for this question"] button')]; const i = b.findIndex(x => x.innerText.includes('⚠')); b[i]?.click(); return i; })()`);
  const clash = !!pair && dayIdx >= 0 && await waitFor(`!!document.querySelector('[aria-label="Choose one talk"]')`, 3000) != null;
  check('23 two added talks that overlap ask to choose one', clash);
  if (clash) {
    await layout('23-choose');
    const before = await ev(`JSON.parse(localStorage.getItem('arc.device')).v7.saved.length`);
    await ev(`[...document.querySelectorAll('[aria-label="Choose one talk"] button')].find(b => b.innerText.startsWith('Keep'))?.click()`);
    check('23 Keep: toast says the other moved to Saved', await has('The other talk moved to Saved', 3000));
    const after = await ev(`JSON.parse(localStorage.getItem('arc.device')).v7.saved.length`);
    check('23 Keep: the other talk is in Saved', after === before + 1, { before, after });
    await press('Undo');
    check('23 Undo: the choice comes back and Saved is as before', await waitFor(`!!document.querySelector('[aria-label="Choose one talk"]') && JSON.parse(localStorage.getItem('arc.device')).v7.saved.length === ${before}`, 3000) != null);
  }
  await press('By mix'); await has('Made for your question');
  // My CHI: This week, hide every question → overlaps still show (사용자 결정 「Overlaps are always checked across every question.」)
  await send('Page.navigate', { url: `${BASE}#/v7/mychi` });
  await waitFor(`document.querySelector('main h1')?.innerText === 'My CHI'`, 6000);
  // another paper of yours (planted): "Your papers N ›" beside "♡ Saved N ›" opens After CHI at that list
  await ev(`(() => { const d = JSON.parse(localStorage.getItem('arc.device')); d.v7.mine = [...new Set([...(d.v7.mine ?? []), ${JSON.stringify(pair?.[1] ?? '')}])]; localStorage.setItem('arc.device', JSON.stringify(d)); })()`);
  await send('Page.reload'); await waitFor(`document.querySelector('main h1')?.innerText === 'My CHI'`, 6000);
  await press('This week'); check('23 My CHI this week', await has('across', 4000) && await has('♡ Saved', 1000) && await has('Your papers 1', 1000));
  await layout('27-week');
  await press('Your papers 1');
  check('27 Your papers › opens After CHI at Your other papers', await waitFor(`(() => { const h = document.getElementById('papers'); if (!h) return false; const r = h.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; })()`, 3000) != null);
  await ev(`(() => { const d = JSON.parse(localStorage.getItem('arc.device')); d.v7.mine = d.v7.mine.filter(k => k !== ${JSON.stringify(pair?.[1] ?? '')}); localStorage.setItem('arc.device', JSON.stringify(d)); })()`);
  await send('Page.reload'); await waitFor(`document.querySelector('main h1')?.innerText === 'My CHI'`, 6000);
  await press('This week'); await has('across', 4000);
  if (clash) {
    await ev(`[...document.querySelectorAll('[aria-label="Days of CHI in your day"] button')].find(b => b.innerText.includes('⚠'))?.click()`);
    await ev(`[...document.querySelectorAll('main button')].find(b => /questions$/.test(b.innerText.trim()))?.click()`); await sleep(400); // "All questions" / "1 of 2 questions" (사용자 12/03)
    await ev(`document.querySelectorAll('[role=dialog] input[type=checkbox]').forEach(c => c.checked && c.click())`);
    check('27 questions sheet says overlaps are always checked', await has('Overlaps are always checked across all of them.'));
    await ev(`document.querySelector('button.v7-scrim')?.click()`); await sleep(500);
    check('27 hidden questions still show their overlap', await waitFor(`!!document.querySelector('[aria-label="Choose one talk"]')`, 3000) != null);
    await ev(`[...document.querySelectorAll('main button')].find(b => /questions$/.test(b.innerText.trim()))?.click()`); await sleep(400); // "All questions" / "1 of 2 questions" (사용자 12/03)
    await ev(`document.querySelectorAll('[role=dialog] input[type=checkbox]').forEach(c => !c.checked && c.click())`);
    await ev(`document.querySelector('button.v7-scrim')?.click()`); await sleep(500);
  }
  await press('After CHI');
  check('37 after CHI: explored, Heard, Saved, Asked at talks in that order', await has('What you explored', 3000) && await ev(`(() => { const h = [...document.querySelectorAll('main h2')].map(x => x.innerText); const i = ['What you explored', 'Heard', 'Saved', 'Asked at talks'].map(t => h.indexOf(t)); return i.every((x, j) => x >= 0 && (j === 0 || x > i[j - 1])); })()`));
  check('37 number cards: all four, 0s too', await has('explored') && await ev(`document.querySelectorAll('main b.tabular-nums').length`) === 4);
  check('37 Heard and Saved rows have no + Add', await ev(`![...document.querySelectorAll('main button[aria-pressed] .sr-only')].some(e => /your day/.test(e.innerText))`));
  await layout('37');
  await send('Page.navigate', { url: `${BASE}#/v7/home` }); await has('Made for your question');
  check('13 + New is on Home', await waitFor(`!!document.querySelector('main button[aria-label="New question or link"]')`, 4000) != null);
  const askedQ = await ev(`document.querySelector('section[aria-label="How CHI talks relate to your question"] .font-semibold')?.innerText`);
  await press('Question options'); await has('Delete this question', 3000);
  await press('Delete this question');
  // the last question asks first: deleting it starts ARC over (사용자 12/04); Keep it leaves everything as it was
  check('13 the last question asks before it goes', await has('This is your last question', 4000) && await has('Delete and start over', 1000));
  await press('Keep it');
  check('13 Keep it keeps the question', !!askedQ && await has(askedQ, 6000), { askedQ });
  // the rest of the screens, each opened on its own (state from the run above)
  const talkKey = await ev(`JSON.parse(localStorage.getItem('arc.device')).v7.day[0] ?? null`);
  const enc = encodeURIComponent(talkKey ?? '');
  for (const [name, hash, want, then] of [
    ['31', `#/v7/talk/${enc}/ask`, 'Ask the authors'],
    ['32', `#/v7/talk/${enc}/find`, 'Hold your phone up'],
    ['34', `#/v7/talk/${enc}/translate`, 'Live translation'],
    ['36', `#/v7/present/${enc}`, 'Questions for the authors'], // 36 hidden: an old presenter link opens the talk
    ['08', `#/v7/confirm/${enc}`, 'Your paper'],
    ['15b', `#/v7/home`, 'Made for your question', async () => {
      await ev(`[...document.querySelectorAll('main button')].find(b => /CLOSEST|Closest/.test(b.innerText) && b.getBoundingClientRect().height > 150)?.click()`);
      await has('Not useful?'); await press('+ Add talks'); return (await waitFor(`!!document.querySelector('[role=dialog] input')`)) != null; }],
    ['19', `#/v7/home`, 'Made for your question', async () => { await press('Share'); await has('The link shows'); return has('How it looks in a chat'); }],
  ]) {
    await send('Page.navigate', { url: `${BASE}${hash}` });
    let ok = await has(want);
    if (ok && then) ok = await then();
    check(`${name} opens`, ok);
    if (ok) await layout(name);
  }
  // 31 → 16 Q&A (사용자 12/02 「질문 등록할때도 한번 튕기는 … delete … 모두」): the posted question is on 16 with no
  // "Loading questions…" step, Delete hides it at once with Undo (no confirm()), Report asks in the app's sheet
  if (talkKey) {
    // a text of its own each run: a question left by an older run (same text, another phone's token) must not pass for this one
    const QT = `Does this hold for older adults too? (check ${Date.now().toString(36)})`;
    await send('Page.navigate', { url: `${BASE}#/v7/talk/${enc}/ask` });
    await has('Ask the authors');
    await type('main textarea', QT); await press('Post');
    let sawLoading = false;
    const t0 = Date.now(); while (Date.now() - t0 < 4000) { const s = await text(); if (/Loading questions/.test(s)) sawLoading = true; if (s.includes(QT) && /Questions for the authors/i.test(s)) break; await sleep(40); }
    check('31 → 16: posted question shows at once, no loading step', !sawLoading && await has(QT, 1000), { sawLoading });
    await ev(`window.__confirmed = 0; window.confirm = () => (window.__confirmed++, false); true`);
    await press('Delete');
    const gone = await waitFor(`!document.querySelector('main').innerText.includes(${JSON.stringify(QT)})`, 1500) != null;
    const undo = await waitFor(`[...document.querySelectorAll('button')].some(b => b.innerText.trim() === 'Undo')`, 1500) != null;
    await pressNow('Undo');
    const back = await has(QT, 1500);
    check('16 Delete: gone at once, Undo brings it back, no browser confirm', gone && undo && back && await ev('window.__confirmed') === 0, { gone, undo, back });
    // leave nothing behind (with --url this is the real Q&A store): delete for good and let the 4.5 s Undo run out
    await press('Delete'); await sleep(5500);
    await send('Page.reload'); await has('Questions for the authors');
    check('16 Delete: the server delete runs after the Undo time', !(await has(QT, 2500)));
    await send('Page.navigate', { url: `${BASE}#/v7/mychi` }); await waitFor(`document.querySelector('main h1')?.innerText === 'My CHI'`, 6000);
    await press('After CHI');
    check('37 Asked at talks lists the question with its state', await has('asked at talks', 3000) && await has(QT, 2000) && /Waiting|Talk ended/.test(await text()) && !/✓ Answered/.test(await text()));
  }
  // 13 first Home: a skeleton until every part is in, then the whole page at once (사용자 12/04 「스켈레톤 UI 있다가 데이터 다 오면」)
  {
    const arcId = await ev(`JSON.parse(localStorage.getItem('arc.device')).v7?.current ?? null`);
    if (arcId) {
      await ev(`sessionStorage.setItem('v7.reveal', ${JSON.stringify(arcId)})`);
      await send('Page.navigate', { url: `${BASE}#/v7/home` });
      const sk = await waitFor(`!!document.querySelector('main [aria-busy=true]') && !document.querySelector('section[aria-label="How CHI talks relate to your question"]')`, 5000);
      const whole = await waitFor(`!document.querySelector('main [aria-busy=true]') && ['How CHI talks relate to your question', 'Meet and ask'].every(l => document.querySelector('section[aria-label="' + l + '"]')) && document.querySelectorAll('main button.v7-press').length >= 3`, 9000);
      check('13 first Home: skeleton, then card, people and tiles together', sk != null && whole != null, { sk, whole });
    }
  }
  // Another question? opens 05 empty (it used to keep the last question in the box)
  await send('Page.navigate', { url: `${BASE}#/v7/home` });
  await has('Made for your question');
  await press('New question or link'); await press('Ask a new question');
  check('+ New → Ask a new question opens an empty box', await has('What do you want to explore at CHI?') && await waitFor(`document.querySelector('main textarea')?.value === ''`, 3000) != null);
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
  // a topic's question: the question's own bar, a confirm sheet before it is added, and "already have" after (사용자 12/03)
  const rowSel = `document.querySelector('section[aria-label="Your topic"] .divide-y > button')`;
  await waitFor(`!!${rowSel}`, 30000);
  check('13b topic question rows use the question bar', await ev(`${rowSel}.querySelectorAll('.v7-dist [data-bar]').length`) === 5);
  const tq = await ev(`${rowSel}.querySelector('.t-label-small').innerText`);
  await ev(`${rowSel}.click()`);
  check('13b tap asks first', await has('Use this as your research question?', 4000));
  await layout('13b-ask');
  await press('Add as my question'); check('13b added as a question', await has('Added as your question', 6000));
  await press('Accessibility'); await waitFor(`!!${rowSel}`, 30000);
  await ev(`[...document.querySelectorAll('section[aria-label="Your topic"] .divide-y > button')].find(b => b.innerText.startsWith(${JSON.stringify(tq ?? '')}))?.click()`);
  check('13b the same question again is not added', await has('You already have this question', 4000));
  await press('Close');
  await send('Page.navigate', { url: `${BASE}#/v7/ask` }); await has('What do you want to explore at CHI?');
  await type('textarea', 'Accessibility'); await press('Explore');
  check('05 the same topic again says you have it', await has('You already have this question', 4000));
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
if (mirror) console.log(`model mirror: ${mirror.fromDisk} files from disk, ${mirror.fetched} fetched${mirror.whyBlocked != null ? `, /api/why answered off ${mirror.whyBlocked}×` : ''}`);
console.log(fails.length ? `v7-check: ${fails.length} of ${Object.keys(out).length} failed` : `v7-check: ${Object.keys(out).length}/${Object.keys(out).length}`);
process.exit(fails.length ? 1 : 0);
