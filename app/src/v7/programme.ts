// The programme as v7 screens read it: one Talk per key (title, first author, when, room, kind), conference days, and the
// walk between two rooms on the official plan (metres → minutes, app/src/venue). Times are shown in the venue's zone.
import { useEffect, useState } from 'react';
import current from '../../../data/build/app-data/chi2026/current.json';
import { loadSchedule, loadAbstracts, type Schedule } from '../data/load';
import { firstSlot, weekdayOf, abstractFileDay } from '../explore/format';
import { venueClock } from '../time.js';
import { localDay } from '../planner/plan.js';
import { walkSummary } from '../arc/talk.js';
import { REGISTRATION } from '../venue/walk.js';

export const DAYS: string[] = current.days; // conference days, YYYY-MM-DD at the venue
export const LENGTH_MIN = 15;               // fallback talk length when a slot has no end

export type Talk = {
  key: string; title: string; kind: string; doi: string | null;
  first: string | null;     // first author's name (feed "Name · Institution")
  firstFull: string | null; // with institution
  start: number | null; end: number | null; day: string | null;
  weekday: string; clock: string; when: string; // "Tue" · "10:40" · "Tue 10:40"
  room: string; roomKey: string | null; sessionKey: string | null; session: string | null;
};
type RawPaper = { title: string; feedType: string; doi: string | null; first?: string | null; slots: { start: number | null; end: number | null; roomKey: string; sessionKey: string }[] };

/** "P1 - Room 116" → "Room 116"; the poster hall → "Posters". */
export const roomName = (name: string) => {
  const room = name.match(/Room\s+(\S+)/i)?.[1];
  return room ? `Room ${room}` : /posters?/i.test(name) ? 'Posters' : name.replace(/^[A-Z]\d+ - /, '');
};

export function makeProgramme(s: Schedule) {
  const tz: string = s.meta.timeZone;
  const cache = new Map<string, Talk | null>();
  const talk = (key: string): Talk | null => {
    if (cache.has(key)) return cache.get(key)!;
    const p = s.index.papers.get(key) as RawPaper | undefined;
    let t: Talk | null = null;
    if (p) {
      const slot = firstSlot(p.slots as never) as RawPaper['slots'][number] | null;
      const start = slot?.start ?? null;
      const sess = slot ? (s.index.sessions.get(slot.sessionKey) as { name?: string } | undefined) : undefined;
      const room = slot ? (s.index.rooms.get(slot.roomKey) as { name: string } | undefined)?.name ?? '' : '';
      t = {
        key, title: plain(p.title), kind: p.feedType, doi: p.doi ?? null,
        first: p.first ? p.first.split(' · ')[0] : null, firstFull: p.first ?? null,
        start, end: slot ? slot.end ?? (start != null ? start + LENGTH_MIN * 60000 : null) : null,
        day: start != null ? localDay(start, tz) : null,
        weekday: start != null ? weekdayOf(start, tz) : '', clock: start != null ? venueClock(start, tz) : '',
        when: start != null ? `${weekdayOf(start, tz)} ${venueClock(start, tz)}` : 'Time to be announced',
        room: room ? roomName(room) : '', roomKey: slot?.roomKey ?? null, sessionKey: slot?.sessionKey ?? null, session: sess?.name ?? null,
      };
    }
    cache.set(key, t);
    return t;
  };
  /** Minutes on foot between two rooms (from Registration when `from` is null); null when the plan has no route. */
  const walk = (from: string | null, to: string | null) => {
    if (!to) return null;
    const w = walkSummary(s.venue, s.venueMap, from ?? REGISTRATION, to) as { minutes: [number, number] } | null;
    return w ? Math.max(1, Math.round(w.minutes[1])) : null;
  };
  /** Every scheduled talk key (search, add talks). */
  const keys = () => [...s.index.papers.keys()] as string[];
  return { tz, talk, walk, keys, schedule: s };
}
export type Programme = ReturnType<typeof makeProgramme>;

let made: Programme | null = null;
let failedOnce = false;
/** The programme, or null while it loads. A failed load (offline before the first visit saved it) says so once and tries
 *  again when the phone is back online, so a screen never waits on "Loading…" for nothing. */
export function useProgramme(): Programme | null {
  const [p, setP] = useState<Programme | null>(made);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (made) { setP(made); return; }
    let live = true;
    loadSchedule().then(s => { made = makeProgramme(s); if (live) setP(made); }, () => {
      if (!failedOnce) { failedOnce = true; import('./shell').then(m => m.toast("Couldn't load the CHI programme. Connect to the internet and it will load.")); }
      const again = () => { if (live) setAttempt(a => a + 1); };
      addEventListener('online', again, { once: true });
    });
    return () => { live = false; };
  }, [attempt]);
  return p;
}

/** Text from the feed as the screen shows it: ligatures as letters (NFKC: ﬀ → ff) and the one private-use glyph a PDF font
 *  left in a title (U+E03C for "tt", chi2026:225570 "A\uE03Cention"; the only one in chi2023–2026) as "tt". The feed and
 *  data/build stay as published (V13). */
export const plain = (s: string) => s.normalize('NFKC').replace(/\uE03C/g, 'tt');

/** The abstract of a talk (one day file per day, cached by load.ts). */
export async function abstractOf(p: Programme, key: string): Promise<string | null> {
  const raw = p.schedule.index.papers.get(key) as RawPaper | undefined;
  if (!raw) return null;
  const all = await loadAbstracts(abstractFileDay(raw.slots as never, p.tz));
  return all[key] ?? null;
}

/** "Tuesday, Apr 14" for a conference day. */
export const longDay = (day: string) => new Intl.DateTimeFormat('en', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' }).format(new Date(`${day}T12:00:00Z`));
export const shortDay = (day: string) => new Intl.DateTimeFormat('en', { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${day}T12:00:00Z`));
export const dateNum = (day: string) => Number(day.slice(8));
export const initials = (name: string | null) => (name ?? '').split(/\s+/).filter(Boolean).map(w => w[0]).filter(c => /\p{Lu}/u.test(c)).slice(0, 2).join('') || '·';

/** "CHI talks": every talk with a time in the programme. The one number for the whole programme on every screen (사용자 12/03
 *  「"talks" = 시간 배정된 발표 전체」). */
const chiCount = new WeakMap<Programme, number>();
export const chiTalks = (p: Programme) => { let n = chiCount.get(p); if (n == null) { n = p.keys().filter(k => p.talk(k)?.start != null).length; chiCount.set(p, n); } return n; };
/** The conference days a set of talks falls on, in order, with how many on each: [{ day, label: 'Mon 13', n: 3 }]. Talks with no slot are left out. */
export function daysOf(p: Programme | null, keys: string[]) {
  if (!p) return [];
  const n = new Map<string, number>();
  for (const k of keys) { const d = p.talk(k)?.day; if (d) n.set(d, (n.get(d) ?? 0) + 1); }
  return [...n].sort(([a], [b]) => a.localeCompare(b)).map(([day, c]) => ({ day, label: `${shortDay(day)} ${dateNum(day)}`, n: c }));
}
/** "Mon 13 – Fri 17" (or one day), for a line under a question. */
export const daySpan = (d: { label: string }[]) => (!d.length ? null : d.length === 1 ? d[0].label : `${d[0].label}–${d[d.length - 1].label}`);
