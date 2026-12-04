// GET /api/og?d=<payload> → the 1200×630 link preview picture for a share link (the share page's og:image); white card since 12/02 (was Figma v7 19)
// "How it looks in a chat": the accent-blue card with "ARC · <neighbourhood>", the question, the counts in v7's words with
// each kind's glyph ("4 agree · 1 it depends · 3 new angles"), "n talks · n rooms · Tue 14 · CHI 2026" and the credit line.
// Drawn from the link alone plus a build-time talk index (functions/og-data.json: day, room, demo per talk). Stateless,
// nothing logged, cached for a year. satori lays it out as SVG (text becomes paths), resvg-wasm makes the PNG. Fonts:
// Inter 400/500/600 latin (the app's Google Sans Flex is a variable font satori cannot read).
import { readFile } from 'node:fs/promises';
import satori from 'satori';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import { decodeLink, angleCounts, dayRange, BAR, sharedTalkCount } from '../app/src/arc/link.js';
import { TRIBE } from '../app/src/arc/tribes.js';
import { isTopic } from '../app/src/arc/topic.js';

const file = p => readFile(new URL(p, import.meta.url));
// Named as literals so the deploy's file tracing ships them (vercel.json includeFiles with a new path failed a build):
export const HARFBUZZ_WASM = new URL('../node_modules/harfbuzzjs/hb.wasm', import.meta.url); // satori's harfbuzzjs reads it
const INTER_500 = new URL('../node_modules/@fontsource/inter/files/inter-latin-500-normal.woff', import.meta.url);
const OG_DATA = new URL('./og-data.json', import.meta.url);
const GLYPHS = { S: new URL('../app/src/v7/icons/glyph-agree.svg', import.meta.url), T: new URL('../app/src/v7/icons/glyph-depends.svg', import.meta.url), R: new URL('../app/src/v7/icons/glyph-angle.svg', import.meta.url),
  W: new URL('../app/src/v7/icons/glyph-wild.svg', import.meta.url), P: new URL('../app/src/v7/icons/glyph-pick.svg', import.meta.url) };
// v7 tokens (v7.css): white card, ink text, the accent as a strip and the link, the three angle colours for the bar
const ACCENT = '#2c47c9', INK = '#14161b', MUTED = '#5a6070', LINE = '#dde1e8';
const COLOR = { S: '#1c7454', T: '#9a5b00', R: '#4652b8', W: '#a23472', P: '#14161b' }; // the app's bar (v7.css), wildcards and picks too
const b64 = text => `data:image/svg+xml;base64,${Buffer.from(text).toString('base64')}`;
let ready = null, wasm = null;
const assets = () => (ready ??= (async () => {
  await (wasm ??= initWasm(await file('../node_modules/@resvg/resvg-wasm/index_bg.wasm'))); // once per instance: a second initWasm throws
  const [regular, bold] = await Promise.all(['400', '600'].map(w => file(`../node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff`)));
  const medium = await readFile(INTER_500);
  const glyphs = Object.fromEntries(await Promise.all(Object.entries(GLYPHS).map(async ([k, u]) => [k, b64((await readFile(u, 'utf8')).replaceAll('currentColor', COLOR[k]))])));
  // each neighbourhood's shape in ink (사용자 결정 「동네 = 모양」, colour is for the angles); a missing file draws no shape
  const shapes = Object.fromEntries(await Promise.all(Object.keys(TRIBE).map(async id => {
    try { return [id, b64((await readFile(new URL(`../app/src/assets/arc/tribe-${id}.svg`, import.meta.url), 'utf8')).replace(/(fill|stroke)="#[0-9a-fA-F]{3,8}"/g, `$1="${INK}"`))]; } catch { return [id, null]; }
  })));
  let data = null; try { data = JSON.parse(await readFile(OG_DATA, 'utf8')); } catch { /* not built: no talks line */ }
  return { fonts: [{ name: 'Inter', data: regular, weight: 400 }, { name: 'Inter', data: medium, weight: 500 }, { name: 'Inter', data: bold, weight: 600 }], glyphs, shapes, data };
})().catch(e => { ready = null; throw e; }));

const h = (type, style, children) => ({ type, props: { style, children } });
// a chat shows the card about 240px wide (KakaoTalk PC, 12/02): one fifth, so nothing under ~30px and few things
const questionSize = q => (q.length <= 24 ? [104, 112] : q.length <= 48 ? [84, 94] : q.length <= 80 ? [70, 80] : [60, 70]);
const QUESTION_MAX = 100;
// Inter latin covers these; anything else (Hangul, CJK, Arabic…) would draw as empty boxes, so the picture says
// "An Arc for CHI" and the page's text tags (og:title) carry the question in any script.
const DRAWABLE = /^[\u0000-ɏḀ-ỿ -⁯₠-₿←-⇿]*$/;

/** "5 talks · 4 rooms + demos · Mon 13–Thu 16 · CHI 2026" from the talk index. */
export function talksLine(n, data) {
  const ids = [...new Set(n.map(([id]) => String(id)))], seen = sharedTalkCount(n, id => !data || !!data.papers[id]); // what the receiver sees
  const talks = `${seen} talk${seen === 1 ? '' : 's'}`;
  if (!data) return talks;
  const known = ids.map(id => data.papers[id]).filter(Boolean);
  const rooms = new Set(known.filter(k => !k[2]).map(k => k[1])).size, demos = known.some(k => k[2]);
  return [talks, `${rooms} room${rooms === 1 ? '' : 's'}${demos ? ' + demos' : ''}`, dayRange(known.map(k => k[0])), `CHI ${data.year}`].filter(Boolean).join(' · ');
}

