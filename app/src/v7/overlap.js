// Which talks clash in time (stage D1, 사용자 결정 5 「"30분 이내" 말고 실제 시간 구간이 겹칠 때만 (시작 ~ 시작+발표 길이, 앱의 예상
// 시각 사용). 같은 방이면 겹침 아님」). Pure: the screens pass the talks; the times are the app's own estimates (programme.ts).
// Always across every question, including ones hidden in My CHI's Questions sheet: your day is one day.

/** @typedef {{ key: string, start: number | null, end: number | null, roomKey: string | null }} Slot */

/** Two talks clash when their time spans overlap and they are in different rooms. Touching ends (one ends as the next starts,
 *  as talks of one session do) are not a clash; neither is the same room (you are already there). */
/** @param {Slot} a @param {Slot} b */
export function clash(a, b) {
  if (a.key === b.key || a.start == null || b.start == null || a.end == null || b.end == null) return false;
  if (a.roomKey && a.roomKey === b.roomKey) return false;
  return a.start < b.end && b.start < a.end;
}

/** Pairs of talks in your day that clash, earliest first; a pair already settled with Keep is left out. */
/** @param {Slot[]} day @param {Record<string, string>} [settled] @returns {[Slot, Slot][]} */
export function dayClashes(day, settled = {}) {
  const s = [...day].filter(t => t.start != null).sort((a, b) => a.start - b.start);
  /** @type {[Slot, Slot][]} */
  const out = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && s[j].start < s[i].end; j++) {
    if (clash(s[i], s[j]) && !settled[[s[i].key, s[j].key].sort().join('|')]) out.push([s[i], s[j]]);
  }
  return out;
}

/** The first talk of your day that a suggested talk would clash with (for "Overlaps your 14:20: …"), or null. */
/** @param {Slot} t @param {Slot[]} day @returns {Slot | null} */
export function clashWith(t, day) {
  return [...day].sort((a, b) => (a.start ?? 0) - (b.start ?? 0)).find(d => clash(t, d)) ?? null;
}
