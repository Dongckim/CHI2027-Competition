// ARC v7 in WebKit (Safari's engine) on an iPhone 14 (Playwright device, touch, reduced motion): real taps through
// 01 → 05 → 09 → 10 → 11 → 13 → 15 → 16 → My CHI → Search, and on each screen no sideways scroll at 390, 375 and 360 wide
// (also 664 tall: Safari with its toolbars), and button words on one line at 100% and 200% text. Safari draws Google Sans Flex a little wider than Chrome; this is where a
// label that fits in Chrome breaks. Needs once: npx playwright install webkit.
// npm run build && node tests/v7/v7-webkit.mjs [--motion]
import { webkit, devices } from 'playwright';
import { startServer, reporter } from '../qa/cdp.mjs';
import { buttonsProbe } from '../qa/screens.mjs';

const R = reporter('v7-webkit');
const server = await startServer(4386);
let browser, code = 1;
try {
  browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 14'], reducedMotion: process.argv.includes('--motion') ? 'no-preference' : 'reduce', viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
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
  await page.locator('main button').filter({ hasText: /agrees/i }).first().tap();
  R.check('15 mix by touch', await text('Not useful?'));
  await wide('15');
  await page.locator('main .t-title-row').first().tap();
  R.check('16 talk by touch', await text('Questions for the authors'));
  await wide('16');
  await tap('Add to my day');
  R.check('16 add to my day', await text('In your day'));
  await page.getByRole('link', { name: 'My CHI' }).tap();
  R.check('27 My CHI', await text('Your day') && await text('Up next'));
  await wide('27');
  await page.getByRole('link', { name: 'Search' }).tap();
  await page.locator('main input').fill('trust');
  R.check('26 search results', await page.waitForFunction(() => document.querySelectorAll('main .t-title-row').length > 0, null, { timeout: 20000 }).then(() => true, () => false));
  await wide('26');
  R.check('no page errors', !errors.length, errors.length ? { errors: errors.slice(0, 3) } : {});
  code = R.done();
} catch (e) {
  console.error(`stopped: ${e.message.slice(0, 300)}`);
  R.done();
} finally {
  await browser?.close(); server.stop();
  process.exit(code);
}
