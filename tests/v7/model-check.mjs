// When the on-device engine is downloaded (V13 PR B: it was 27 MB on Welcome, before any tap). Needs the ondevice build:
//   VITE_ENGINE=ondevice npm run build && MODEL_URL=… MODEL_SHA256=… node app/scripts/fetch-model.mjs
//   node tests/v7/model-check.mjs
// Welcome and an opened link fetch none of /model/; Ask starts it; Building says "about N MB" (model.json's wire);
// offline: after Ask was reached once online a question still builds, after Welcome only it asks for a connection.
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { startServer, reporter, sleep } from '../qa/cdp.mjs';

const manifest = new URL('../../dist/model.json', import.meta.url);
if (!existsSync(manifest)) { console.log('model: no dist/model.json (mock build), skipped'); process.exit(0); }
const mb = Math.round(JSON.parse(readFileSync(manifest, 'utf8')).wire / 1048576);
const R = reporter('model');
const server = await startServer(4397);
const base = server.base.replace(/\/$/, '');
// a v2 link with no quote places (the receiver's engine would find them)
const LINK = '2.chi2026.ai.S4s44S4rijS4r9hS4xkkR4xm4R4sehR4rinT4rgnT4s6lW4re5W4rkeW4rnz.V2h5IGRvIHBlb3BsZSBvdmVyLXJlbHkgb24gQUkgcmVjb21tZW5kYXRpb25zPw.11p812i';
const Q = 'How do AI explanations affect user trust?';
let b, code = 1;
const fresh = async () => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await ctx.route('**/api/qa**', r => (r.request().method() === 'GET' ? r.continue() : r.abort()));
  const seen = []; ctx.on('request', r => { if (new URL(r.url()).pathname.startsWith('/model/')) seen.push(r.url()); });
  return { ctx, p: await ctx.newPage(), seen };
};
const text = (p, re, ms = 60000) => p.waitForFunction(([s, f]) => new RegExp(s, f).test(document.body.innerText), [re.source, re.flags], { timeout: ms }).then(() => true, () => false);
const ask = async p => {
  await p.waitForSelector('main textarea'); await p.locator('main textarea').fill(Q); await sleep(400);
  await p.locator('[data-v7-button]').filter({ hasText: /^(Next|Explore)/ }).first().click();
  await text(p, /When are you at CHI|Making your mixes|Setting up ARC/, 20000);
  if (await p.evaluate(() => /When are you at CHI/.test(document.body.innerText))) await p.getByRole('button', { name: /Make my mixes/ }).first().click();
};
try {
  b = await chromium.launch();
  { // Welcome, 10 s, no tap
    const { ctx, p, seen } = await fresh();
    await p.goto(`${base}/#/v7/welcome`); await text(p, /Bring one question/); await sleep(10000);
    R.check('Welcome: no model file in 10 s', seen.length === 0, { requests: seen.length });
    await p.getByRole('button', { name: /Get started/ }).first().click(); await p.waitForSelector('main textarea');
    await p.waitForFunction(() => true); const t = Date.now(); while (!seen.length && Date.now() - t < 10000) await sleep(200);
    R.check('Ask: the model starts downloading', seen.length > 0, { requests: seen.length, ms: Date.now() - t });
    await ctx.close();
  }
  { // a shared link: the list and a talk, no model
    const { ctx, p, seen } = await fresh();
    await p.goto(`${base}/#/v7/r/${LINK}`);
    const shown = await text(p, /shared a question/i, 30000); await sleep(5000);
    await p.locator('main .t-title-row').first().click(); await text(p, /From the abstract|Why it.s here/, 10000); await sleep(3000);
    R.check('a shared link opens without the model', shown && seen.length === 0, { shown, requests: seen.length });
    await ctx.close();
  }
  { // Building while the model is slow: the size
    const { ctx, p } = await fresh();
    await ctx.route('**/model/**', async r => { await sleep(4000); await r.continue(); });
    await p.goto(`${base}/#/v7/ask`); await ask(p);
    const said = await text(p, new RegExp(`One time only, about ${mb} MB\\.`), 30000);
    R.check(`Building says "One time only, about ${mb} MB."`, said, { mb });
    await ctx.close();
  }
  { // offline after Welcome only: a question asks for a connection
    const { ctx, p } = await fresh();
    await p.goto(`${base}/#/v7/welcome`); await text(p, /Bring one question/); await sleep(4000);
    await p.reload(); await text(p, /Bring one question/); await sleep(2000); // the service worker now has the app
    await ctx.setOffline(true);
    await p.goto(`${base}/#/v7/ask`); await ask(p);
    const said = await text(p, /Connect to the internet to finish setting up ARC/, 45000);
    R.check('offline after Welcome only: asks for a connection', said);
    await ctx.close();
  }
  { // offline after Ask was reached online (twice: the worker keeps the model from its second fetch): a question builds
    const { ctx, p } = await fresh();
    for (let i = 0; i < 2; i++) { await p.goto(`${base}/#/v7/ask`); await p.waitForSelector('main textarea'); await sleep(i ? 15000 : 12000); if (!i) await p.reload(); }
    const cached = await p.evaluate(async () => (await caches.keys()).includes('arc-model-v1') ? (await (await caches.open('arc-model-v1')).keys()).length : 0);
    await ctx.setOffline(true);
    await p.goto(`${base}/#/v7/ask`); await ask(p);
    const built = await text(p, /See my mixes|Made for your question/, 90000);
    R.check('offline after Ask once online: a question builds', built, { cachedModelFiles: cached });
    await ctx.close();
  }
  code = R.done();
} catch (e) {
  console.error(`stopped: ${e.message.slice(0, 300)}`);
  R.check('ran to the end', false, { stopped: e.message.split('\n')[0].slice(0, 200) });
  R.done();
} finally { await b?.close(); server.stop(); process.exit(code); }
