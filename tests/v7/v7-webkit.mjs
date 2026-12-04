// ARC v7 in WebKit (Safari's engine) on an iPhone 14 (Playwright device, touch, reduced motion): real taps through
// 01 → 05 → 09 → 10 → 11 → 13 → 15 → 16 → My CHI → Search, and on each screen no sideways scroll at 390, 375 and 360 wide
// (also 664 tall: Safari with its toolbars), and button words on one line at 100% and 200% text. Safari draws Google Sans Flex a little wider than Chrome; this is where a
// label that fits in Chrome breaks. Needs once: npx playwright install webkit.
// npm run build && node tests/v7/v7-webkit.mjs [--motion]
import { readFileSync } from 'node:fs';
import { webkit, devices } from 'playwright';
import { startServer, reporter } from '../qa/cdp.mjs';
import { buttonsProbe } from '../qa/screens.mjs';

const R = reporter('v7-webkit');
const server = await startServer(4386);
let browser, code = 1;
const errors = []; // page errors, also reported when a step throws
try {
  browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 14'], reducedMotion: process.argv.includes('--motion') ? 'no-preference' : 'reduce', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  const text = (t, timeout = 30000) => page.waitForFunction(x => document.body.innerText.toLowerCase().includes(x.toLowerCase()), t, { timeout }).then(() => true, () => false);
  const tap = async name => { const b = page.getByRole('button', { name, exact: false }).first(); await b.scrollIntoViewIfNeeded(); await b.tap(); };
  const wide = async screen => {
    const bad = [];
    for (const [w, h] of [[390, 844], [375, 844], [360, 844], [390, 664]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) bad.push(`${w}×${h}: ${over}px ` + await page.evaluate(() => { const W = document.documentElement.clientWidth;
        return [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1 && (!e.parentElement || e.parentElement.getBoundingClientRect().right <= W + 1))
          .slice(0, 2).map(e => `${e.tagName}.${String(e.className).slice(0, 60)}`).join(' / '); }));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    R.check(`${screen}: no sideways scroll at 390/375/360`, !bad.length, bad.length ? { bad } : {});
    // button words on one line at 100% and 200% text (the old webkit check's rule, on v7's button parts)
    const b = await page.evaluate(buttonsProbe, '[data-v7-button]');
    R.check(`${screen}: ${b.checked} buttons on one line at 100% and 200% text`, !b.bad.length, b.bad.length ? { bad: b.bad.slice(0, 4) } : {});
  };

  await page.goto(`${server.base}#/v7/`);
  R.check('01 opens', await text('Bring one question'));
  await wide('01');
  // 02 guide by touch: contents, a chapter, Continue (swipe between pages is not checked here)
  await tap('Two short guides');
  R.check('02 guide by touch', await text('Get the most out of CHI'));
  await wide('02');
  await tap('How ARC works'); R.check('02a chapter', await text('Start with one question.'));
  await tap('Continue'); await wide('02a');
  await page.goto(`${server.base}#/v7/welcome`); await text('Bring one question');
  await tap('Get started');
  R.check('05 by touch', await text('What do you want to explore at CHI?'));
  await page.locator('main textarea').fill('Do AI explanations increase user trust?');
  await wide('05');
  await tap('Next');
  R.check('09 by touch', await text('When are you at CHI?'));
  await wide('09');
  await tap('Make my mixes');
  R.check('10 → 11', await text('See my mixes', 60000));
  await wide('11');
  await tap('See my mixes');
  R.check('13 mixes', await text('Made for your question') && await page.waitForFunction(() => !document.body.innerText.includes('Reading CHI talks'), null, { timeout: 15000 }).then(() => true, () => false));
  await wide('13');
  await page.locator('main button').filter({ hasText: /closest/i }).first().tap();
  R.check('15 mix by touch', await text('Not useful?'));
  await wide('15');
  await page.locator('main .t-title-row').first().tap();
  R.check('16 talk by touch', await text('Questions for the authors'));
  await wide('16');
  await tap('Add to my day');
  R.check('16 add to my day', await text('Added to my day'));
  await page.getByRole('link', { name: 'My CHI' }).tap();
  R.check('27 My CHI', await page.waitForFunction(() => document.querySelector('main')?.getAttribute('aria-label') === 'My CHI', null, { timeout: 8000 }).then(() => true, () => false) && await text('Up next'));
  await wide('27');
  await page.getByRole('link', { name: 'Search' }).tap();
  await page.locator('main input').fill('trust');
  R.check('26 search results', await page.waitForFunction(() => document.querySelectorAll('main .t-title-row').length > 0, null, { timeout: 20000 }).then(() => true, () => false));
  await wide('26');
  // D1 screens at 200% text (사용자 12/03): Home By day, a Choose one card, My CHI Today / This week / After CHI. Besides the
  // button rule above, every text inside the day cells and the Choose one card is doubled: nothing may leave its box or the page
  const deep = async screen => {
    const r = await page.evaluate(async () => {
      const boxes = [...document.querySelectorAll('[aria-label^="Days of CHI"] button, [aria-label="Choose one talk"]')];
      const els = boxes.flatMap(b => [b, ...b.querySelectorAll('*')]);
      const was = els.map(e => e.style.fontSize);
      els.forEach(e => { e.style.fontSize = (parseFloat(getComputedStyle(e).fontSize) * 2) + 'px'; });
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      const vis = b => { const out = [], w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let t = w.nextNode(); t; t = w.nextNode()) if (t.textContent.trim() && !t.parentElement.closest('.sr-only')) { const rg = document.createRange(); rg.selectNodeContents(t); out.push(...rg.getClientRects()); }
        return out; };
      const cut = boxes.filter(b => { const r = b.getBoundingClientRect();
        return vis(b).some(q => q.width >= 1 && (q.bottom > r.bottom + 1 || q.right > r.right + 1 || q.left < r.left - 1)); })
        .map(b => b.innerText.replace(/\s+/g, ' ').slice(0, 24));
      const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      els.forEach((e, i) => { e.style.fontSize = was[i]; });
      return { boxes: boxes.length, cut, over };
    });
    R.check(`${screen}: day cells and Choose one at 200% text, nothing cut`, !r.cut.length && r.over <= 1, r);
    await wide(screen);
  };
  // two first talks of parallel paper sessions in different rooms: a real overlap in the day
  const ses = JSON.parse(readFileSync(new URL('../../data/build/chi2026/sessions.json', import.meta.url), 'utf8')).filter(x => x.type === 'Paper' && x.timing === 'talks' && x.contentKeys?.length);
  let pair = null;
  for (const x of ses) { const y = ses.find(z => z !== x && z.start === x.start && z.roomKey !== x.roomKey); if (y) { pair = [x.contentKeys[0], y.contentKeys[0]]; break; } }
  await page.evaluate(keys => { const d = JSON.parse(localStorage.getItem('arc.device')); d.v7.day = [...new Set([...d.v7.day, ...keys])]; localStorage.setItem('arc.device', JSON.stringify(d)); }, pair ?? []);
  await page.goto(`${server.base}#/v7/home`); await page.reload();
  R.check('13 home again', await text('Made for your question'));
  await page.getByRole('tab', { name: 'By day' }).tap();
  R.check('13 By day', await text('suggested'));
  await deep('13 By day');
  await page.locator('[aria-label="Days of CHI for this question"] button', { hasText: '⚠' }).first().tap();
  R.check('13 Choose one card', await page.locator('[aria-label="Choose one talk"]').first().waitFor({ timeout: 5000 }).then(() => true, () => false));
  await deep('13 Choose one');
  await page.getByRole('link', { name: 'My CHI' }).tap();
  R.check('27 My CHI Today', await text('This week'));
  await deep('27 Today');
  await page.getByRole('tab', { name: 'This week' }).tap();
  R.check('27 This week', await text('across'));
  await page.locator('[aria-label="Days of CHI in your day"] button', { hasText: '⚠' }).first().tap();
  await deep('27 This week');
  await page.getByRole('tab', { name: 'After CHI' }).tap();
  R.check('37 After CHI', await text('What you explored'));
  await deep('37 After CHI');
  R.check('no page errors', !errors.length, errors.length ? { errors: errors.slice(0, 3) } : {});
  code = R.done();
} catch (e) {
  // a step that throws is a failure in the summary too: it used to end "PASS v7-webkit: 21/21" over the stopped line
  console.error(`stopped: ${e.message.slice(0, 300)}`);
  R.check('ran to the end', false, { stopped: e.message.split('\n')[0].slice(0, 200), ...(errors.length ? { pageErrors: errors.slice(0, 3) } : {}) });
  R.done();
} finally {
  await browser?.close(); server.stop();
  process.exit(code);
}
