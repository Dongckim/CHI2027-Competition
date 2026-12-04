// Stage D1 (사용자 결정 12/03, docs/handoff/designer.md §41): the day view of one question on Home (By day), and the parts My CHI
// shares with it: the five-day grid, the "Choose one" card for two talks of your day that overlap, and the line under a
// suggestion that would overlap your day. Overlaps come from overlap.js and always count every question (hidden ones too).
import { useState, type ReactNode } from 'react';
import { useArcs } from '../../arc/store';
import type { Arc } from '../../engine';
import { localDay } from '../../planner/plan.js';
import { clashWith, dayClashes } from '../overlap.js';
import { Fine, TalkItem, toast, type Question } from '../shell';
import { KIND, type Kind } from '../ui';
import { useV7, keepOne, mineOf, type V7 } from '../state';
import { DAYS, longDay, shortDay, dateNum, type Programme, type Talk } from '../programme';
import { kindIn } from '../mixes';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cut = (s: string, n = 44) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
export const slotOf = (t: Talk) => ({ key: t.key, start: t.start, end: t.end, roomKey: t.roomKey });
const talksOf = (p: Programme, keys: string[]) => keys.map(k => p.talk(k)).filter((t): t is Talk => !!t);

/** Which question a talk of your day belongs to: the one it was added from, else the first question whose mixes hold it. */
export function useQuestionOf(v: V7) {
  const arcs = useArcs() ?? [];
  const mine = arcs.filter(a => a.source === 'mine' || v.friends.includes(a.id));
  return (k: string): Arc | null => mine.find(a => a.id === v.origin[k]) ?? mine.find(a => a.nodes.some(n => n.key === k) || (v.picks[a.id] ?? []).includes(k) || (v.wild[a.id] ?? []).includes(k)) ?? null;
}

