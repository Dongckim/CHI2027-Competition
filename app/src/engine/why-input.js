// One talk as /api/why gets it (stage C1), built from Wonjune's engine: title, abstract, where and when, and its finding
// cards. Card numbers are the engine's own card order + 1 (two cards can share one sentence), sentences are cut by code
// point as the engine counts (an abstract with "𝑛" would otherwise shift). Runs where the engine runs: the worker (once the
// app is connected), the build script and the sample. No SDK, no network.

const DIRECTION = { increase: 'increases', decrease: 'decreases', no_effect: 'no effect', mixed: 'mixed', associated: 'related' };
const cut = (ab, [a, b]) => (/[\uD800-\uDBFF]/.test(ab) ? Array.from(ab).slice(a, b).join('') : ab.slice(a, b));

/** eng: a loaded Angles engine; id: the talk id (number). → candidate or null when the engine does not know it. */
export function whyCandidate(eng, id) {
  const i = eng.pos.get(id);
  if (i == null) return null;
  const item = eng.items[i], info = eng.info.get(i) ?? {};
  const slot = (eng.arc.slots.get(i) || [null])[0] || null;
  const c = eng.arc._card(i, slot);
  const phrase = k => (k != null && k >= 0 ? eng.phrases[k] ?? '' : '');
  const cards = (info.cards ?? []).map((cd, k) => ({
    n: k + 1, status: cd.st, factor: phrase(cd.f), outcome: phrase(cd.o), direction: DIRECTION[cd.e] ?? cd.e ?? '',
    population: phrase(cd.p), sentence: cd.s ? cut(item.abstract, cd.s) : '',
  }));
  return {
    id, title: item.title, abstract: item.abstract, cards,
    session: c.session ?? null, when: [c.day_label, c.time].filter(Boolean).join(' ') || null, room: c.room ?? null,
  };
}

/** The cards Claude reads: this talk's own results only (background, aims and claims are never a reason). */
export const resultCards = cand => cand.cards.filter(c => c.status === 'result' && c.sentence);
