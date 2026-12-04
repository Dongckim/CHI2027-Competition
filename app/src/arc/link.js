// Share links (A3, decision 006). v2 (user 11/26: messengers cut the ~600-character v1 at "/s", so no preview either):
//   2.<edition>.<tribe>.<S|R|T + talk id in base 36, …>.<base64url(question)>.<check>  e.g. 2.chi2026.ai.S4rh0R4tkw.RG8gQUk….1x9k2a
//   check: FNV-1a of the rest in base 36, so a link cut short in a chat is refused, not half-read
//   no evidence places: the receiver's engine finds each talk's sentence again (Received). v1 links still open:
//   v1: /s/<payload>, payload = base64url(JSON { v, e, q, t, n }).
//   v 1 · e edition · q the question (200 characters at most) · t tribe · n [[talk id, angle, start?, end?], ...]
// No name, place, device or time of sharing: only what the receiver needs to see the same Arc. start/end are the
// evidence sentence's place in the abstract; the receiver checks them against its own abstract (quotes.js) and drops
// the quote when it does not match, so a link cannot put words into a paper.
// Pure: the app (16, 18), functions/share.mjs and the tests share it.
import { verifiedReasons } from '../explore/quotes.js';
import { TRIBES as ALL, OLD_TRIBE, tribeNow } from './tribes.js';

export const LINK_VERSION = 2;
export const MAX_NODES = 60;
const TRIBES = [...ALL.map(t => t.id), ...Object.keys(OLD_TRIBE)]; // links made before the 12 tribes still open
const QUERY_MAX = 200;

const toB64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// v2 also carries the phone's wildcards (W) and the sharer's picks (P), so the receiver's screen and the preview picture draw
// the same bar as the sharer's Home (사용자 12/03 「WildCard랑 mypick도 그래프바에 같이 … OG Image도 마찬가지」). They are not
// Arc nodes: the receiver keeps them beside the Arc, as the sharer does. Links without them read as before.
/** @param {{ edition: string, query: string, tribe: string, nodes: { key: string, angle: string, evidence: { start: number, end: number } | null }[] }} arc
 *  @param {{ wild?: string[], picks?: string[] }} [extra] */
export function encodeLink(arc, extra = {}) {
  const inArc = new Set(arc.nodes.map(x => x.key));
  const more = [...(extra.wild ?? []).map(k => ['W', k]), ...(extra.picks ?? []).map(k => ['P', k])].filter(([, k], i, l) => !inArc.has(k) && l.findIndex(x => x[1] === k) === i);
  const all = [...arc.nodes.map(x => [x.angle, x.key]), ...more].slice(0, MAX_NODES);
  const n = all.map(([angle, key]) => angle + Number(key.split(':')[1]).toString(36)).join('');
  const body = ['2', arc.edition, arc.tribe, n, toB64url(new TextEncoder().encode(arc.query.slice(0, QUERY_MAX)))].join('.');
  return `${body}.${check(body)}`;
}
const check = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); };

function decodeV2(payload) {
  const parts = payload.split('.');
  const [, e, t, n, q64, sum, extra] = parts;
  if (extra != null || !e || !t || n == null || !q64 || sum !== check(parts.slice(0, 5).join('.'))) return { ok: false, why: 'not a share link' };
  let q;
  try { q = new TextDecoder('utf-8', { fatal: true }).decode(fromB64url(q64)); } catch { return { ok: false, why: 'not a share link' }; }
  const nodes = [];
  if (n && !/^([SRTWP][0-9a-z]{1,8})+$/.test(n)) return { ok: false, why: 'a talk in the link is broken' };
  for (const [, angle, id36] of n.matchAll(/([SRTWP])([0-9a-z]+)/g)) nodes.push([String(parseInt(id36, 36)), angle]);
  return { j: { v: 2, e, q, t, n: nodes } };
}

/**
 * The link's content, checked field by field (it comes from anyone). Returns { ok: true, link } or { ok: false, why }.
 * @returns {{ ok: true, link: { v: number, e: string, q: string, t: string, n: [string, string, number?, number?][] } } | { ok: false, why: string }}
 */