export async function ogPng(payload) {
  const a = await assets();
  const d = decodeLink(payload);
  const t = d.ok ? TRIBE[d.link.t] : null;
  const raw = d.ok && DRAWABLE.test(d.link.q) ? d.link.q : 'A question for CHI';
  const q = raw.length > QUESTION_MAX ? `${raw.slice(0, QUESTION_MAX - 1).trimEnd()}…` : raw;
  const [size, lh] = questionSize(q);
  const c = d.ok ? angleCounts(d.link.n) : { S: 0, R: 0, T: 0, W: 0, P: 0 };
  const topic = d.ok && isTopic(d.link.q);
  const total = BAR.reduce((s, k) => s + c[k], 0);
  // Redesign 12/02 (사용자 「OG-Image도 빅테크 스타일로」; 해석(확인 전), 디자이너 확인 전): a white card as product share
  // cards look (Linear, Vercel, Apple): brand and neighbourhood on top, the question large in the middle, the answer as the
  // app's own three-colour bar with its counts, the talks and the site at the bottom. A topic has no yes/no: no bar.
  const g = c.W && c.P ? 30 : 40; // glyphs shrink with the five-part row
  const count = (k, n, word) => h('div', { display: 'flex', alignItems: 'center', gap: g > 30 ? 12 : 8 }, [{ type: 'img', props: { src: a.glyphs[k], width: g, height: g } }, h('span', { color: INK }, `${n} ${word}`)]);
  const bar = h('div', { display: 'flex', width: '100%', height: 26, gap: 6, borderRadius: 13, overflow: 'hidden', backgroundColor: LINE },
    total ? BAR.filter(k => c[k]).map(k => h('div', { display: 'flex', flexGrow: c[k], flexBasis: 0, height: 26, backgroundColor: COLOR[k] }, '')) : []);
  const shape = t && a.shapes[d.link.t];
  const tree = h('div', { display: 'flex', flexDirection: 'column', width: 1200, height: 630, backgroundColor: '#ffffff', color: INK, fontFamily: 'Inter' }, [
    h('div', { display: 'flex', width: 1200, height: 16, backgroundColor: ACCENT }, ''),
    h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, padding: '40px 60px 36px' }, [
      // top: brand · neighbourhood, edition on the right
      h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
        h('div', { display: 'flex', alignItems: 'center', gap: 20 }, [
          h('div', { display: 'flex', fontSize: 44, fontWeight: 600, letterSpacing: 2, color: ACCENT }, 'ARC'),
          t ? h('div', { display: 'flex', alignItems: 'center', gap: 12, padding: '8px 22px 8px 14px', borderRadius: 999, border: `3px solid ${LINE}`, fontSize: 32, fontWeight: 500, color: INK },
            [shape ? { type: 'img', props: { src: shape, width: 34, height: 34 } } : h('div', { display: 'flex' }, ''), t.name]) : h('div', { display: 'flex' }, ''),
        ]),
        h('div', { display: 'flex', fontSize: 32, fontWeight: 600, color: MUTED }, a.data ? `CHI ${a.data.year}` : 'CHI'),
      ]),
      // the question
      h('div', { display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' }, [
        h('div', { display: 'block', lineClamp: 3, fontSize: size, lineHeight: `${lh}px`, fontWeight: 600, letterSpacing: -size * 0.03, color: INK }, q),
      ]),
      // the answer: bar + counts (a question), or the talk count (a topic)
      d.ok && !topic ? h('div', { display: 'flex', flexDirection: 'column', gap: 20 }, [bar,
        // wildcards and picks join the three when there are some; with five the row is set a little smaller to fit
        h('div', { display: 'flex', flexWrap: 'wrap', columnGap: c.W && c.P ? 20 : c.W || c.P ? 28 : 40, rowGap: 6, fontSize: c.W && c.P ? 27 : c.W || c.P ? 33 : 38, fontWeight: 600 }, [count('S', c.S, c.S === 1 ? 'reports this' : 'report this'), count('T', c.T, c.T === 1 ? 'shows when it holds' : 'show when it holds'), count('R', c.R, c.R === 1 ? 'other angle' : 'other angles'),
          ...(c.W ? [count('W', c.W, c.W === 1 ? 'wildcard' : 'wildcards')] : []), ...(c.P ? [count('P', c.P, c.P === 1 ? 'pick' : 'picks')] : [])])])
        : d.ok ? h('div', { display: 'flex', fontSize: 38, fontWeight: 600, color: INK }, `${sharedTalkCount(d.link.n)} CHI talks on this topic`) : h('div', { display: 'flex' }, ''),
      // bottom: talks line and the site
      h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, paddingTop: 18, borderTop: `3px solid ${LINE}` }, [
        // the edition is already on top; the talks count is said above for a topic
        h('div', { display: 'flex', fontSize: 30, fontWeight: 500, color: MUTED }, d.ok ? talksLine(d.link.n, a.data).replace(/ · CHI \d+$/, '').replace(topic ? /^\d+ talks? · / : /^$/, '') : 'CHI talks for your question'),
        h('div', { display: 'flex', fontSize: 32, fontWeight: 600, color: ACCENT }, 'arc2027.com'),
      ]),
      h('div', { display: 'flex', marginTop: 8, fontSize: 18, fontWeight: 400, color: MUTED }, 'Unofficial · programme data © ACM CHI, CC BY-NC-SA 4.0'),
    ]),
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
