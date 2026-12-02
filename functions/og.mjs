// GET /api/og?d=<payload> → the 1200×630 link preview picture for a share link (the share page's og:image), as Figma v7 19
// "How it looks in a chat": the accent-blue card with "ARC · <neighbourhood>", the question, the counts in v7's words with
// each kind's glyph ("4 agree · 1 it depends · 3 new angles"), "n talks · n rooms · Tue 14 · CHI 2026" and the credit line.
// Drawn from the link alone plus a build-time talk index (functions/og-data.json: day, room, demo per talk). Stateless,
// nothing logged, cached for a year. satori lays it out as SVG (text becomes paths), resvg-wasm makes the PNG. Fonts:
// Inter 400/500/600 latin (the app's Google Sans Flex is a variable font satori cannot read).
import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { decodeLink, angleCounts } from '../app/src/arc/link.js';
import { TRIBE } from '../app/src/arc/tribes.js';
import { isTopic } from '../app/src/arc/topic.js';

const file = p => readFile(new URL(p, import.meta.url));
// Named as literals so the deploy's file tracing ships them (vercel.json includeFiles with a new path failed a build):
export const HARFBUZZ_WASM = new URL('../node_modules/harfbuzzjs/hb.wasm', import.meta.url); // satori's harfbuzzjs reads it
const INTER_500 = new URL('../node_modules/@fontsource/inter/files/inter-latin-500-normal.woff', import.meta.url);
const OG_DATA = new URL('./og-data.json', import.meta.url);
const GLYPHS = { S: new URL('../app/src/v7/icons/glyph-agree.svg', import.meta.url), T: new URL('../app/src/v7/icons/glyph-depends.svg', import.meta.url), R: new URL('../app/src/v7/icons/glyph-angle.svg', import.meta.url) };
const ACCENT = '#2c47c9'; // v7 accent; white text on it is 7.4:1
const b64 = text => `data:image/svg+xml;base64,${Buffer.from(text).toString('base64')}`;
let ready = null, wasm = null;
const assets = () => (ready ??= (async () => {
  await (wasm ??= initWasm(await file('../node_modules/@resvg/resvg-wasm/index_bg.wasm'))); // once per instance: a second initWasm throws
  const [regular, bold] = await Promise.all(['400', '600'].map(w => file(`../node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff`)));
  const medium = await readFile(INTER_500);
  const glyphs = Object.fromEntries(await Promise.all(Object.entries(GLYPHS).map(async ([k, u]) => [k, b64((await readFile(u, 'utf8')).replaceAll('currentColor', '#ffffff'))])));
  let data = null; try { data = JSON.parse(await readFile(OG_DATA, 'utf8')); } catch { /* not built: no talks line */ }
  return { fonts: [{ name: 'Inter', data: regular, weight: 400 }, { name: 'Inter', data: medium, weight: 500 }, { name: 'Inter', data: bold, weight: 600 }], glyphs, data };
})().catch(e => { ready = null; throw e; }));

const h = (type, style, children) => ({ type, props: { style, children } });
const questionSize = q => (q.length <= 40 ? [60, 68] : q.length <= 60 ? [56, 64] : [50, 58]);
const QUESTION_MAX = 110;
// Inter latin covers these; anything else (Hangul, CJK, Arabic…) would draw as empty boxes, so the picture says
// "An Arc for CHI" and the page's text tags (og:title) carry the question in any script.
const DRAWABLE = /^[\u0000-ɏḀ-ỿ -⁯₠-₿←-⇿]*$/;

/** "5 talks · 4 rooms + demos · Tue 14 · CHI 2026" from the talk index (the first talk's day). */
export function talksLine(n, data) {
  if (!data) return `${n.length} talks`;
  const known = n.map(([id]) => data.papers[String(id)]).filter(Boolean);
  const rooms = new Set(known.filter(k => !k[2]).map(k => k[1])).size, demos = known.some(k => k[2]);
  const first = known[0]?.[0];
  return [`${n.length} talks`, `${rooms} rooms${demos ? ' + demos' : ''}`, first, `CHI ${data.year}`].filter(Boolean).join(' · ');
}

export async function ogPng(payload) {
  const a = await assets();
  const d = decodeLink(payload);
  const t = d.ok ? TRIBE[d.link.t] : null;
  const raw = d.ok && DRAWABLE.test(d.link.q) ? d.link.q : 'A question for CHI';
  const q = raw.length > QUESTION_MAX ? `${raw.slice(0, QUESTION_MAX - 1).trimEnd()}…` : raw;
  const [size, lh] = questionSize(q);
  const c = d.ok ? angleCounts(d.link.n) : { S: 0, R: 0, T: 0 };
  const count = (k, n, word) => h('div', { display: 'flex', alignItems: 'center', gap: 10 }, [{ type: 'img', props: { src: a.glyphs[k], width: 28, height: 28 } }, `${n} ${word}`]);
  const tree = h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: 1200, height: 630, padding: '64px 72px', backgroundColor: ACCENT, color: '#ffffff', fontFamily: 'Inter' }, [
    h('div', { display: 'flex', fontSize: 22, fontWeight: 600, letterSpacing: 2.2, textTransform: 'uppercase' }, t ? `ARC · ${t.name}` : 'ARC'),
    h('div', { display: 'block', lineClamp: 3, marginTop: 18, fontSize: size, lineHeight: `${lh}px`, fontWeight: 600, letterSpacing: -size * 0.02 }, q),
    d.ok && !isTopic(d.link.q) ? h('div', { display: 'flex', gap: 34, marginTop: 30, fontSize: 28, fontWeight: 500 },
      [count('S', c.S, 'agree'), count('T', c.T, 'it depends'), count('R', c.R, c.R === 1 ? 'new angle' : 'new angles')]) : h('div', { display: 'flex' }, ''),
    d.ok ? h('div', { display: 'flex', marginTop: 22, fontSize: 22, fontWeight: 500 }, talksLine(d.link.n, a.data)) : h('div', { display: 'flex' }, ''),
    h('div', { display: 'flex', marginTop: 34, fontSize: 16, fontWeight: 500 }, 'ARC · arc2027.com · unofficial · programme data © ACM CHI, CC BY-NC-SA 4.0'),
  ]);
  const svg = await satori(tree, { width: 1200, height: 630, fonts: a.fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export default async function og(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  try {
    const png = await ogPng(new URL(request.url).searchParams.get('d') ?? '');
    return new Response(request.method === 'HEAD' ? null : png, { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' } });
  } catch (e) { // nothing from the request in any log; the reason (a file path, not the request) outside production
    return new Response(process.env.VERCEL_ENV === 'production' ? 'no picture' : `no picture: ${e?.message ?? e}`, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
