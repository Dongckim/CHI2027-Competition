// GET /s/<payload> (vercel.json rewrites it to /api/share?d=<payload>) → a tiny page with the link preview tags that
// messengers read (Figma v7 19: title = the question, description "CHI talks that agree, depend or reframe this question · 2 agree ·
// Tue 14" from the link's real counts and its first talk's day, site "arc2027.com"), which sends people straight on to the app's
// #/r/<payload> (18). Stateless and silent: nothing is stored or logged; the payload is checked, never trusted.
// The preview picture is og:image = /api/og?d=<payload>&v=5 (functions/og.mjs; v = the card design: it is cached a year, so a new design gets a new address).
import { readFileSync } from 'node:fs';
import { decodeLink, angleCounts, dayRange, countsText, sharedTalkCount } from '../app/src/arc/link.js';
import { isTopic } from '../app/src/arc/topic.js';

// The build-time talk index og.mjs also reads (app/scripts/copy-static.mjs): day per talk. Missing → no day.
// A literal URL so the deploy's file tracing ships it with this function.
let TALKS = null;
try { TALKS = JSON.parse(readFileSync(new URL('./og-data.json', import.meta.url), 'utf8')); } catch { /* not built */ }
const SITE = 'arc2027.com'; // Figma 16b and the og picture's credit line

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** "CHI talks that agree, depend or reframe this question · 2 agree · 1 it depends · 2 new angles · Tue 14" (Figma v7 19).
 *  The day only when the index is for the link's edition (ids are fixed within one edition) and knows one of its talks. */
export function describe(n, edition, talks = TALKS, q = '') {
  const c = angleCounts(n);
  const day = talks?.edition === edition ? dayRange(n.map(([id]) => talks.papers[String(id)]?.[0])) : null;
  // a topic asks nothing, so "0 agree · 0 it depends" would read as a verdict (UX review 12/02)
  if (isTopic(q)) { const k = sharedTalkCount(n); return [`${k} CHI talk${k === 1 ? '' : 's'} on this topic`, day].filter(Boolean).join(' · '); }
  return [countsText(c), day].filter(Boolean).join(' · '); // the title already says what this is (og:title)
}

export function sharePage(payload, origin, talks = TALKS) {
  const d = decodeLink(payload);
  const to = `/#/r/${d.ok || /^[A-Za-z0-9_.-]{1,4000}$/.test(payload) ? payload : ''}`; // a broken link still opens the app, which says why (the payload kept when it is safe to carry)
  const title = d.ok ? d.link.q : 'An Arc for CHI';
  // the card's line under the picture: the picture already shows the question, so the line says what it is, not the question again
  const year = d.ok && /\d{4}/.test(d.link.e ?? '') ? ` ${d.link.e.match(/\d{4}/)[0]}` : '';
  const card = !d.ok ? title : isTopic(d.link.q) ? `CHI${year} talks on “${d.link.q}”` : `How CHI${year} talks relate to this question`;
  const desc = d.ok ? describe(d.link.n, d.link.e, talks, d.link.q) : 'ARC finds the CHI talks that relate to a question: the closest ones, ones in another setting, and another lens. Unofficial.';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ARC</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE}">
<meta property="og:title" content="${esc(card)}"><meta property="og:description" content="${esc(desc)}">
<meta name="twitter:title" content="${esc(card)}"><meta name="twitter:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(`${origin}/s/${d.ok ? payload : ''}`)}">
${d.ok ? `<meta property="og:image" content="${esc(`${origin}/api/og?d=${payload}&v=6`)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(`${title}: ${desc}`)}">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${esc(to)}">
<style>body{background:#121119;color:#f4f6ff;font:16px Inter,system-ui,sans-serif;display:grid;place-items:center;min-height:100dvh;margin:0}a{color:#f4f6ff}</style>
</head><body><p><a href="${esc(to)}">Open the Arc in ARC</a></p><script>location.replace(${JSON.stringify(to)})</script></body></html>`;
}

export default async function share(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('GET only', { status: 405 });
  const url = new URL(request.url);
  const page = sharePage(url.searchParams.get('d') ?? '', url.origin);
  // the page depends only on the payload: cached for a year (a new deploy with other tags gets new edge caches)
  return new Response(request.method === 'HEAD' ? null : page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=86400, s-maxage=31536000' } });
}
