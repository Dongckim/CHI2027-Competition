// A question's Arc as v7 shows it: four mixes (Agrees = S, It depends = T, New angle = R, Wildcard = the engine's
// wildcards kept on this phone). A topic (a word, not a question) shows themes instead: the programme's own sessions the
// talks come from, largest first, plus the wildcards. Titles are fixed per kind until Claude names mixes
// (docs/handoff/claude-api-plan.md); nothing here is made up per question.
import type { Arc, ArcNode } from '../engine';
import type { Theme } from '../engine/types';
import { isTopic } from '../arc/topic.js';
import type { Kind } from './ui';
import type { Programme } from './programme';

export type Mix = { id: string; kind: Kind; title: string; sub: string; keys: string[] };

const KIND_OF: Record<ArcNode['angle'], Kind> = { S: 'agree', T: 'depends', R: 'angle' };
export const kindOfNode = (n: ArcNode): Kind => KIND_OF[n.angle];
export const TITLE: Record<Exclude<Kind, 'theme'>, string> = {
  agree: 'Closest to your question',
  pick: 'My picks',
  depends: 'In another setting',
  angle: 'Another lens',
  wild: 'Wildcard',
};
export const SUB: Record<Kind, string> = {
  agree: 'Talks that study what you asked most directly',
  depends: 'The same idea under other conditions',
  angle: 'Other people, measures or ways of looking',
  wild: 'Outside your question, worth a look',
  theme: 'One part of the topic',
  pick: 'Talks you added from Search',
};
/** The longer line on 15 under the cover (prototype WHAT). */
export const WHAT: Record<Kind, string> = {
  agree: 'Their abstracts study what you asked most directly.',
  depends: 'They study the same idea under other conditions or with other people. Hear these to know where it holds.',
  angle: 'Same topic, seen through another lens: other people, other measures, other ways of looking.',
  wild: 'Not about your question. ARC picked them for a method or idea you could borrow.',
  theme: 'ARC grouped these talks because they study the same part of the topic.',
  pick: 'You added these from Search. They stay with this question on this phone.',
};
export const PLAIN: Record<Kind, string> = { agree: 'closest', depends: 'in another setting', angle: 'other lenses', wild: 'wildcards', theme: 'themes', pick: 'picks' };
const ONE: Record<Kind, string> = { agree: 'closest', depends: 'in another setting', angle: 'another lens', wild: 'wildcard', theme: 'theme', pick: 'pick' };
// "How do blind people use …?" has no yes or no: the Agrees talks answer it head-on (UX review 12/02, production)
export const isOpenQuestion = (q: string) => /^\s*(how|what|why|which|who|whom|where|when|in what|to what)\b/i.test(q);
/** "4 closest", "1 in another setting", "1 wildcard" (review 12/02: "1 wildcards"). */
export const plainOf = (k: Kind, n: number, _query = '') => (n === 1 ? ONE[k] : PLAIN[k]); // the same words for every question (V12 P0-3)

// The answer bar everywhere (Home, the share preview, the OG picture): agree · depends · new angle · wildcard · your picks, in
// that order (link.js BAR), the link carrying the last two so all three draw the same bar (사용자 12/03 「WildCard랑 mypick도
// 그래프바에 같이 그려지고, 계속 실시간 반영되는 느낌으로 … OG Image도 마찬가지」).
export const BAR_KINDS: Kind[] = ['agree', 'depends', 'angle', 'wild', 'pick'];

export const modeOf = (arc: Pick<Arc, 'query'>) => (isTopic(arc.query) ? 'topic' : 'question') as 'topic' | 'question';

/** Your picks (Search +) as a mix, first when there are any; outside the engine and the contract (DeviceState v7.picks). */
export const picksMix = (keys: string[] | undefined, title = 'My picks'): Mix[] => (keys?.length ? [{ id: 'P', kind: 'pick', title, sub: title === 'My picks' ? SUB.pick : 'Talks your friend added to this question', keys }] : []);

export function mixesOf(arc: Arc, wild: string[], p: Programme | null, themes?: Theme[]): Mix[] {
  // the days you picked in 09: the engine also returns talks from other days (as things to read) and its wildcards do not
  // look at days, so a Wednesday question showed Tue, Thu and Fri talks (사용자 12/04 「수욜만 했는데 왜 화욜 목욜꺼도」).
  // Talks on another day stay out; a talk with no time yet stays in (it may be that day)
  const days = arc.filters?.days ?? [];
  if (p && days.length) {
    const onDay = (k: string) => { const d = p.talk(k)?.day; return !d || days.includes(d); };
    arc = { ...arc, nodes: arc.nodes.filter(n => onDay(n.key)) };
    wild = wild.filter(onDay);
  }
  const wildMix: Mix = { id: 'W', kind: 'wild', title: TITLE.wild, sub: SUB.wild, keys: wild.filter(k => !arc.nodes.some(n => n.key === k)) };
  // a topic with the library's themes (model 12/02d): the corners its talks sit in, named and described by the library
  const have = new Set(arc.nodes.map(n => n.key));
  const named = modeOf(arc) === 'topic' ? themes?.map((t, i): Mix => ({ id: `t${i}`, kind: 'theme', title: t.name, sub: t.desc, keys: t.keys.filter(k => have.has(k)) })).filter(m => m.keys.length) : undefined;
  if (named?.length) return [...named, wildMix].filter(m => m.keys.length);
  if (modeOf(arc) === 'topic' && p) {
    const by = new Map<string, string[]>();
    for (const n of arc.nodes) { const s = p.talk(n.key)?.session ?? 'Other talks'; by.set(s, [...(by.get(s) ?? []), n.key]); }
    // biggest first; the catch-all "Other talks" never leads
    const themes = [...by.entries()].sort((a, b) => Number(a[0] === 'Other talks') - Number(b[0] === 'Other talks') || b[1].length - a[1].length).slice(0, 3)
      .map(([name, keys], i): Mix => ({ id: `t${i}`, kind: 'theme', title: name, sub: `${keys.length} talk${keys.length === 1 ? '' : 's'} from this session`, keys }));
    return [...themes, wildMix].filter(m => m.keys.length);
  }
  const of = (a: ArcNode['angle']) => arc.nodes.filter(n => n.angle === a).map(n => n.key);
  return ([['S', 'agree'], ['T', 'depends'], ['R', 'angle']] as const)
    // one name for every kind of question: no "answer it" for how/what/why questions (V12 P0-3, not a judgment of the work)
    .map(([a, kind]): Mix => ({ id: a, kind, title: TITLE[kind], sub: SUB[kind], keys: of(a) }))
    .concat(wildMix);
}

/** Kind of one talk within an Arc (or wildcard), for its tag. */
export const kindIn = (arc: Arc, wild: string[], key: string): Kind | undefined => {
  const n = arc.nodes.find(x => x.key === key);
  if (n && modeOf(arc) === 'topic') return 'theme'; // a word has no yes or no: its talks are parts of the topic
  return n ? kindOfNode(n) : wild.includes(key) ? 'wild' : undefined;
};