/** The five days of CHI as buttons: dots for talks (filled = in your day, hollow = suggested, colour = angle), the count, ⚠ N. */
export function DayGrid({ day, onDay, dots, count, clashes, label }: { day: string; onDay: (d: string) => void; label: string;
  dots: (d: string) => { key: string; color: string; filled: boolean }[]; count: (d: string) => number; clashes: (d: string) => number }) {
  return (
    <div role="group" aria-label={label} className="rise grid grid-cols-5 gap-[6px]">
      {DAYS.map(d => {
        const on = d === day, l = dots(d), n = clashes(d), c = count(d);
        return (
          <button key={d} type="button" aria-pressed={on} onClick={() => onDay(d)}
            className={cx('flex min-h-[44px] flex-col items-center gap-[3px] rounded-[14px] border px-[2px] pt-[8px] pb-[10px]', on ? 'border-2 border-v7-ink bg-v7-card' : 'border-v7-line bg-v7-card')}>
            <span className="text-[12px] font-bold text-v7-muted">{shortDay(d)}</span>
            <span className="text-[20px] leading-none font-bold">{dateNum(d)}</span>
            <span aria-hidden="true" className="flex min-h-[7px] max-w-[48px] flex-wrap items-center justify-center gap-[3px]">
              {l.slice(0, 8).map(x => <i key={x.key} className="size-[7px] rounded-full" style={x.filled ? { background: x.color } : { boxShadow: `inset 0 0 0 1.5px ${x.color}` }} />)}
            </span>
            <span aria-hidden="true" className="text-[12px] leading-[14px] font-bold text-v7-muted tabular-nums">{c || ''}</span>
            <span aria-hidden="true" className="min-h-[16px] text-[12px] leading-[16px] font-extrabold text-v7-ink">{n ? `⚠ ${n}` : ''}</span>
            <span className="sr-only">{`, ${longDay(d)}, ${plural(c, 'talk')}${n ? `, ${plural(n, 'overlap')} to sort out` : ''}`}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Two talks of your day at the same time in different rooms: keep one; the other goes to Saved (사용자 결정 6), with Undo. */
export function ChooseOne({ a, b, nameOf }: { a: Talk; b: Talk; nameOf: (k: string) => string | null }) {
  // your own talk is never the one that goes: only "keep yours" is offered
  const own = mineOf(useV7());
  const keep = (k: Talk, d: Talk) => () => {
    const undo = keepOne(k.key, d.key);
    toast(`Kept ${k.room || cut(k.title, 24)}. The other talk moved to Saved.`, undo);
  };
  const line = (t: Talk) => (
    <span className="flex flex-col">
      <b className="t-label-semibold">{t.title}</b>
      <span className="t-fine text-v7-muted">{[t.clock, t.room, nameOf(t.key)].filter(Boolean).join(' · ')}</span>
    </span>
  );
  return (
    <div role="group" aria-label="Choose one talk" className="rise flex flex-col gap-[8px] rounded-[14px] border-2 border-v7-accent px-[14px] py-[12px] shadow-[0_8px_24px_rgba(20,22,27,0.14)]"
      style={{ background: 'color-mix(in srgb, var(--v7-accent) 7%, var(--v7-card))' }}>
      <span className="t-eyebrow flex items-center gap-[6px] text-v7-accent">
        <span aria-hidden="true" className="grid size-[18px] place-items-center rounded-full bg-v7-accent text-[12px] leading-none font-extrabold text-white">!</span>
        ⚠ Choose one · {a.clock}
      </span>
      {line(a)}{line(b)}
      <div className="flex flex-wrap gap-[8px] pt-[4px]">
        {[[a, b], [b, a]].filter(([, d]) => !own.includes(d.key)).map(([k, d]) => (
          <button data-v7-button data-v7-wrap key={k.key} type="button" onClick={keep(k, d)} aria-label={`${own.includes(k.key) ? 'Keep your talk' : `Keep ${k.room || cut(k.title, 24)}`}: ${k.title}`}
            className="min-h-[44px] rounded-full border border-v7-accent bg-v7-card px-[16px] py-[10px] text-left text-[14px] font-bold text-v7-accent">
            {own.includes(k.key) ? 'Keep your talk' : `Keep ${k.room || cut(k.title, 24)}`}
          </button>
        ))}
      </div>
      <Fine>The other one moves to Saved, so you can read it after CHI.</Fine>
    </div>
  );
}

let lastDay: Record<string, string> = {}; // the day chosen per question, kept across Back

/** Home → By day: this question's talks on the five days, your day filled, suggestions hollow. */
export function ByDay({ q, p, now }: { q: Question; p: Programme; now: number }) {
  const v = useV7(), arcOf = useQuestionOf(v);
  const today = localDay(now, p.tz) as string;
  const keysOfQ = [...new Set(q.mixes.flatMap(m => m.keys))];
  const per = (d: string) => talksOf(p, keysOfQ).filter(t => t.day === d).sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const mineOn = (d: string) => talksOf(p, v.day).filter(t => t.day === d);
  const clashesOn = (d: string) => dayClashes(mineOn(d).filter(t => !(t.end != null && t.end <= now)).map(slotOf), v.choice); // over: nothing left to choose
  const first = DAYS.includes(today) ? today : DAYS.find(d => per(d).length) ?? DAYS[0];
  const [day, setDayState] = useState(lastDay[q.arc.id] ?? first);
  const setDay = (d: string) => { lastDay = { ...lastDay, [q.arc.id]: d }; setDayState(d); };
  const kindOf = (k: string): Kind | undefined => kindIn(q.arc, q.wild, k) ?? (q.mixes.find(m => m.keys.includes(k))?.kind as Kind | undefined);
  const color = (k: string) => { const x = kindOf(k); return x && KIND[x] ? KIND[x].color : 'var(--v7-ink)'; };
  const nameOf = (k: string) => { const a = arcOf(k); return a ? cut(a.query, 32) : null; };
  const list = per(day), mine = mineOn(day).map(slotOf);
  const pairs = clashesOn(day).map(([a, b]) => [p.talk(a.key)!, p.talk(b.key)!] as [Talk, Talk]);
  const weekday = longDay(day).split(',')[0];
  return (
    <>
      {/* the key goes above the days, larger and darker (designer v8 36: 「설명을 날짜 칸 바로 위로 올리고 더 크고 진하게」) */}
      <p className="rise t-body-small m-0 text-v7-ink"><span aria-hidden="true">●</span> in your day · <span aria-hidden="true">○</span> suggested · colour is the angle</p>
      <DayGrid label="Days of CHI for this question" day={day} onDay={setDay} count={d => per(d).length} clashes={d => clashesOn(d).length}
        dots={d => per(d).map(t => ({ key: t.key, color: color(t.key), filled: v.day.includes(t.key) }))} />
      <div className="rise flex items-baseline justify-between gap-[8px] pt-[4px]">
        <h2 className="text-[19px] leading-[1.2] font-extrabold">{longDay(day)}{day === today ? ' · Today' : ''}</h2>
        <Fine>{plural(list.length, 'talk')}</Fine>
      </div>
      {pairs.map(([a, b]) => <ChooseOne key={`${a.key}|${b.key}`} a={a} b={b} nameOf={nameOf} />)}
      {!list.length ? <Fine>No talks from this question on {weekday}. Try another day, or By mix.</Fine> : (
        <div>
          {list.map(t => {
            const c = v.day.includes(t.key) ? null : clashWith(slotOf(t), mine);
            const ct = c && p.talk(c.key);
            const note: ReactNode = ct ? `Overlaps your ${ct.clock}: ${cut(ct.title, 36)}${nameOf(ct.key) ? ` (${nameOf(ct.key)})` : ''}` : undefined;
            return <TalkItem key={t.key} k={t.key} kind={kindOf(t.key)} from={q.arc.id} note={note} />;
          })}
        </div>
      )}
    </>
  );
}
