// What v7 keeps on this phone (DeviceState `v7`, beside the Arc list in IndexedDB): which question is open, Saved (♡),
// My day, overlaps sorted, the wildcards found for each question, consent for live translation, and the paper the person
// presents. Nothing here leaves the phone. Heard talks and "not relevant" use the Arc fields that already exist (draft.js).
import { update, useDevice, currentState, type DeviceState } from '../state/useDevice';
import type { Theme } from '../engine/types';
export type WhyOut = { verdict: string; card: number; highlight: string; explanation: string; ask_them: string; sentence: string; model: string };

export type V7 = {
  current: string | null;            // the open question (Arc id)
  saved: string[];                   // ♡ talk keys
  day: string[];                     // My day talk keys
  choice: Record<string, string>;    // overlap "a|b" → the key kept
  skip: string[];                    // talks skipped by an overlap choice
  wild: Record<string, string[]>;    // Arc id → wildcard keys (kept here, not in the Arc contract: see B1 plan §5)
  friends: string[];                 // received Arc ids added from a friend (Home chip row, marked "friend")
  consent: boolean;                  // live translation consent (33), asked once
  presenting: string | null;         // paper key when started from "I have a paper at CHI"
  welcomed: boolean;                 // 01 seen: opening the app goes Home
  asked: string[];                   // ids of questions this phone posted to authors (37 "questions asked"; the server keeps no name)
  themes: Record<string, Theme[]>;   // Arc id → the library themes of a topic (model 12/02d), outside the Arc contract like wild
  anyway: Record<string, string>;
  also: Record<string, string>;
  why: Record<string, Record<string, WhyOut>>;
  picks: Record<string, string[]>;
  added: Record<string, Record<string, string[]>>;
  // stage D1 (사용자 결정 12/03, docs/handoff/designer.md §41): phone only, outside the Arc contract
  hidden: string[];                  // question ids switched off in My CHI's Questions sheet (overlaps still count them)
  origin: Record<string, string>;    // talk key → the question (Arc id) it was added to your day from
  view: Record<string, 'mix' | 'day'>; // question id → the last view chosen on Home (By mix is the default)
  recent: string[];                  // question ids, last opened first (the chip row's order)
  me: string | null;                 // the author picked at "I have a paper at CHI" (person key)
  mine: string[];                    // every paper of that author at CHI; only the ones picked at 07r are "Your talk" and in your day
  paperOf: Record<string, string>;   // question id → the paper it was started from (07p → 07r)
  whenSet: boolean;                  // 09 When are you at CHI answered once: later questions skip it (사용자 12/03 「처음 한 번만」)
  askedOn: Record<string, { talk: string; text: string; at: number }>; // question id → the talk it was posted to, its words, when (After CHI)
  fromPaper: string | null;          // the paper of the question being made now; moved into paperOf when it is saved // Arc id → mix id → talks you put in that mix that ARC reads as off the question (shown there, not counted)   // Arc id → talk keys added from Search: the "My picks" mix of that question (phone only) // Arc id → talk key → Claude's checked answer (stage C1); phone only, outside the contract      // Arc id → a second neighbourhood (tribe id) the question is also close to; phone only, the Arc keeps one tribe    // "arcId|talk" → the angle ARC read for a talk put in another mix with Add anyway (15 shows only that tag)
};
const EMPTY: V7 = { current: null, saved: [], day: [], choice: {}, skip: [], wild: {}, friends: [], consent: false, presenting: null, welcomed: false, asked: [], anyway: {}, themes: {}, also: {}, why: {}, picks: {}, added: {},
  hidden: [], origin: {}, view: {}, recent: [], me: null, mine: [], paperOf: {}, fromPaper: null, askedOn: {}, whenSet: false };

export const v7Of = (s: DeviceState): V7 => ({ ...EMPTY, ...((s as DeviceState & { v7?: Partial<V7> }).v7 ?? {}) });
export const useV7 = () => v7Of(useDevice());
/** Where a new question goes next: When the first time, then straight to building (the days are shared by every question). */
export const makePath = () => (v7Of(currentState()).whenSet ? 'building' : 'when');
export const setV7 = (change: (v: V7) => Partial<V7>) => update(s => ({ ...s, v7: { ...v7Of(s), ...change(v7Of(s)) } }));

const without = (list: string[], keys: string[]) => list.filter(k => !keys.includes(k));
const withAll = (list: string[], keys: string[]) => [...list, ...keys.filter(k => !list.includes(k))];

