// Wonjune's angle engine (recsys/src/web/angles.mjs) → our Engine interface and Arc 0.2.0. Pure, so the worker and the
// Node checks (tests/engine/) use the same mapping. The engine's screen requests are in recsys/docs/angle_model.md.
import { TRIBES } from '../arc/tribes.js';
import { WHAT } from '../arc/draft.js';
import { labelOf, BACKGROUND, GAP } from './mock-core.js';

const ANGLE = { support: 'S', reframe: 'R', challenge: 'T' };
const ANGLE_KEY = { S: 'support', R: 'reframe', T: 'challenge' };
export const angleKey = a => ANGLE_KEY[a];

// The engine's tribe: by its id (model 12/02d gives { id, name }), or by its name (runner_up is a name only)
const TRIBE_ID = new Map(TRIBES.flatMap(t => [[t.id, t.id], [t.name.toLowerCase(), t.id]]));
export const tribeId = t => TRIBE_ID.get(typeof t === 'string' ? t.toLowerCase() : t?.id) ?? TRIBE_ID.get(t?.name?.toLowerCase()) ?? null;

// Last guards before submission (user 12/02 「제출 전 마지막 PR」):
// a talk the engine is not sure of (confidence 0.3 or less) or gives no reason for is left out, not shown as filler
export const weak = n => (n.confidence ?? 1) <= 0.3 || !n.why?.sentence;
// a wildcard is off the map: none whose title holds the topic's or the question's own words (one rule for every word)
const STOP = new Set('a an the of for in on to and or with by from at as is are was were be been do does did can could will would should may might it its this that these those what how why which who whom when where than more less via into about over under not no'.split(' '));
const stem = w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const keyWords = text => [...new Set((String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(w => w.length > 1 && !STOP.has(w)).map(stem))];
export const titleHas = (title, words) => { const t = new Set(keyWords(title)); return words.some(w => t.has(w)); };
// the second neighbourhood, shown only when its votes are 70% of the first or more (the engine's own line, 50%, stays)
export function alsoTribe(t) {
  if (!t?.also || !t.votes?.length) return undefined;
  const v1 = t.votes[0][1], v2 = t.votes.find(([n]) => n === t.also)?.[1] ?? 0;
  return v1 > 0 && v2 >= 0.7 * v1 ? tribeId(t.also) ?? undefined : undefined;
}

/** Our feed types (empty = every type) → the engine's formats. */
export function formatsOf(types) {
  const all = Object.keys(WHAT);
  if (!types?.length) return all;
  return all.filter(k => WHAT[k].some(t => types.includes(t)));
}
/** Our days (empty = every day) → the engine's days. */
export const daysOf = days => (days?.length ? days : 'week');

/** A moment as the venue's wall clock with its offset ("2026-04-14T10:00:00+02:00"), the only form the engine takes. */
export function venueIso(ms, timeZone) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const off = Math.round((wall - Math.floor(ms / 1000) * 1000) / 60000);
  const hh = String(Math.floor(Math.abs(off) / 60)).padStart(2, '0'), mm = String(Math.abs(off) % 60).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${off < 0 ? '-' : '+'}${hh}:${mm}`;
}

/**
 * `now` for the engine. The package reads the feed's times as real UTC instants (session 225080: 09:00Z → 11:00+02:00),
 * but they are the venue's wall clock (docs/decisions/001: 09:00 in Barcelona), so every package time is late by the
 * venue's UTC offset. Shifting `now` by the same offset keeps "already over" and "next" right.
 * shortcut: remove once the package reads feed times as wall clock (Wonjune to confirm).
 */
export function engineNow(ms, timeZone) {
  const iso = venueIso(ms, timeZone), m = iso.match(/([+-])(\d\d):(\d\d)$/);
  const off = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60000;
  return venueIso(ms + off, timeZone);
}

/**
 * The quote for a talk. The engine's offsets count code points (they come from Python); the contract counts UTF-16
 * (abstract.slice(start, end) === sentence), and they differ after any character outside the BMP (an emoji, 𝑥).
 * null when the span is empty or out of the abstract.
 */
export function evidenceOf(abstract, s) {
  if (!s || !abstract || !(s.end > s.start)) return null;
  const cp = Array.from(abstract);
  if (s.end > cp.length) return null;
  const sentence = cp.slice(s.start, s.end).join('');
  const start = cp.slice(0, s.start).join('').length;
  return sentence.trim() ? { sentence, start, end: start + sentence.length } : null;
}

/**
 * The quote placed on our abstract (data/build), the one 14 and the contract read. The package's abstracts are trimmed
 * (Python strip), ours keep the feed's leading spaces, so the offsets can be off by those: find the sentence then.
 * null when our abstract does not have it.
 */
export function onOurAbstract(e, ours) {
  if (!e || ours == null) return null;
  if (ours.slice(e.start, e.end) === e.sentence) return e;
  const at = ours.indexOf(e.sentence);
  return at < 0 ? null : { sentence: e.sentence, start: at, end: at + e.sentence.length };
}

const label = (n) => labelOf(n.label || n.title);

// What a study set out to do, not what it found ("This study investigated how …", "We explore …")
const AIM = /\b(?:(?:this|our|the present) (?:study|paper|work|research)|we|in this (?:paper|work|study),? we) (?:aim(?:s|ed)? to|set out to|seek(?:s)? to|sought to|investigat(?:e|es|ed)|examin(?:e|es|ed)|explor(?:e|es|ed)|stud(?:y|ies|ied)|present(?:s|ed)?|propos(?:e|es|ed)|introduc(?:e|es|ed))\b/i;
/**
 * A Challenge stands only on the study's own result sentence (#52, as the mock): the engine's card says "result", and the
 * sentence is not the abstract's first, an aim, prior work or a gap in the literature. abstract: the package's.
 */
export function resultQuote(n, abstract) {
  const s = n.why?.sentence;
  if (!s || n.why?.status !== 'result') return false;
  const cp = Array.from(abstract ?? '');
  if (!cp.slice(0, s.start).join('').trim()) return false; // the first sentence
  const text = cp.slice(s.start, s.end).join('');
  return !AIM.test(text) && !BACKGROUND.test(text) && !GAP.test(text);
}

// The engine's Reframe subtypes → Arc 0.2.0 `kind`
const KIND = { factor: 'factor', measure: 'measure', people: 'people', related: 'subject' };

/**
 * One engine node (arc, node screens) → ArcNode. abstractOf(id) is the package's abstract for that talk. A Challenge
 * without a result sentence becomes a Reframe on the same subject (user 11/21 「Challenge 근거가 결과 문장이 아니면 …
 * Reframe으로」).
 */
// The engine's v7 mix (model 12/02c+): a Support that holds only under conditions is "depends", so It depends is not
// just the rare Challenge. The angle stays the fallback for answers without a mix (node, edit screens).
const MIX = { agree: 'S', depends: 'T', angle: 'R' };
export function toNode(n, edition, abstractOf) {
  let angle = MIX[n.mix?.tag] ?? ANGLE[n.angle], kind = angle === 'R' ? KIND[n.subtype] : undefined;
  if (angle === 'T' && !resultQuote(n, abstractOf(n.id))) { angle = 'R'; kind = 'subject'; }
  return {
    key: `${edition}:${n.id}`, angle, label: label(n),
    evidence: evidenceOf(abstractOf(n.id), n.why?.sentence), debut: Boolean(n.debut), ...(kind ? { kind } : {}),
  };
}

/** The "arc" screen's answer → Arc 0.2.0. Nodes of angles the person did not choose are left out. */
export function toArc(res, query, opts, { id, createdAt, edition, version, abstractOf }) {
  const tribe = tribeId(res.tribe);
  if (!tribe) throw new Error(`ondevice: no tribe for "${query}"`); // never the keyword rule: one engine per Arc
  const nodes = res.nodes.filter(n => !weak(n)).map(n => toNode(n, edition, abstractOf)).filter(n => opts.angles.includes(n.angle));
  const tension = !opts.angles.includes('T') ? 'off' : nodes.some(n => n.angle === 'T') ? 'found' : 'none';
  return {
    schema_version: '0.3.0', id, edition, query, tribe, nodes, tension,
    filters: { days: opts.days ?? [], types: opts.types ?? [] }, source: 'mine', engine: `ondevice@${version}`, createdAt,
  };
}

/**
 * The "topic" screen (a word, not a question; model 12/02d) → an Arc of its themes' talks, with the themes and the
 * "Off your map" talks beside it (not in the contract). Each talk's angle is the engine's own verdict on the topic
 * (judgeKeys); a talk it gives no verdict keeps the topic's quote as a Reframe, since a theme talk is another side of it.
 */
export async function toTopicArc(eng, res, query, opts, { id, createdAt, edition, version, abstractOf, uses = () => true }) {
  const tribe = tribeId(res.tribe);
  if (!tribe) throw new Error(`ondevice: no tribe for "${query}"`);
  const key = i => `${edition}:${i}`;
  const mixes = res.mixes ?? [];
  // no theme made up to reach three: none when no talk uses the word, and only themes with a talk that uses it
  const themes = res.matching === 0 ? [] : mixes.filter(m => m.tag === 'theme' && m.ids?.length && [...m.ids, ...(m.pool ?? [])].some(uses))
    .map(m => ({ name: m.name, desc: m.desc ?? '', keys: m.ids.map(key) }));
  const words = keyWords(query), title = new Map((res.nodes ?? []).map(n => [n.id, n.title]));
  const wild = (mixes.find(m => m.tag === 'wild')?.ids ?? []).filter(i => !titleHas(title.get(i), words)).map(key);
  const keys = [...new Set(themes.flatMap(t => t.keys))];
  const judged = await judgeKeys(eng, query, keys, edition, abstractOf);
  const byId = new Map((res.nodes ?? []).map(n => [key(n.id), n]));
  const nodes = keys.map((k, i) => judged[i] ?? (byId.get(k) && toNode({ ...byId.get(k), angle: 'reframe', subtype: 'subject',
    why: { sentence: byId.get(k).quote && { start: byId.get(k).quote.start, end: byId.get(k).quote.end } } }, edition, abstractOf))).filter(Boolean);
  return {
    arc: {
      schema_version: '0.3.0', id, edition, query, tribe, nodes, tension: nodes.some(n => n.angle === 'T') ? 'found' : 'none',
      filters: { days: opts.days ?? [], types: opts.types ?? [] }, source: 'mine', engine: `ondevice@${version}`, createdAt,
    },
    themes, wild,
  };
}

/** The "angles" screen's chips → 08 topics per angle. The chip id goes back to the engine as `chips`. */
// the engine writes chips in sentence case, acronyms too ("Ai assistance"): put the field's acronyms back
const ACRONYM = { ai: 'AI', vr: 'VR', ar: 'AR', xr: 'XR', mr: 'MR', llm: 'LLM', llms: 'LLMs', hci: 'HCI', ui: 'UI', ux: 'UX', ml: 'ML', nlp: 'NLP', iot: 'IoT', bci: 'BCI', eeg: 'EEG', gpt: 'GPT' };
export const chipLabel = t => t.replace(/\b[A-Za-z]+\b/g, w => ACRONYM[w.toLowerCase()] ?? w);
export const toTopics = res => Object.fromEntries(['S', 'R', 'T'].map(a => [a, (res.angles.find(x => x.key === ANGLE_KEY[a])?.chips ?? []).map(c => ({ id: c.id, label: chipLabel(c.label) }))]));

/** The "ask" screen's tribe → tribeOf. runnerUp: the second tribe, first in 11's Change list. */
export function toTribe(res) {
  const tribe = tribeId(res.tribe);
  if (!tribe) throw new Error('ondevice: the engine gave no tribe');
  return { tribe, confidence: res.tribe.margin ?? 0, runnerUp: tribeId(res.tribe.runner_up) ?? undefined, matching: res.matching, offTopic: !!res.warning };
}

/** Talk ids from our keys of this edition. */
export const idsOf = (keys, edition) => keys.filter(k => k.startsWith(`${edition}:`)).map(k => Number(k.slice(edition.length + 1)));

/**
 * 15 search (user 11/25 「A로 하고」): the engine's own angle for each talk the person found, null when it is not about
 * the question. As the edit screen's own search and swap: the Arc's judged pool first (so a talk the chips offer reads
 * the same here), else judge() alone, whose null is the edit screen's "Not about your question". The quote comes from
 * the node screen. Results line up with `keys`. eng: the loaded angle engine; uses its _arcQuestion, _judged and _ids,
 * the calls its edit screen makes (Wonjune to confirm).
 */
export async function judgeKeys(eng, query, keys, edition, abstractOf) {
  const q = await eng._arcQuestion({ question: query }, true);
  const [judged] = await eng._judged(q, eng._types(eng._formats({ formats: formatsOf([]) })));
  const byItem = new Map(judged);
  const out = [];
  for (const key of keys) {
    const [id] = idsOf([key], edition);
    let i = null;
    try { if (id != null) i = eng._ids([id], 'keys')[0]; } catch { /* an id the model does not have */ }
    const v = i == null ? null : byItem.get(i) || eng.judge(i, q);
    const n = v && await eng.handle({ screen: 'node', question: query, id, angle: v.angle });
    out.push(judgedNode(v, n, edition, abstractOf));
  }
  return out;
}
/** One verdict and its node screen → ArcNode, or null (no verdict: not about the question). */
export const judgedNode = (v, n, edition, abstractOf) =>
  v ? toNode({ ...n, angle: v.angle, subtype: v.subtype ?? n.subtype }, edition, abstractOf) : null;
