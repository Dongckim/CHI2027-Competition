// "Why go" for one talk (stage C1, docs/stages/C1-why.md): the one schema the server asks Claude for, the checks the app runs
// on every answer before showing it, and the screen lines made from it. Pure and SDK-free: the app, the server function
// (functions/why.mjs) and the build script share it, and no key or SDK ever reaches the bundle.
// Every word on screen that is not a fixed template word comes verbatim from the talk's own abstract; an answer that fails
// any check is dropped and that talk keeps the engine's result (사용자 결정 12/02 「하나라도 실패 → 그 발표는 엔진 결과」).

export const VERDICTS = ['agrees', 'depends', 'new_angle', 'unrelated'];
export const WHY_TYPES = ['tests_your_question', 'shows_the_limit', 'same_goal_new_method', 'different_people', 'opposite_result'];
export const ASK_MAX = 120;
export const SLOT_MAX = 80;

/** What Claude must return for one talk (output_config.format; the API takes no maxLength, so lengths are checked below). */
export const WHY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'card', 'highlight', 'why_type', 'why_slots', 'ask_them'],
  properties: {
    verdict: { type: 'string', enum: VERDICTS },
    card: { type: 'integer', description: 'The number of the result card that answers the question.' },
    highlight: { type: 'string', description: 'A phrase copied character for character from that card\'s sentence.' },
    why_type: { type: 'string', enum: WHY_TYPES },
    why_slots: { type: 'array', items: { type: 'string' }, description: 'Words copied character for character from the abstract, one per {n} in the line.' },
    ask_them: { type: 'string', description: 'One question to ask the authors, at most 120 characters, ending with "?".' },
  },
};

// The line in a list and on 14 (사용자 「목록 한 줄 이유 = why_type 틀 + slots」): fixed words, slots from the abstract.
export const LINE = {
  tests_your_question: 'Tests your question with {0}.',
  shows_the_limit: 'Shows where it stops: {0}.',
  same_goal_new_method: 'Same goal, another way: {0}.',
  different_people: 'Same question, asked of {0}.',
  opposite_result: 'Found the opposite: {0}.',
};
// a line that says the opposite of the verdict would put a wrong sentence on screen (해석(확인 전))
const FITS = {
  agrees: ['tests_your_question', 'same_goal_new_method', 'different_people'],
  depends: ['shows_the_limit', 'different_people', 'tests_your_question'],
  new_angle: ['same_goal_new_method', 'different_people', 'shows_the_limit'],
  unrelated: WHY_TYPES,
};
const slotsIn = t => (t.match(/\{\d\}/g) ?? []).length;
const squash = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const len = s => Array.from(s).length; // characters as people count them, not UTF-16 units
const numbers = s => String(s).match(/\d+(?:[.,]\d+)*/g) ?? [];

/**
 * The app's checks on one answer (사용자 12/02): the card is one of this talk's result cards, the highlight is inside that
 * card's sentence word for word, every slot (so every word and number in it) is in the abstract word for word, and
 * ask_them is one question of at most 120 characters. Also: the line fits the verdict, and a number in ask_them is in the
 * abstract (the only free text, and it can be posted to Q&A; 해석(확인 전)).
 * cand: { cards: [{ n, status, sentence }] }, abstract: our abstract (the one 14 shows). → { ok, why } (why = first failure)
 */
export function checkWhy(out, cand, abstract) {
  const fail = why => ({ ok: false, why });
  if (!out || typeof out !== 'object') return fail('no answer');
  if (!VERDICTS.includes(out.verdict) || !WHY_TYPES.includes(out.why_type)) return fail('unknown verdict or type');
  const card = cand.cards.find(c => c.n === out.card);
  if (!card || card.status !== 'result') return fail('card is not a result card');
  const ab = squash(abstract);
  if (!ab.includes(squash(card.sentence))) return fail('card sentence not in our abstract');
  const hl = squash(out.highlight);
  if (!hl || !squash(card.sentence).includes(hl)) return fail('highlight not in the sentence');
  const slots = Array.isArray(out.why_slots) ? out.why_slots.map(squash) : [];
  if (slots.length < slotsIn(LINE[out.why_type])) return fail('missing slot');
  if (slots.some(s => !s || len(s) > SLOT_MAX || !ab.includes(s))) return fail('slot not in the abstract');
  if (!FITS[out.verdict].includes(out.why_type)) return fail('line does not fit the verdict');
  const ask = squash(out.ask_them);
  if (!ask.endsWith('?') || len(ask) > ASK_MAX || (ask.match(/\?/g) ?? []).length > 1) return fail('ask_them is not one short question');
  if (numbers(ask).some(n => !ab.includes(n))) return fail('number in ask_them not in the abstract');
  return { ok: true, why: null };
}

/** The list line: the template with its slots, or null for an unrelated talk (no reason to give; sample 12/02 showed one).
 * Only call on an answer checkWhy passed. */
export const whyLine = out => out.verdict === 'unrelated' ? null : LINE[out.why_type].replace(/\{(\d)\}/g, (_, i) => squash(out.why_slots[Number(i)]));

/** Where the highlight sits in our abstract, as UTF-16 offsets for a <mark> (null when not found). */
export function highlightAt(abstract, out, cand) {
  const sentence = cand.cards.find(c => c.n === out.card)?.sentence ?? '';
  const s = abstract.indexOf(sentence);
  const h = s < 0 ? -1 : sentence.indexOf(out.highlight);
  return h < 0 ? null : { start: s + h, end: s + h + out.highlight.length };
}

/**
 * A session's reason, by code (사용자 「세션 이유는 LLM 없이 코드로」): how many of its talks answer the question, from
 * the verdicts already shown. talks: [{ verdict }] of one session in your mixes.
 */
export function sessionReason(talks) {
  const n = t => talks.filter(x => x.verdict === t).length;
  const yes = n('agrees'), dep = n('depends');
  if (yes + dep >= 2) return `${yes + dep} talks answer your question. Stay for ${yes + dep === 2 ? 'both' : 'all of them'}.`;
  if (yes + dep === 1 && talks.length > 1) return 'One talk answers your question; the others are nearby angles.';
  return null;
}