export function decodeLink(payload) {
  if (typeof payload !== 'string' || !/^[A-Za-z0-9_.-]{1,4000}$/.test(payload)) return { ok: false, why: 'not a share link' };
  let j;
  if (/^2\./.test(payload)) { const r = decodeV2(payload); if (!r.j) return r; j = r.j; }
  else {
    if (!/^[A-Za-z0-9_-]+$/.test(payload)) return { ok: false, why: 'not a share link' };
    try { j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromB64url(payload))); } catch { return { ok: false, why: 'not a share link' }; }
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { ok: false, why: 'not a share link' };
    if (j.v !== 1) return { ok: false, why: 'made by another version of ARC' };
  }
  if (typeof j.e !== 'string' || !/^(chi\d{4}|sandbox)$/.test(j.e)) return { ok: false, why: 'no conference in the link' };
  if (typeof j.q !== 'string' || !j.q.trim() || j.q.length > QUERY_MAX) return { ok: false, why: 'no question in the link' };
  if (!TRIBES.includes(j.t)) return { ok: false, why: 'no neighbourhood in the link' };
  if (!Array.isArray(j.n) || j.n.length > MAX_NODES) return { ok: false, why: 'no talks in the link' };
  const seen = new Set();
  for (const x of j.n) {
    if (!Array.isArray(x) || (x.length !== 2 && x.length !== 4)) return { ok: false, why: 'a talk in the link is broken' };
    const [id, angle, start, end] = x;
    if (typeof id !== 'string' || !/^\d{1,12}$/.test(id) || !['S', 'R', 'T', 'W', 'P'].includes(angle) || seen.has(id)) return { ok: false, why: 'a talk in the link is broken' };
    if (x.length === 4 && !(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end > start && end <= 20000)) return { ok: false, why: 'a talk in the link is broken' };
    seen.add(id);
  }
  return { ok: true, link: { v: j.v, e: j.e, q: j.q, t: tribeNow(j.t), n: j.n } };
}

/**
 * The Arc the receiver keeps (a new one: received Arcs are never merged). Talks that are not in this programme are
 * left out and counted; evidence is kept only where it is really the abstract at that place.
 * @param {{ e: string, q: string, t: string, n: any[] }} link
 * @param {{ edition: string, title: (key: string) => string | undefined, abstract: (key: string) => string | undefined,
 *   label: (title: string) => string, firstAuthorNew: (key: string) => boolean, id: string, createdAt: number }} ctx
 */
export function receivedArc(link, ctx) {
  const nodes = [], wild = [], picks = [];
  let missing = 0;
  for (const [id, angle, start, end] of link.n) {
    const key = `${link.e}:${id}`;
    const title = ctx.title(key);
    if (link.e !== ctx.edition || title == null) { missing++; continue; }
    if (angle === 'W' || angle === 'P') { (angle === 'W' ? wild : picks).push(key); continue; } // beside the Arc, not in it
    const abstract = ctx.abstract(key) ?? '';
    const sentence = start != null ? abstract.slice(start, end) : '';
    const evidence = start != null && verifiedReasons([{ quote: sentence, start, end }], abstract).length ? { sentence, start, end } : null;
    nodes.push({ key, angle, label: ctx.label(title), evidence, debut: ctx.firstAuthorNew(key) });
  }
  const arc = {
    schema_version: '0.3.0', id: ctx.id, edition: ctx.edition, query: link.q, tribe: link.t, nodes,
    tension: nodes.some(n => n.angle === 'T') ? 'found' : 'none', // the link does not carry it; no T reads as none (23)
    filters: { days: [], types: [] }, source: 'received', engine: 'shared@1', createdAt: ctx.createdAt,
  };
  return { arc, missing, wild, picks };
}

/** How many talks someone who opens the link sees: each talk once (one can sit under two angles), only those in their
 *  programme (`has`). The card, the chat preview and the received screen all say this number (사용자 12/03 「공유 카드 숫자 = 받는 사람이 열었을 때 보이는 개수」). */
/** @param {Array<Array<unknown>>} n @param {(id: string) => boolean} [has] */
export const sharedTalkCount = (n, has = () => true) => new Set(n.map(x => String(x[0])).filter(has)).size;
/** Counts per angle, for the link preview text (↑ n · ↻ n · ⊣ n). */
export const angleCounts = n => ({ S: n.filter(x => x[1] === 'S').length, R: n.filter(x => x[1] === 'R').length, T: n.filter(x => x[1] === 'T').length, W: n.filter(x => x[1] === 'W').length, P: n.filter(x => x[1] === 'P').length });
/** The bar's parts in order, for Home, the share preview and the OG picture: agree · depends · new angle · wildcard · picks. */
export const BAR = ['S', 'T', 'R', 'W', 'P'];
/** "2 agree · 1 it depends · 3 new angles · 3 wildcards · 1 pick" (wildcards and picks only when there are some). */
// how the talks relate, not a verdict (feedback 12/04: peer-reviewed work is not ARC's to take sides on)
export const countsText = c => [`${c.S} report${c.S === 1 ? 's' : ''} this`, `${c.T} show${c.T === 1 ? 's' : ''} when it holds`, `${c.R} other angle${c.R === 1 ? '' : 's'}`,
  c.W ? `${c.W} wildcard${c.W === 1 ? '' : 's'}` : null, c.P ? `${c.P} pick${c.P === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ');

/** "Mon 13–Thu 16" from the talks' days ("Tue 14" for one day). It was the first talk's day only, which read as "all on
 *  Monday" when most were on Tuesday (review 12/02). Days sort by their date number (one conference week). */
export const dayRange = days => {
  const d = [...new Set(days.filter(Boolean))].sort((a, b) => parseInt(a.split(' ')[1]) - parseInt(b.split(' ')[1]));
  return !d.length ? null : d.length === 1 ? d[0] : `${d[0]}–${d[d.length - 1]}`;
};