export const toggleSaved = (key: string) => setV7(v => ({ saved: v.saved.includes(key) ? without(v.saved, [key]) : [...v.saved, key] }));
/** Into your day; `from` is the question it was added from (My CHI shows its name on the row). */
export const addToDay = (keys: string[], from?: string | null) => setV7(v => ({ day: withAll(v.day, keys), skip: without(v.skip, keys),
  ...(from ? { origin: { ...v.origin, ...Object.fromEntries(keys.filter(k => !v.origin[k]).map(k => [k, from])) } } : {}) }));
/** Your own talks at CHI (the author picked at 07p); an older phone kept only the one paper. */
/** The papers picked at 07r: "Your talk" (the feed names authors, not who presents, so nothing says "presenting"). */
export const mineOf = (v: V7) => [...new Set([...Object.values(v.paperOf), v.presenting, v.fromPaper].filter((k): k is string => !!k))];
/** The author's other papers: listed in After CHI with + Add, never added on their own (사용자 12/03). */
export const otherPapersOf = (v: V7) => { const own = mineOf(v); return v.mine.filter(k => !own.includes(k)); };
export const setView = (id: string, view: 'mix' | 'day') => setV7(v => ({ view: { ...v.view, [id]: view } }));
export const toggleHidden = (id: string) => setV7(v => ({ hidden: v.hidden.includes(id) ? without(v.hidden, [id]) : [...v.hidden, id] }));
/** Keep one of two talks that overlap: the other leaves your day for Saved (사용자 결정 6), and Undo puts both back as they were. */
export const keepOne = (keep: string, drop: string) => {
  let before: Pick<V7, 'day' | 'saved' | 'choice'> | null = null;
  setV7(v => { before = { day: v.day, saved: v.saved, choice: v.choice }; return { day: without(v.day, [drop]), saved: withAll(v.saved, [drop]), choice: { ...v.choice, [[keep, drop].sort().join('|')]: keep } }; });
  return () => { if (before) { const b = before; setV7(() => b); } };
};
export const removeFromDay = (keys: string[]) => setV7(v => ({ day: without(v.day, keys) }));
export const setCurrent = (id: string | null) => setV7(v => ({ current: id, ...(id ? { recent: [id, ...v.recent.filter(x => x !== id)].slice(0, 40) } : {}) })); // the chip row is last opened first
export const setWild = (arcId: string, keys: string[]) => setV7(v => ({ wild: { ...v.wild, [arcId]: keys } }));
export const setThemes = (arcId: string, themes: Theme[]) => setV7(v => ({ themes: { ...v.themes, [arcId]: themes } }));
export const setAlso = (arcId: string, tribe: string) => setV7(v => ({ also: { ...v.also, [arcId]: tribe } }));
export const setWhy = (arcId: string, key: string, out: WhyOut) => setV7(v => ({ why: { ...v.why, [arcId]: { ...v.why[arcId], [key]: out } } }));
/** Search +: into the open question's My picks (made by the first one, so Home shows the new folder appear). */
export const addPick = (arcId: string, key: string) => setV7(v => {
  const had = v.picks[arcId] ?? [];
  if (had.includes(key)) return {};
  if (!had.length) { try { sessionStorage.setItem('v7.pickNew', arcId); } catch { /* no storage */ } }
  return { picks: { ...v.picks, [arcId]: [key, ...had] } };
});
export const removePick = (arcId: string, key: string) => setV7(v => ({ picks: { ...v.picks, [arcId]: (v.picks[arcId] ?? []).filter(k => k !== key) } }));
export const addToMix = (arcId: string, mixId: string, key: string) => setV7(v => ({ added: { ...v.added, [arcId]: { ...v.added[arcId], [mixId]: [...new Set([...(v.added[arcId]?.[mixId] ?? []), key])] } } }));
export const removeFromMix = (arcId: string, mixId: string, key: string) => setV7(v => ({ added: { ...v.added, [arcId]: { ...v.added[arcId], [mixId]: (v.added[arcId]?.[mixId] ?? []).filter(k => k !== key) } } }));
export const pairKey = (a: string, b: string) => [a, b].sort().join('|');
/** Keep one of two overlapping talks: it goes to My day, the other is skipped. */
export const choose = (pair: string, keep: string) => setV7(v => {
  const other = pair.split('|').find(k => k !== keep)!;
  return { choice: { ...v.choice, [pair]: keep }, skip: withAll(without(v.skip, [keep]), [other]), day: withAll(without(v.day, [other]), [keep]) };
});
export const unchoose = (pair: string) => setV7(v => {
  const { [pair]: _gone, ...rest } = v.choice; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { choice: rest, skip: without(v.skip, pair.split('|')) };
});
