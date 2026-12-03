// Home and mixes (12–15, 23, 24, 29, 35, 37): the question with its count and mixes, the week with its overlaps, After CHI,
// all talks of a question, and one mix with + Add talks and ⋯ swap. Everything is counted from the Arc and the programme;
// nothing is written per question (mix names, "why" lines and summaries wait for Claude: docs/handoff/claude-api-plan.md).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useArcs, saveArc, deleteArc } from '../../arc/store';
import { engineFor, topicHelp, type Arc, type ArcNode } from '../../engine';
import { useNow, realNow } from '../../clock.js';
import { heardOf, hideTalk, unhideTalk, hiddenOf, setQuery } from '../../arc/draft.js';
import { update, useDevice } from '../../state/useDevice';
import { isOver } from '../../arc/period.js';
import { localDay } from '../../planner/plan.js';
import { readingTxt, toReadKeys } from '../../arc/afterChi.js';
import { tensionFor } from '../../arc/yours.js';
import { TRIBE } from '../../arc/tribes.js';
import { factorOf, topicOf } from '../../arc/topic.js';
import { listQuestions, useQaToken } from '../../arc/qa';
import { loadPeople, loadAbstracts } from '../../data/load';
import { abstractHit } from '../../arc/snip.js';
import { useExploreData } from '../../explore/useExplore';
import { searchTalks } from '../../../../data/scripts/search.mjs';
import { Page, Eyebrow, Fine, Shelf, Card, Empty, Sheet, toast, useQuestion, isLive, TalkItem, type Question } from '../shell';
import { Back, Field, GhostButton, Glyph, IconButton, KIND, MixTile, PendingTile, PrimaryButton, Segments, ShareButton, Tag, TextLink, type Kind } from '../ui';
import { useV7, addToDay, removeFromDay, setCurrent, setWild, choose, unchoose, pairKey, setV7, addPick, removePick, addToMix, removeFromMix, type V7 } from '../state';
import { useProgramme, DAYS, longDay, shortDay, dateNum, initials, type Programme, type Talk } from '../programme';
import { WHAT, kindIn, plainOf, isOpenQuestion, BAR_KINDS, type Mix } from '../mixes';
import { push, tab } from '../nav';
import { ShareSheet } from './share';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const newArcId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const openTalk = (k: string) => push(`talk/${encodeURIComponent(k)}`);
/** "Showing the Reasoning" from "Showing the Reasoning: Step-by-Step …" (prototype short) */
// "Title: subtitle" → "Title", without a quote left open ("“Who wants to be nagged by AI?”: …" → "Who wants to be nagged by AI")
const short = (title: string) => { const t = title.replace(/^[“"‘']+/, '').split(/[:?]|[”"’](?=\s*:)/)[0].replace(/[“”"‘’]+$/, '').trim(); return t.length > 38 ? `${t.slice(0, 36).trimEnd()}…` : t; };
const QUESTION_KINDS: Kind[] = ['agree', 'depends', 'angle', 'wild'];
const coverOf = (m: Mix, i: number) => (m.kind === 'theme' ? `var(--v7-theme-${(i % 3) + 1})` : KIND[m.kind].color);
const themeIndex = (mixes: Mix[], m: Mix) => mixes.filter(x => x.kind === 'theme').indexOf(m);

// ── Pure rules (counts and times only) ──

/** 13 verdict from the counts of Agrees and It depends (prototype answerBlock; zero cases written out). */
export function verdictOf(agree: number, depends: number, open = false, angle = 0) {
  // one talk is not a trend: say so instead of "mostly yes" (UX review 12/02, model 12/02d gives many questions 0–1)
  if (!agree && !depends) return 'No talk here answers it head-on. The new angles come closest.';
  // 2 of 7 is not "mostly yes" either: when the direct answers are under half of what ARC sorted, say how few (review 12/02)
  if (agree + depends > 1 && (agree + depends) * 2 < agree + depends + angle) {
    const what = open ? 'answer it head-on' : depends ? (agree ? `say yes or it depends` : 'say it depends') : 'say yes';
    return `Only ${agree + depends} of ${agree + depends + angle} talks ${what}. The rest look at it from a new angle.`;
  }
  if (open) {
    if (agree + depends === 1) return `One talk ${agree ? 'answers it head-on' : 'shows where it depends'}. Too few to call it, so read the new angles too.`;
    return `${agree + depends} talks answer it head-on${depends ? `, ${depends} of them only in some settings` : ''}. Read them side by side.`;
  }
  if (agree + depends === 1) return agree ? 'One talk says yes. Too few to call it, so read the new angles too.' : 'One talk shows where it depends. Too few to call it, so read the new angles too.';
  if (agree > depends) return depends ? `By count, mostly yes. ${depends} talk${depends === 1 ? ' shows' : 's show'} when it doesn't hold.` : "By count, mostly yes. No talk here shows when it doesn't hold.";
  if (depends > agree) return `By count, it depends. ${depends} talks show it holds only sometimes.`;
  return 'By count, split between yes and it depends.';
}

// Interpretation (designer to confirm): only short slots (talks, ≤ 30 min) can overlap. Posters and demos run 90 min and
// can be visited any time in them, so a poster beside a talk is not an overlap to sort out.
const SHORT_SLOT = 30 * 60000;
const timed = (t: Talk) => t.start != null && t.end != null && t.end - t.start <= SHORT_SLOT;
export function overlaps(list: Talk[]) {
  const out: [Talk, Talk][] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (timed(a) && timed(b) && a.start! < b.end! && b.start! < a.end!) out.push([a, b]);
  }
  return out;
}

const RANK: Record<string, number> = { agree: 0, depends: 1, angle: 2, wild: 3, theme: 3 };
type Ctx = { p: Programme; v: V7; kindOf: (k: string) => Kind | undefined; heard: Set<string>; today: string; over: boolean };
/** Which of two overlapping talks ARC suggests and why (prototype suggest); null when nothing tells them apart. */
function suggestOf([x, y]: [Talk, Talk], day: Talk[], c: Ctx): [Talk, string] | null {
  const ix = c.v.day.includes(x.key), iy = c.v.day.includes(y.key);
  if (ix !== iy) return [ix ? x : y, "it's already in your day"];
  const rx = RANK[c.kindOf(x.key) ?? ''] ?? 4, ry = RANK[c.kindOf(y.key) ?? ''] ?? 4;
  if (rx !== ry) { const k = rx < ry ? x : y; return [k, `it answers your question more directly (${KIND[c.kindOf(k.key)!].name})`]; }
  const before = day.filter(t => t.start! < Math.min(x.start!, y.start!) && !c.v.skip.includes(t.key)).pop();
  const wx = c.p.walk(before?.roomKey ?? null, x.roomKey), wy = c.p.walk(before?.roomKey ?? null, y.roomKey);
  if (wx == null || wy == null || wx === wy) return null;
  return wx < wy ? [x, `it's a shorter walk (${wx} min)`] : [y, `it's a shorter walk (${wy} min)`];
}

type Insight = { key: string; k: string; h: ReactNode; b: ReactNode; color?: string; warn?: boolean; acts?: { label: string; on: () => void; sug?: boolean }[] };
/** 23 cards for one day (prototype dayInsights), from real times, rooms and walks. */
function dayInsights(day: string, list: Talk[], c: Ctx): Insight[] {
  const ins: Insight[] = [];
  const live = list.filter(t => !c.v.skip.includes(t.key));
  const seated = live.filter(timed); // talks you sit through; posters and demos are visited any time in their 90 min
  if (day < c.today && !c.over) {
    const h = list.filter(t => c.heard.has(t.key)).length;
    ins.push({ key: 'done', k: 'Done', h: `You heard ${h} of ${list.length} talks`, b: 'Saved talks are waiting in Read later.' });
  }
  for (const pair of overlaps(list)) {
    const key = pairKey(pair[0].key, pair[1].key), kept = c.v.choice[key];
    if (kept) {
      const keep = pair.find(t => t.key === kept) ?? pair[0], other = pair.find(t => t !== keep)!;
      ins.push({ key, k: 'Overlap sorted', h: `You chose ${short(keep.title)}`, b: `${short(other.title)} is skipped. Its slides and questions stay on the talk page.`,
        acts: [{ label: 'Undo', on: () => unchoose(key) }] });
      continue;
    }
    const s = suggestOf(pair, list, c);
    const [a, b] = s ? [s[0], pair.find(t => t !== s[0])!] : pair;
    const name = (t: Talk) => t.room || short(t.title);
    const keep = (t: Talk) => () => { choose(key, t.key); toast(`Kept ${short(t.title)}`, () => unchoose(key)); };
    ins.push({ key, k: `Overlap · ${pair[0].clock}`, warn: true, h: pair[0].start === pair[1].start ? 'Two of your talks start at the same time' : 'Two of your talks overlap',
      b: <><b>{short(a.title)}</b>{a.room && ` (${a.room})`} and <b>{short(b.title)}</b>{b.room && ` (${b.room})`}.{s && ` ARC suggests the first because ${s[1]}.`}</>,
      acts: s ? [{ label: `Keep ${name(a)} (suggested)`, on: keep(a), sug: true }, { label: `Go to ${name(b)} instead`, on: keep(b) }]
        : [{ label: `Keep ${name(a)}`, on: keep(a) }, { label: `Keep ${name(b)}`, on: keep(b) }] });
  }
  const agree = live.filter(t => c.kindOf(t.key) === 'agree'), dep = live.filter(t => c.kindOf(t.key) === 'depends');
  if (agree.length && dep.length) {
    ins.push({ key: 'both', k: 'Both sides, one day', h: `${agree.length} agree${agree.length === 1 ? 's' : ''}, ${dep.length} show${dep.length === 1 ? 's' : ''} where it depends`,
      // two posters (or demos) on show at the same time are seen one after the other, not "at 14:15, then at 14:15"
      b: agree[0].start === dep[0].start
        ? `${short(agree[0].title)} and ${short(dep[0].title)} are both on at ${agree[0].clock}${agree[0].room === dep[0].room ? ` in ${agree[0].room}` : ''}. See one, then the other, and ask the second author about the first result.`
        : `Hear ${short(agree[0].title)} at ${agree[0].clock}, then ${short(dep[0].title)} at ${dep[0].clock}. A good day to ask the second author about the first result.` });
  }
  const rooms = new Map<string, Talk[]>();
  for (const t of seated) if (t.room) rooms.set(t.room, [...(rooms.get(t.room) ?? []), t]);
  for (const [r, ts] of rooms) if (ts.length > 1) {
    const times = ts.map(t => t.clock);
    ins.push({ key: `stay-${r}`, k: 'Stay put', h: `${ts.length} talks in ${r}`, b: `${times.slice(0, -1).join(', ')} and ${times.at(-1)}. Keep your seat between them.` });
  }
  for (let i = 1; i < seated.length; i++) {
    const a = seated[i - 1].end!, b = seated[i].start!;
    if (b - a >= 150 * 60000) { ins.push({ key: 'free', k: 'Free time', h: `${clockOf(c.p, a)}–${seated[i].clock} is open`, b: 'Good time for posters and demos, or to catch an author from the morning.' }); break; }
  }
  if (seated.length > 1) {
    const walks = seated.slice(1).map((t, i) => (t.roomKey === seated[i].roomKey ? 0 : c.p.walk(seated[i].roomKey, t.roomKey))).filter((w): w is number => w != null);
    if (walks.length) ins.push({ key: 'walk', k: 'Walking', h: `About ${walks.reduce((s, w) => s + w, 0)} min between rooms`, b: walks.some(w => w >= 7) ? 'One room is far. Leave a few minutes early.' : 'All rooms are close together.' });
  }
  return ins;
}
const clockOf = (p: Programme, ms: number) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: p.tz }).format(ms);

// ── Small parts ──
const daysOf = (p: Programme, keys: string[]) => DAYS.filter(d => keys.some(k => p.talk(k)?.day === d)).map(shortDay);
const whenOf = (p: Programme, keys: string[]) => [plural(keys.length, 'talk'), daysOf(p, keys).join(', ')].filter(Boolean).join(' · ');
const initialsOf = (p: Programme, keys: string[]) => keys.slice(0, 3).map(k => initials(p.talk(k)?.first ?? null));
// one count everywhere: every talk of the question, wildcards included (사용자 결정 「모든 화면에서 전체(wildcard 포함) 개수. 자리 있으면 "11 talks · 3 wildcards"」)
// 05 opens empty for a new question (the last typed or talk-made one used to be left in the box), filled to edit this one
const askNew = () => { update(s => setQuery(s, '')); push('ask'); };
const askEdit = (text: string) => { update(s => setQuery(s, text)); push('ask'); };
const countOf = (q: Question) => { const w = q.mixes.find(m => m.kind === 'wild')?.keys.length ?? 0; return [plural(q.keys.length, 'talk'), w ? plural(w, 'wildcard') : null].filter(Boolean).join(' · '); };
const whyOf = (arc: Arc, k: string) => arc.nodes.find(n => n.key === k)?.evidence?.sentence ?? null;

const Tile = ({ q, p, m, className }: { q: Question; p: Programme; m: Mix; className?: string }) => (
  <MixTile className={className} kind={m.kind} themeIndex={themeIndex(q.mixes, m)} title={m.title} sub={m.sub}
    initials={initialsOf(p, m.keys)} when={whenOf(p, m.keys)} onOpen={() => push(`mix/${q.arc.id}/${m.id}`)} />
);
const Tiles = ({ q, p }: { q: Question; p: Programme }) =>
  <div className="rise grid grid-cols-2 gap-[10px]">{q.mixes.filter(m => m.keys.length).map(m => <Tile key={m.id} q={q} p={p} m={m} />)}</div>;

function TopBar({ eyebrow, title, onShare }: { eyebrow?: ReactNode; title?: string; onShare?: () => void }) {
  return (
    <div className="rise flex items-center justify-between gap-[8px]">
      <div className="flex min-w-0 flex-col gap-[2px]">{eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}{title && <h1 className="t-title-page">{title}</h1>}</div>
      {onShare && <IconButton compact icon="share" label="Share your question" onClick={onShare} />}
    </div>
  );
}

// ── 13 / 24 / 23 / 37 Home ──
type Seg = 'today' | 'week' | 'after';
let lastSeg: Seg | null = null; // kept across Back (Home remounts)

export function Home() {
  const q = useQuestion(), p = useProgramme(), now = useNow(), arcs = useArcs(), v = useV7();
  const [share, setShare] = useState(false);
  const over = p ? isOver(now, { days: DAYS, timeZone: p.tz }) : false;
  // a question just made (11 → Home) opens on Today, where its mixes appear one by one, whatever segment was last open
  const fresh = (() => { try { return !!sessionStorage.getItem('v7.reveal'); } catch { return false; } })();
  if (fresh) lastSeg = 'today';
  const [seg, setSegState] = useState<Seg>(lastSeg ?? (over ? 'after' : 'today'));
  const setSeg = (s: Seg) => { lastSeg = s; setSegState(s); };
  useEffect(() => { if (!lastSeg && over) setSegState('after'); }, [over]);
  if (q === undefined || !p) return <Page label="Home" tabs="home"><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
  if (!q) {
    return (
      <Page label="Home" tabs="home">
        <div className="flex flex-col items-center gap-[14px] pt-[60px] text-center">
          <h1 className="rise t-title-page">Start with one question.</h1>
          <p className="rise t-body text-v7-muted">ARC makes mixes of CHI talks for it.</p>
          <PrimaryButton className="rise" onClick={askNew}>Ask a question</PrimaryButton>
        </div>
      </Page>
    );
  }
  // the greeting follows the phone's own clock, not the demo clock (fixed at Tue 10:00 outside CHI, so it always said
  // morning; 사용자 12/03 「Good Morning 도 시간 맞춰서 바꿔뜨게」); at CHI the phone's time is the venue's
  const hour = new Date(realNow()).getHours();
  const greet = over ? 'CHI is over' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const mine = (arcs ?? []).filter(a => a.source === 'mine');
  return (
    <Page label="Home" tabs="home">
      <TopBar title={greet} onShare={() => setShare(true)} />
      <div className="rise"><Segments label="When" value={seg} onChange={setSeg} options={[{ id: 'today', name: 'Today' }, { id: 'week', name: 'This week' }, { id: 'after', name: 'After CHI' }]} /></div>
      {/* Your questions, always one row under the segments, led by + New question (사용자 12/03 「Another Question 추가하는 버튼이 눈에
          확 안띄어서 … 여러가지 질문을 계속 생성할 수 있도록」): new is the one filled pill, the questions are outlined */}
      {(
        <div role="group" aria-label="Your questions" className="v7-rail rise -mx-[18px] -mt-[4px] flex gap-[6px] px-[18px] py-[6px]">
          {/* "+ New" (사용자 12/03 「+ new question 말고 + new 정도로」); the screen reader hears the whole name */}
          <button type="button" onClick={askNew} aria-label="New question"
            className="relative inline-flex h-[32px] shrink-0 items-center gap-[4px] rounded-full bg-v7-accent px-[12px] t-label-semibold text-white before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-['']">
            <span aria-hidden="true" className="text-[17px] leading-none">+</span><span aria-hidden="true">New</span>
          </button>
          {mine.map(a => {
            const on = a.id === q.arc.id;
            return (
              <button key={a.id} type="button" aria-pressed={on} onClick={() => setCurrent(a.id)}
                className={cx('relative inline-flex h-[32px] max-w-[220px] shrink-0 items-center rounded-full border px-[12px] before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-[""]',
                  on ? 'border-v7-ink bg-v7-card text-v7-ink t-label-semibold' : 'border-v7-line bg-transparent text-v7-muted t-body-small')}>
                <span className="block truncate">{a.query}</span>
              </button>
            );
          })}
        </div>
      )}
      {seg === 'today' ? <Today key={q.arc.id} q={q} p={p} now={now} v={v} onShare={() => setShare(true)} />
        : seg === 'week' ? <Week q={q} p={p} now={now} v={v} over={over} />
        : <Wrapped q={q} p={p} v={v} onShare={() => setShare(true)} />}
      <ShareSheet arc={q.arc} open={share} onClose={() => setShare(false)} />
    </Page>
  );
}

// 12 reveal: tiles one by one, 600 ms apart, when Building has just made this Arc (sessionStorage flag)
function useReveal(q: Question, n: number, wildLoaded: boolean) {
  const [on] = useState(() => { try { return sessionStorage.getItem('v7.reveal') === q.arc.id; } catch { return false; } });
  const [i, setI] = useState(on && !reduced() ? 0 : Infinity);
  // the wildcards come from a second engine call; a slow or silent engine must not leave "Making mix 4 of 4…" forever:
  // after 6 s the reveal ends with what is there (the wildcard tile joins when it arrives)
  const [late, setLate] = useState(false);
  useEffect(() => { if (!on) return; const t = setTimeout(() => setLate(true), 6000); return () => clearTimeout(t); }, [on]);
  const done = (i >= n && wildLoaded) || (late && i >= n - (wildLoaded ? 0 : 1));
  useEffect(() => {
    if (!on) return;
    if (done) { try { sessionStorage.removeItem('v7.reveal'); } catch { /* no storage */ } return; }
    const t = setTimeout(() => setI(x => (x < n ? x + 1 : x)), 600);
    return () => clearTimeout(t);
  }, [on, i, n, done]);
  return { revealed: on && !done ? Math.min(i, n) : undefined, done: !on || done }; // done: every real tile, no grey one left
}

function Today({ q, p, now, v, onShare }: { q: Question; p: Programme; now: number; v: V7; onShare: () => void }) {
  const shown = q.mixes.filter(m => m.keys.length);
  // the first + in Search made My picks: it appears in front with a pop and a ring once (사용자 12/03 「바로 앞에 새로운 폴더가 딱
  // 나타나는 인터렉션」)
  const [pickNew] = useState(() => { try { if (sessionStorage.getItem('v7.pickNew') === q.arc.id) { sessionStorage.removeItem('v7.pickNew'); return true; } } catch { /* no storage */ } return false; });
  const wildLoaded = v.wild[q.arc.id] !== undefined || q.arc.source !== 'mine';
  const { revealed, done } = useReveal(q, shown.length + (wildLoaded ? 0 : 1), wildLoaded);
  const talks = q.keys.map(k => p.talk(k)).filter((t): t is Talk => !!t);
  const pool = [...new Set([...v.day, ...q.keys])].map(k => p.talk(k)).filter((t): t is Talk => !!t);
  // Live now speaks for the question: a wildcard (off the question on purpose) is not promoted there unless it is in the
  // person's day (review 12/02: a smart-home privacy wildcard headed a question about blind navigation)
  const wildKeys = new Set(q.mixes.filter(m => m.kind === 'wild').flatMap(m => m.keys));
  const liveList = pool.filter(t => isLive(t, now) && (!wildKeys.has(t.key) || v.day.includes(t.key)));
  const liveCard = liveList.find(t => v.day.includes(t.key)) ?? liveList[0] ?? null;
  // "Starting soon" is today's; when today has nothing left, the next day that has talks, named ("Next: Wed")
  const upcoming = talks.filter(t => t.start != null && t.start >= now).sort((a, b) => a.start! - b.start!);
  const soon = upcoming.filter(t => t.day === upcoming[0]?.day);
  const soonTitle = upcoming[0] && upcoming[0].day !== localDay(now, p?.tz ?? 'UTC') ? `Next: ${upcoming[0].weekday}` : 'Starting soon';
  // each first author once, with their programme key (people.json) so the face opens their page (stage C2)
  const authorOf = (k: string) => ((p.schedule.index.papers.get(k) as { authors?: string[] } | undefined)?.authors ?? [])[0] ?? null;
  const people = [...new Map(upcoming.filter(t => t.first && authorOf(t.key)).map(t => [authorOf(t.key)!, t])).entries()].slice(0, 8).map(([person, t]) => ({ ...t, person }));
  const types = q.arc.filters?.types ?? [], fdays = q.arc.filters?.days ?? [];
  const total = useMemo(() => p.keys().filter(k => { const t = p.talk(k); return t && (!types.length || types.includes(t.kind)) && (!fdays.length || (t.day && fdays.includes(t.day))); }).length, [p, q.arc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Presenting />
      {q.mode === 'topic' ? <TopicBlock q={q} onShare={onShare} /> : <AnswerBlock q={q} revealed={revealed} done={done} onShare={onShare} />}
      <Shelf title={q.mode === 'topic' ? 'Themes' : 'Made for your question'} action={<TextLink arrow={false} onClick={() => push(`q/${q.arc.id}`)}>All talks ›</TextLink>} />
      {/* one grid for the reveal and after it, tiles keyed by mix: when the reveal ends nothing remounts or rises again */}
      <div className="rise grid grid-cols-2 gap-[10px]">{revealed != null && !done
        ? Array.from({ length: shown.length + (wildLoaded ? 0 : 1) }, (_, i) => (i < revealed && shown[i]
            ? <Tile key={shown[i].id} q={q} p={p} m={shown[i]} className="v7-tile-in" />
            : <div key={`p${i}`} className="v7-pending"><PendingTile /></div>))
        : shown.map(m => <Tile key={m.id} q={q} p={p} m={m} className={m.kind === 'pick' && pickNew ? 'pick-new' : undefined} />)}</div>
      {q.mode === 'question' && done && q.arc.tension === 'none' && <NoDepends arc={q.arc} />}
      {liveCard && (
        <Card onClick={() => openTalk(liveCard.key)} className="border-v7-live shadow-[0_0_0_1px_var(--v7-live)]">
          <span><span className="t-micro rounded-full bg-v7-live px-[7px] py-[2px] text-white">Live now</span></span>
          <span className="t-title-row">{liveCard.title}</span>
          <span className="t-fine text-v7-muted">{[liveCard.when, liveCard.room].filter(Boolean).join(' · ')} · Tap to ask a question</span>
        </Card>
      )}
      <Fine className="rise" >{done ? `${plural(shown.length, 'mix', 'mixes')} from ${total.toLocaleString('en-US')} CHI talks` : `Making mix ${Math.min((revealed ?? 0) + 1, shown.length + 1)} of ${shown.length + (wildLoaded ? 0 : 1)}…`}</Fine>
      {done && (
        <>
          {liveList.length > 1 && <><Shelf title="On now" /><div>{liveList.filter(t => t !== liveCard).map(t => <TalkItem key={t.key} k={t.key} kind={kindIn(q.arc, q.wild, t.key)} />)}</div></>}
          {soon.length > 0 && <><Shelf title={soonTitle} /><div>{soon.slice(0, 3).map(t => <TalkItem key={t.key} k={t.key} kind={kindIn(q.arc, q.wild, t.key)} why={whyOf(q.arc, t.key)} />)}</div></>}
          {people.length > 0 && (
            <>
              <Shelf title={q.mode === 'topic' ? 'People near this topic' : 'People near your question'} />
              <div className="v7-rail rise -mx-[18px] flex gap-[12px] px-[18px] pb-[4px]">
                {people.map(t => {
                  const k = kindIn(q.arc, q.wild, t.key);
                  return (
                    <button key={t.key} type="button" onClick={() => push(`person/${encodeURIComponent(t.person)}`)}
                      className="flex w-[92px] shrink-0 flex-col items-center gap-[2px] text-center">
                      <span aria-hidden="true" className="mb-[4px] grid size-[56px] place-items-center rounded-full text-[14px] font-extrabold text-white" style={{ background: k ? KIND[k].color : 'var(--v7-ink)' }}>{initials(t.first)}</span>
                      <span className="t-label-small line-clamp-2 min-h-[2.4em]">{t.first}</span>
                      <span className="t-fine text-v7-muted">Presents<br />{t.when}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <Card onClick={askNew}><Eyebrow>Another question?</Eyebrow><span className="t-body">Each question gets its own mixes.</span></Card>
        </>
      )}
    </>
  );
}

// ⋯ on the question: edit it (a new question from these words) or delete it, with Undo as everywhere else (사용자 12/03 「질문 삭제 기능」)
function QuestionMenu({ arc }: { arc: Arc }) {
  const [open, setOpen] = useState(false);
  const arcs = useArcs();
  const remove = async () => {
    setOpen(false);
    const next = (arcs ?? []).find(a => a.source === 'mine' && a.id !== arc.id) ?? null;
    await deleteArc(arc.id);
    setCurrent(next?.id ?? null);
    toast('Question deleted', () => { void saveArc(arc).then(() => setCurrent(arc.id)); });
  };
  return (
    <>
      <IconButton compact icon="more" label="Question options" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} label="Question options">
        <h2 className="text-[17px] leading-[1.25] font-extrabold break-words">{arc.query}</h2>
        <div className="flex flex-col">
          <button type="button" onClick={() => { setOpen(false); askEdit(arc.query); }} className="flex min-h-[52px] items-center border-b border-v7-line text-left t-label-semibold">Edit this question</button>
          <button type="button" onClick={() => void remove()} className="flex min-h-[52px] items-center text-left t-label-semibold text-v7-live">Delete this question</button>
        </div>
        <Fine>Deleting removes its mixes and My picks from this phone. Saved talks and your day stay.</Fine>
      </Sheet>
    </>
  );
}

function AnswerBlock({ q, revealed, done, onShare }: { q: Question; revealed?: number; done: boolean; onShare: () => void }) {
  const count = (k: Kind) => q.mixes.filter(m => m.kind === k).reduce((s, m) => s + m.keys.length, 0);
  const c = Object.fromEntries([...QUESTION_KINDS, 'pick' as Kind].map(k => [k, count(k)])) as Record<Kind, number>;
  const legend: Kind[] = [...QUESTION_KINDS, ...(c.pick ? ['pick' as Kind] : [])];
  const mixOf = (k: Kind) => q.mixes.find(m => m.kind === k);
  // the bar grows once the reveal has shown that kind (grows from 0 after mount: v7-dist transition)
  const [grown, setGrown] = useState(reduced());
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);
  const order = q.mixes.filter(m => m.keys.length).map(m => m.kind);
  const shownKind = (k: Kind) => revealed == null || order.indexOf(k) < revealed;
  return (
    <section aria-label="How CHI answers your question" className="rise flex flex-col gap-[8px] rounded-[18px] border border-v7-line bg-v7-card px-[14px] pt-[14px] pb-[10px]">
      <div className="flex items-start justify-between gap-[8px]">
        <div className="flex min-w-0 flex-col gap-[3px]"><Eyebrow>Your question</Eyebrow><span className="text-[19px] leading-[1.25] font-semibold">{q.arc.query}</span></div>
        <QuestionMenu arc={q.arc} />
      </div>
      {/* both lines sit in one cell, so the card is its final height from the start: it used to grow by ~75 px when the
          reveal ended and push the tiles down (사용자 「질문 등록할때도 한번 튕기는 형상」 12/02) */}
      <p role="status" className="grid text-[15px] leading-[1.35] font-extrabold">
        <span className={cx('[grid-area:1/1] transition-[opacity,visibility] duration-300', !done && 'invisible opacity-0')}>{verdictOf(c.agree, c.depends, isOpenQuestion(q.arc.query), c.angle)}</span>
        <span className={cx('[grid-area:1/1] transition-[opacity,visibility] duration-200', done && 'invisible opacity-0')}>Reading CHI talks…</span>
      </p>
      <div aria-hidden="true" className="v7-dist flex h-[12px] gap-[2px] overflow-hidden rounded-full bg-v7-line">
        {BAR_KINDS.map(k => <span key={k} data-bar={k} className="min-w-0 basis-0" style={{ background: KIND[k].color, flexGrow: grown && shownKind(k) ? c[k] : 0 }} />)}
      </div>
      <div className="grid grid-cols-2 gap-x-[10px]">
        {legend.map(k => {
          const m = mixOf(k), on = shownKind(k) && !!m?.keys.length;
          const body = <><Glyph kind={k} size={14} /><span><b className="tabular-nums">{shownKind(k) ? c[k] : '–'}</b> {plainOf(k, shownKind(k) ? c[k] : 2, q.arc.query)}</span></>;
          return on
            ? <button key={k} type="button" onClick={() => push(`mix/${q.arc.id}/${m!.id}`)} className="t-body-small flex min-h-[44px] items-center gap-[6px] text-left">{body}</button>
            : <span key={k} className={cx('t-body-small flex min-h-[44px] items-center gap-[6px]', !shownKind(k) && 'opacity-40')}>{body}</span>;
        })}
      </div>
      {/* kept in place while the reveal runs (hidden, out of the tab order), then faded in: no jump */}
      <div className={cx('flex flex-col gap-[8px] transition-[opacity,visibility] duration-300', !done && 'invisible opacity-0')}>
        <Fine>The bar is every talk in your mixes. The verdict counts the {plural(c.agree + c.depends + c.angle, 'talk')} ARC sorted (wildcards and picks aside); read them before you quote it.</Fine>
        <ShareButton onClick={onShare}>Send to a colleague</ShareButton>
      </div>
    </section>
  );
}

// No It depends talk: say so, and offer a way on (a topic to explore, or a narrower question)
function NoDepends({ arc }: { arc: Arc }) {
  const topic = factorOf(arc.query) ?? topicOf(arc.query);
  const explore = topic && topic.toLowerCase() !== arc.query.toLowerCase() ? topic : null;
  return (
    <Card>
      <span className="flex items-center gap-[6px]"><Glyph kind="depends" size={16} /><Eyebrow>It depends</Eyebrow></span>
      <span className="t-body">No talk in the programme shows where it depends.</span>
      <div className="flex flex-wrap gap-x-[14px]">
        {explore && <TextLink onClick={() => { update(s => setQuery(s, explore)); push('when'); }}>Explore “{explore}” as a topic</TextLink>}
        <TextLink onClick={() => askEdit(arc.query)}>Ask a narrower question</TextLink>
      </div>
    </Card>
  );
}

// 13b topic: the topic's questions from the engine, each with its own Arc's counts (S and T nodes, real)
type TopicQ = { text: string; arc: Arc };
const topicCache = new Map<string, Promise<{ count: number; list: TopicQ[] }>>();
function topicQuestions(topic: string) {
  if (!topicCache.has(topic)) topicCache.set(topic, (async () => {
    const m = await topicHelp();
    const { count, questions } = await m.topicQuestions(topic);
    const list: TopicQ[] = [];
    for (const q of questions.slice(0, 6)) {
      if (list.length === 3) break;
      const arc = await m.questionArc(q.text);
      if (arc.nodes.length) list.push({ text: q.text, arc });
    }
    return { count, list };
  })().catch(e => { topicCache.delete(topic); throw e; }));
  return topicCache.get(topic)!;
}

function TopicBlock({ q, onShare }: { q: Question; onShare: () => void }) {
  const [res, setRes] = useState<{ count: number; list: TopicQ[] } | null | 'error'>(null);
  const [own, setOwn] = useState('');
  useEffect(() => { let live = true; topicQuestions(q.arc.query).then(r => live && setRes(r), () => live && setRes('error')); return () => { live = false; }; }, [q.arc.query]);
  const open = async (t: TopicQ) => {
    const arc: Arc = { ...t.arc, id: newArcId(), createdAt: Date.now(), source: 'mine', query: t.text };
    await saveArc(arc);
    try { sessionStorage.setItem('v7.reveal', arc.id); } catch { /* no storage */ }
    setCurrent(arc.id);
    toast('Now showing who says yes and where it depends');
  };
  const askOwn = () => { const t = own.trim(); if (!t) return; update(s => setQuery(s, t)); push('when'); };
  const n = q.keys.length, count = res && res !== 'error' ? res.count : null;
  return (
    <section aria-label="Your topic" className="rise flex flex-col gap-[8px] rounded-[18px] border border-v7-line bg-v7-card px-[14px] pt-[14px] pb-[12px]">
      <div className="flex flex-col gap-[3px]">
        <Eyebrow>Topic</Eyebrow><span className="text-[19px] leading-[1.25] font-semibold">{q.arc.query}</span>
        <Fine>{plural(n, 'talk')} in your themes{count ? ` · about ${count} at CHI` : ''}</Fine>
        {count === 0 && <p className="t-body-small">No talk at CHI uses “{q.arc.query}”. Try another word or a question.</p>}
        {/* "about 1 at CHI" under themes about something else read as a match (review 12/02, "phenomenology") */}
        {count != null && count > 0 && count <= 2 && <p className="t-body-small">Only {plural(count, 'talk')} at CHI {count === 1 ? 'uses' : 'use'} “{q.arc.query}”.</p>}
      </div>
      <div className="flex flex-col gap-[2px] pt-[4px]">
        <h2 className="text-[15px] leading-[1.35] font-extrabold">What CHI talks study about this</h2>
        <Fine>Made from the talks in the programme. Pick one to see who says yes and where it depends, or ask your own below.</Fine>
      </div>
      {res === null && <p role="status" className="t-fine text-v7-muted">Finding questions…</p>}
      {res === 'error' && <p role="status" className="t-fine text-v7-muted">Couldn't find questions for this topic. Ask your own below.</p>}
      {res && res !== 'error' && !res.list.length && <p className="t-fine text-v7-muted">No question in the programme reads right for this topic. Ask your own below.</p>}
      {/* rows split by hairlines, not cards inside the card (사용자 결정 「13b 주제 카드 안쪽 카드 → 구분선」) */}
      {res && res !== 'error' && res.list.length > 0 && <div className="divide-y divide-v7-line border-y border-v7-line">{res.list.map(t => {
        const a = t.arc.nodes.filter(x => x.angle === 'S').length, d = t.arc.nodes.filter(x => x.angle === 'T').length;
        return (
          <button key={t.text} type="button" onClick={() => void open(t)} className="flex w-full flex-col gap-[6px] py-[12px] text-left">
            <span className="flex items-start justify-between gap-[10px]"><span className="t-label-small">{t.text}</span><span aria-hidden="true" className="t-label-small text-v7-muted">›</span></span>
            {a + d > 0 && <span aria-hidden="true" className="flex h-[6px] overflow-hidden rounded-full"><i style={{ flex: a, background: 'var(--v7-agree)' }} /><i style={{ flex: d, background: 'var(--v7-depends)' }} /></span>}
            <span className="t-fine text-v7-muted">{a} say yes · {d} say it depends · {a && d ? 'Tap to see both sides' : 'Tap to see the talks'}</span>
          </button>
        );
      })}</div>}
      <div className="flex flex-col gap-[6px] pt-[4px]">
        <Eyebrow>Not quite it? Ask your own</Eyebrow>
        <div className="flex items-center gap-[8px]">
          <div className="min-w-0 flex-1"><Field label="Your own question" value={own} onChange={setOwn} onEnter={askOwn} placeholder="e.g. Does it help older adults?" /></div>
          <GhostButton className="h-[48px]" onClick={askOwn} disabled={!own.trim()}>Ask</GhostButton>
        </div>
        <Fine>Or skip questions and just browse the themes below.</Fine>
      </div>
      <ShareButton onClick={onShare}>Send to a colleague</ShareButton>
    </section>
  );
}

// 35: the person presents (started from "I have a paper at CHI")
function Presenting() {
  const v = useV7(), p = useProgramme(), token = useQaToken();
  const [n, setN] = useState<number | null>(null);
  const key = v.presenting;
  useEffect(() => {
    if (!key || !token) return;
    let live = true;
    listQuestions(token, key).then(l => live && setN(l.filter(x => !x.hidden).length), () => {}); // offline or no server: no number
    return () => { live = false; };
  }, [key, token]);
  const t = key ? p?.talk(key) : null;
  if (!key || !t) return null;
  return (
    <Card onClick={() => push(`talk/${encodeURIComponent(key)}`)}>
      <Eyebrow>{['Your talk', t.when, t.room].filter(Boolean).join(' · ')}</Eyebrow>
      <span className="text-[17px] leading-[1.25] font-semibold">{t.title}</span>
      <span className="t-label-small text-v7-accent">{n != null ? `${plural(n, 'question')} from attendees ›` : 'Questions from attendees ›'}</span>
    </Card>
  );
}

// ── 23 / 23b This week ──
let lastDay: string | null = null;
function Week({ q, p, now, v, over }: { q: Question; p: Programme; now: number; v: V7; over: boolean }) {
  const heard = heardOf(useDevice()) as Set<string>;
  const today = localDay(now, p.tz) as string;
  const [more, setMore] = useState(false);
  const kindOf = (k: string) => kindIn(q.arc, q.wild, k);
  const c: Ctx = { p, v, kindOf, heard, today, over };
  const per = DAYS.map(d => [...new Set([...q.keys, ...v.day])].map(k => p.talk(k)).filter((t): t is Talk => !!t && t.day === d).sort((a, b) => a.start! - b.start!));
  const open = (list: Talk[]) => overlaps(list).filter(([a, b]) => !v.choice[pairKey(a.key, b.key)]).length;
  const [day, setDayState] = useState(() => lastDay ?? (DAYS.includes(today) ? today : DAYS[per.findIndex(l => l.length)] ?? DAYS[0]));
  const setDay = (d: string) => { lastDay = d; setDayState(d); setMore(false); };
  const nOpen = per.reduce((s, l) => s + open(l), 0);
  const busiest = per.some(l => l.length) ? longDay(DAYS[per.reduce((b, l, i) => (l.length > per[b].length ? i : b), 0)]).split(',')[0] : null;
  const list = per[DAYS.indexOf(day)] ?? [];
  const ins = dayInsights(day, list, c), shown = more ? ins : ins.slice(0, 3);
  const clash = new Set(overlaps(list).flatMap(pr => pr.map(t => t.key)));
  const toAdd = list.filter(t => !v.skip.includes(t.key) && !v.day.includes(t.key)).map(t => t.key);
  const addDay = () => {
    if (!toAdd.length) { toast('Already in your day'); return; }
    addToDay(toAdd);
    toast(`Added ${plural(toAdd.length, 'talk')}${open(list) ? '. Sort out the overlap above.' : ''}`, () => removeFromDay(toAdd));
  };
  const weekday = longDay(day).split(',')[0];
  return (
    <>
      <div role="group" aria-label="Days of CHI" className="rise grid grid-cols-5 gap-[6px]">
        {DAYS.map((d, i) => {
          const l = per[i], n = open(l), on = d === day;
          return (
            <button key={d} type="button" aria-pressed={on} onClick={() => setDay(d)}
              className={cx('flex min-h-[44px] flex-col items-center gap-[3px] rounded-[14px] border px-[2px] pt-[8px] pb-[9px]', on ? 'border-v7-ink bg-v7-ink text-v7-app' : 'border-v7-line bg-v7-card text-v7-ink')}>
              <span className={cx('text-[12px] font-bold', on ? 'opacity-80' : 'text-v7-muted')}>{shortDay(d)}</span>
              <span className="text-[20px] leading-none font-bold">{dateNum(d)}</span>
              <span aria-hidden="true" className="flex h-[7px] max-w-[44px] flex-wrap items-center justify-center gap-[3px]">
                {l.slice(0, 6).map(t => { const k = kindOf(t.key); return <i key={t.key} className="size-[6px] rounded-full" style={{ background: k ? KIND[k].color : on ? 'var(--v7-app)' : 'var(--v7-muted)' }} />; })}
              </span>
              <span aria-hidden="true" className={cx('min-h-[12px] text-[12px] leading-[12px] font-extrabold', on ? '' : 'text-v7-ink')}>{n ? `⚠ ${n}` : ''}</span>
              <span className="sr-only">{`, ${longDay(d)}, ${plural(l.length, 'talk')}${n ? `, ${plural(n, 'overlap')}` : ''}`}</span>
            </button>
          );
        })}
      </div>
      <p className="rise t-body-small text-v7-muted">
        <b className="text-v7-ink">{countOf(q)}</b> across {plural(per.filter(l => l.length).length, 'day')} · {nOpen ? <><b className="text-v7-ink">{plural(nOpen, 'overlap')}</b> to sort out · </> : 'no overlaps · '}{busiest ? `busiest: ${busiest}` : ''}
      </p>
      <div className="rise flex items-baseline justify-between gap-[8px] pt-[6px]">
        <h2 className="text-[19px] leading-[1.2] font-extrabold">{longDay(day)}{day === today && !over ? ' · Today' : ''}</h2>
        <Fine>{plural(list.length, 'talk')}</Fine>
      </div>
      {!list.length ? (
        <InsightCard i={{ key: 'empty', k: 'Nothing from your mixes', h: `Your mixes have no talks on ${weekday}.`, b: 'Use it to walk the posters, or add a talk from Search.', acts: [{ label: `Search ${weekday}`, on: () => tab('search') }] }} />
      ) : (
        <>
          {shown.map(i => <InsightCard key={i.key} i={i} />)}
          {ins.length > 3 && <div className="rise"><TextLink arrow={false} onClick={() => setMore(!more)}>{more ? 'Show less' : `Show ${ins.length - 3} more`}</TextLink></div>}
          <Shelf title="Timeline" action={<TextLink arrow={false} onClick={addDay}>{toAdd.length ? 'Add the day to My CHI' : '✓ All in your day'}</TextLink>} />
          <div>
            {list.map(t => {
              const sk = v.skip.includes(t.key), isC = clash.has(t.key) && !sk && !Object.values(v.choice).includes(t.key);
              return (
                <div key={t.key} className="flex gap-[8px]">
                  <span className="w-[44px] shrink-0 pt-[12px] text-[12px] leading-[1.2] font-bold text-v7-muted tabular-nums">{t.clock}</span>
                  <div className={cx('min-w-0 flex-1', isC && 'border-l-[3px] border-v7-ink pt-[8px] pl-[10px]')}>
                    {(sk || isC) && <span className="t-micro text-v7-ink">{sk ? 'Skipped' : 'Overlaps'}</span>}
                    <TalkItem k={t.key} kind={kindOf(t.key)} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function InsightCard({ i }: { i: Insight }) {
  // an overlap needs the person to choose: it lifts off the page like an alert, with solid buttons (user 12/02 「진짜 팝업처럼 … 내가
  // 해야하는 건지 몰랐어」; 해석(확인 전), 디자이너 확인 전). Accent, not an angle colour: colour means an angle.
  const warn = !!i.warn;
  return (
    <div role={warn ? 'group' : undefined} aria-label={warn ? 'Choose one talk' : undefined}
      className={cx('rise flex flex-col gap-[3px] rounded-[14px] px-[14px] py-[12px] text-[13px] leading-[1.45]',
        warn ? 'border-2 border-v7-accent shadow-[0_8px_24px_rgba(20,22,27,0.14)]' : 'border border-v7-line bg-v7-card')}
      style={warn ? { background: 'color-mix(in srgb, var(--v7-accent) 7%, var(--v7-card))' } : undefined}>
      <span className="t-eyebrow flex items-center gap-[6px]" style={{ color: warn ? 'var(--v7-accent)' : i.color ?? 'var(--v7-muted)' }}>
        {warn && <span aria-hidden="true" className="grid size-[18px] place-items-center rounded-full bg-v7-accent text-[12px] leading-none font-extrabold text-white">!</span>}
        {warn ? `Choose one · ${i.k.replace(/^Overlap · /, '')}` : i.k}
      </span>
      <h3 className="text-[15px] leading-[1.35] font-extrabold">{i.h}</h3>
      <span>{i.b}</span>
      {i.acts && (
        <div className={cx('flex flex-wrap pt-[6px]', warn ? 'gap-[8px] pt-[10px]' : 'gap-[6px]')}>
          {i.acts.map(a => (
            <button key={a.label} type="button" onClick={a.on}
              className={cx('relative rounded-full border text-left font-bold',
                // with a suggestion, only it is solid; the other stays an outline
                warn ? cx('min-h-[44px] border-v7-accent px-[16px] py-[10px] text-[14px]', a.sug || !i.acts!.some(x => x.sug) ? 'bg-v7-accent text-white' : 'bg-v7-card text-v7-accent')
                  : cx('min-h-[32px] bg-v7-app px-[11px] py-[7px] text-[12px] before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-[""]', a.sug ? 'border-v7-accent text-v7-accent' : 'border-v7-line text-v7-ink'))}>{a.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 37 After CHI ──
function Wrapped({ q, p, v, onShare }: { q: Question; p: Programme; v: V7; onShare: () => void }) {
  const dev = useDevice();
  const heard = heardOf(dev) as Set<string>;
  const byKind = QUESTION_KINDS.map(k => [k, q.keys.filter(x => heard.has(x) && kindIn(q.arc, q.wild, x) === k).length] as const).filter(([, n]) => n);
  const WORDS: Record<string, (n: number) => string> = {
    agree: n => `${n} that ${n === 1 ? 'agrees' : 'agree'}`, depends: n => `${n} that ${n === 1 ? 'shows' : 'show'} where it depends`,
    angle: n => `${n} from a new angle`, wild: n => plural(n, 'wildcard'),
  };
  const parts = byKind.map(([k, n]) => WORDS[k](n));
  const line = parts.length ? `You heard ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.` : null;
  // authors loaded up front: Safari refuses a clipboard write that follows an awaited fetch
  const [people, setPeople] = useState<Record<string, { name: string }> | null>(null);
  useEffect(() => { loadPeople().then(setPeople, () => setPeople({})); }, []);
  const copy = async () => {
    const keys = v.saved.length ? v.saved : toReadKeys([q.arc], heard);
    try {
      if (!people) throw new Error('not yet');
      const items = keys.map(k => {
        const raw = p.schedule.index.papers.get(k) as { title: string; authors?: string[]; doi: string | null } | undefined;
        return { key: k, title: raw?.title ?? k, authors: (raw?.authors ?? []).map(a => people[a]?.name).filter((x): x is string => !!x), doi: raw?.doi ?? null };
      });
      await navigator.clipboard.writeText(readingTxt(items));
      toast(`Reading list copied with DOI links (${plural(items.length, 'talk')})`);
    } catch { toast("Couldn't copy here. Try again in the browser."); }
  };
  return (
    <>
      <div className="rise flex flex-col gap-[6px] rounded-[18px] bg-v7-accent p-[18px] text-v7-on-accent">
        <span className="t-micro opacity-90">Your CHI</span>
        <span className="t-title-page">You came with one question. Here's where it went.</span>
      </div>
      <div className="grid grid-cols-3 gap-[8px]">
        {([[heard.size, 'talks heard'], [v.asked.length, v.asked.length === 1 ? 'question asked' : 'questions asked'], [v.saved.length, 'saved to read']] as const).map(([n, l]) => (
          <div key={l} className="rise flex flex-col items-center gap-[2px] rounded-[14px] border border-v7-line bg-v7-card px-[6px] py-[12px] text-center">
            <b className="text-[28px] leading-[1.1] font-extrabold tabular-nums">{n}</b><span className="t-fine whitespace-nowrap text-v7-muted">{l}</span>
          </div>
        ))}
      </div>
      <Card><Eyebrow>Your question</Eyebrow><span className="text-[17px] leading-[1.25] font-semibold">{q.arc.query}</span>{line && <span className="t-body-small text-v7-muted">{line}</span>}</Card>
      <Shelf title="Read later" />
      <div>{v.saved.length ? v.saved.map(k => <TalkItem key={k} k={k} kind={kindIn(q.arc, q.wild, k)} />) : <Empty>Nothing saved. Tap ♡ on a talk during CHI to keep it here.</Empty>}</div>
      <div className="rise flex flex-wrap gap-[8px]">
        <PrimaryButton size="small" onClick={onShare}>Share my CHI</PrimaryButton>
        <GhostButton onClick={() => void copy()}>Copy reading list</GhostButton>
      </div>
    </>
  );
}

// ── 14 All talks ──
export function AllTalks({ id }: { id: string }) {
  const q = useQuestion(id), p = useProgramme(), v = useV7();
  const [share, setShare] = useState(false);
  if (q === undefined || !p) return <Page label="All talks"><Back /><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
  if (!q) return <Page label="All talks"><Back /><Empty>This question is no longer on this phone.</Empty></Page>;
  const tribe = TRIBE[q.arc.tribe];
  const kinds = Object.entries({ Talks: ['Paper', 'Journals'], Posters: ['Posters', 'Student Research Competition'], Demos: ['Interactive Demos'] })
    .filter(([, t]) => q.keys.some(k => t.includes(p.talk(k)?.kind ?? ''))).map(([n]) => n);
  const addAll = () => {
    const add = q.keys.filter(k => !v.day.includes(k));
    if (!add.length) return;
    addToDay(add);
    toast(`Added ${plural(add.length, 'talk')}. Overlaps are marked in My CHI.`, () => removeFromDay(add));
  };
  return (
    <Page label="All talks">
      <Back />
      <TopBar eyebrow={tribe ? <span className="flex items-center gap-[6px]"><span aria-hidden="true">{tribe.shape}</span>{tribe.name}</span> : 'Your question'} onShare={() => setShare(true)} />
      <div className="rise flex flex-col gap-[4px]">
        <h1 className="t-title-page [text-wrap:pretty]">{q.arc.query}</h1>
        <Fine>{[countOf(q), daysOf(p, q.keys).join(', '), kinds.join(', ')].filter(Boolean).join(' · ')}</Fine>
      </div>
      <div className="rise flex flex-wrap gap-[8px]">
        {q.keys.length > 0 && (q.keys.every(k => v.day.includes(k)) ? <GhostButton className="border-v7-ink" onClick={addAll}>✓ In your day</GhostButton> : <PrimaryButton size="small" onClick={addAll}>Add all to my day</PrimaryButton>)}
        <GhostButton onClick={() => askEdit(q.arc.query)}>Change question</GhostButton>
      </div>
      <Shelf title="Mixes" />
      <Tiles q={q} p={p} />
      <Shelf title="All talks" />
      <div>{q.keys.length ? q.keys.map(k => <TalkItem key={k} k={k} kind={kindIn(q.arc, q.wild, k)} why={whyOf(q.arc, k)} />) : <Empty>No talks for this question yet.</Empty>}</div>
      <ShareSheet arc={q.arc} open={share} onClose={() => setShare(false)} />
    </Page>
  );
}

// ── 15 Mix ──
const ANGLE: Partial<Record<Kind, ArcNode['angle']>> = { agree: 'S', depends: 'T', angle: 'R' };
export function MixView({ id, mix }: { id: string; mix: string }) {
  const q = useQuestion(id), p = useProgramme(), v = useV7(), dev = useDevice(), now = useNow();
  const [share, setShare] = useState(false);
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ k: string; how: 'swap' | 'pick' | 'added' } | null>(null);
  if (q === undefined || !p) return <Page label="Mix"><Back /><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
  const m = q?.mixes.find(x => x.id === mix);
  if (!q || !m) return <Page label="Mix"><Back /><Empty>This mix is no longer on this phone.</Empty></Page>;
  const arc = q.arc;
  const over = isOver(now, { days: DAYS, timeZone: p.tz });
  const notOver = (k: string) => { const t = p.talk(k); return !!t && (over || t.end == null || t.end > now); };
  const allIn = m.keys.length > 0 && m.keys.every(k => v.day.includes(k));
  const addMix = () => {
    const add = m.keys.filter(k => !v.day.includes(k));
    if (!add.length) return;
    addToDay(add);
    toast(`Added ${plural(add.length, 'talk')} to your day`, () => removeFromDay(add));
  };
  // ⋯ (user 11/28 "Not relevant"): the talk leaves, the engine's next best for the same angle takes its place; it stays off
  const swap = async (key: string) => {
    const node = arc.nodes.find(n => n.key === key);
    const wild = m.kind === 'wild';
    if (!wild && !node) return;
    setLeaving(key);
    const exclude = [...arc.nodes.map(n => n.key), ...q.wild, ...(hiddenOf(dev, arc.id) as string[]), key];
    const e = engineFor(arc.engine);
    const [list] = await Promise.all([
      (wild ? e.wildcard(arc.query, exclude, 12, arc.filters) : e.suggest(arc.query, node!.angle, exclude, 12, arc.filters)).catch(() => null),
      new Promise(r => setTimeout(r, reduced() ? 0 : 220)),
    ]);
    // the engine failed (offline, model not loaded): keep the talk rather than drop it
    if (!list) { setLeaving(null); toast("Couldn't find another talk. Try again in a moment."); return; }
    const next = list.find(n => notOver(n.key)) ?? null;
    update(s => hideTalk(s, arc.id, key));
    let undo: () => void;
    if (wild) {
      const before = q.wild;
      setWild(arc.id, next ? before.map(k => (k === key ? next.key : k)) : before.filter(k => k !== key));
      undo = () => { setWild(arc.id, before); update(s => unhideTalk(s, arc.id, key)); };
    } else {
      const nodes = next ? arc.nodes.map(x => (x.key === key ? next : x)) : arc.nodes.filter(x => x.key !== key);
      await saveArc({ ...arc, nodes, tension: tensionFor(arc, nodes) });
      undo = () => { void saveArc(arc); update(s => unhideTalk(s, arc.id, key)); };
    }
    setLeaving(null);
    toast(next ? 'Swapped for the next best talk' : 'Removed from this mix', undo);
  };
  const canSwap = m.kind !== 'theme' && m.kind !== 'pick'; // a theme is a session: a swapped-in talk would land in another theme; picks are yours
  const canAdd = !!ANGLE[m.kind];
  const ti = themeIndex(q.mixes, m);
  return (
    <Page label={`${KIND[m.kind].name}: ${m.title}`}>
      <div className="flex items-center justify-between"><Back /><IconButton compact icon="share" label="Share this question" onClick={() => setShare(true)} /></div>
      {/* 150 px cover that says what the mix is (사용자 결정 「15 믹스 표지 150px, 설명을 표지 안으로, 아래 중복 카드 제거」) */}
      <div className="flex min-h-[150px] flex-col gap-[6px] rounded-[18px] p-[16px] text-white" style={{ background: coverOf(m, ti), viewTransitionName: 'mix-cover' }}>
        <span className="flex items-center gap-[10px]">
          <span className="inline-flex size-[36px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--v7-white-18)]"><Glyph kind={m.kind} tone="white" size={22} /></span>
          <span className="t-micro opacity-90">{KIND[m.kind].name} · {plural(m.keys.length, 'talk')}</span>
        </span>
        <h1 className="mt-auto t-title-page">{m.title}</h1>
        <p className="t-body-small">{m.kind === 'theme' ? m.sub : WHAT[m.kind]}</p>
      </div>
      <div className="rise flex flex-wrap gap-[8px]">
        {m.keys.length > 0 && (allIn ? <GhostButton className="border-v7-ink" onClick={addMix} aria-pressed>✓ In your day</GhostButton> : <PrimaryButton size="small" onClick={addMix} aria-pressed={false}>Add to my day</PrimaryButton>)}
        {canAdd && <GhostButton onClick={() => setAdding(true)}>+ Add talks</GhostButton>}
      </div>
      <div>
        {m.keys.length ? m.keys.map(k => (
          <div key={k} style={reduced() ? undefined : { transition: 'opacity .22s ease-in, transform .22s ease-in', ...(leaving === k ? { opacity: 0, transform: 'translateX(-16px)' } : {}) }}>
            {/* inside a mix its own angle goes without saying; only a talk put here with Add anyway shows the angle ARC read (사용자 결정 12/02) */}
            <TalkItem k={k} kind={v.anyway[`${arc.id}|${k}`] as Kind | undefined} why={whyOf(arc, k)} onMore={m.kind === 'pick' || (canSwap && !leaving) ? () => setMenu({ k, how: m.kind === 'pick' ? 'pick' : 'swap' }) : undefined} />
          </div>
        )) : <Empty>No talks in this mix now.</Empty>}
        {/* talks you put here that ARC reads as off the question: in the mix, marked as yours, not in its counts */}
        {(v.added[arc.id]?.[m.id] ?? []).filter(k => !m.keys.includes(k)).map(k => (
          <TalkItem key={`you-${k}`} k={k} why="You added this. ARC reads it as off your question, so it isn't in the counts."
            onMore={() => setMenu({ k, how: 'added' })} />
        ))}
      </div>
      {canSwap && m.keys.length > 0 && <Fine className="rise">Not useful? ⋯ swaps a talk for the next best one.</Fine>}
      {/* ⋯ asks first (사용자 12/03 「... 논문 목록에 이게 왜 remove가 되는거지」: a tap took the talk away with no word on what it does) */}
      <Sheet open={!!menu} onClose={() => setMenu(null)} label="Talk options">
        {menu && <>
          <h2 className="text-[17px] leading-[1.25] font-extrabold break-words">{p.talk(menu.k)?.title}</h2>
          <div className="flex flex-col">
            <button type="button" onClick={() => { const k = menu.k; setMenu(null); openTalk(k); }} className="flex min-h-[52px] items-center border-b border-v7-line text-left t-label-semibold">Open the talk</button>
            {menu.how === 'swap' && <button type="button" onClick={() => { const k = menu.k; setMenu(null); void swap(k); }} className="flex min-h-[52px] flex-col justify-center border-b border-v7-line text-left">
              <span className="t-label-semibold">Swap for the next best talk</span><span className="t-fine text-v7-muted">This one leaves {m.title}; ARC puts its next best in its place. Undo in the note.</span></button>}
            {menu.how === 'pick' && <button type="button" onClick={() => { const k = menu.k; setMenu(null); removePick(arc.id, k); toast('Removed from My picks', () => addPick(arc.id, k)); }} className="flex min-h-[52px] items-center text-left t-label-semibold text-v7-live">Remove from My picks</button>}
            {menu.how === 'added' && <button type="button" onClick={() => { const k = menu.k; setMenu(null); removeFromMix(arc.id, m.id, k); toast('Removed from this mix', () => addToMix(arc.id, m.id, k)); }} className="flex min-h-[52px] items-center text-left t-label-semibold text-v7-live">Remove from this mix</button>}
          </div>
        </>}
      </Sheet>
      {canAdd && adding && <AddTalks open={adding} onClose={() => setAdding(false)} arc={arc} mix={m} wild={q.wild} />}
      <ShareSheet arc={arc} open={share} onClose={() => setShare(false)} />
    </Page>
  );
}

// 15b + Add talks: programme search (title, author, topic, then abstracts); the Arc's engine says which kind each fits.
let everyAbstract: Promise<Record<string, string>> | null = null;
const abstracts = () => (everyAbstract ??= Promise.all([...DAYS, 'unscheduled'].map(d => loadAbstracts(d))).then(l => Object.assign({}, ...l)).catch(e => { everyAbstract = null; throw e; }));

function AddTalks({ open, onClose, arc, mix, wild }: { open: boolean; onClose: () => void; arc: Arc; mix: Mix; wild: string[] }) {
  const { data, error } = useExploreData();
  const p = useProgramme();
  const [text, setText] = useState('');
  const [res, setRes] = useState<{ key: string; node: ArcNode | null }[] | null | 'error'>(null);
  const angle = ANGLE[mix.kind]!;
  const taken = useRef<string[]>([]);
  taken.current = [...arc.nodes.map(n => n.key), ...wild]; // already in this question (a wildcard too)
  useEffect(() => {
    const s = text.trim();
    if (!s || !data) { setRes(null); return; }
    let live = true;
    const t = setTimeout(async () => {
      try {
        const hits = (searchTalks(data.index, s) as { key: string }[]).map(h => h.key).filter(k => !taken.current.includes(k) && p?.talk(k)).slice(0, 8);
        if (hits.length < 8) {
          const all = await abstracts().catch(() => ({} as Record<string, string>));
          for (const [k, a] of Object.entries(all)) {
            if (hits.length >= 8) break;
            if (!taken.current.includes(k) && !hits.includes(k) && p?.talk(k) && abstractHit(a, s)) hits.push(k);
          }
        }
        if (!live) return;
        const judged = hits.length ? await engineFor(arc.engine).judge(arc.query, hits) : [];
        if (live) setRes(hits.map((key, i) => ({ key, node: judged[i] ?? null })));
      } catch { if (live) setRes('error'); }
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [text, data, arc.query, arc.engine]); // eslint-disable-line react-hooks/exhaustive-deps
  // Interpretation (prototype data-addto): "Add anyway" puts the talk in this mix, under this mix's angle
  const add = async (key: string, node: ArcNode) => {
    const { kind, ...rest } = node; // kind belongs to Reframes only (Arc 0.2.0)
    const nodes = [...arc.nodes, angle === 'R' ? { ...node, key, angle } : { ...rest, key, angle }];
    void kind;
    await saveArc({ ...arc, nodes, tension: tensionFor(arc, nodes) });
    const read = ({ S: 'agree', T: 'depends', R: 'angle' } as const)[node.angle];
    if (read !== mix.kind) setV7(v => ({ anyway: { ...v.anyway, [`${arc.id}|${key}`]: read } }));
    onClose(); setText('');
    toast('Added to this mix', () => void saveArc(arc));
  };
  return (
    <Sheet open={open} onClose={onClose} label={`Add to “${mix.title}”`}>
      <h2 className="text-[17px] leading-[1.25] font-extrabold">Add to “{mix.title}”</h2>
      <Field label="Search title, author or abstract" value={text} onChange={setText} placeholder="Search title, author or abstract" autoFocus />
      <div role="status" className="t-fine text-v7-muted">
        {error ? "Couldn't load the programme. Check your connection and try again." : text.trim() && (!data || res === null) ? 'Searching…' : res === 'error' ? "Couldn't search. Check your connection and try again." : res && !res.length ? 'No talks found.' : ''}
      </div>
      {res && res !== 'error' && res.map(({ key, node }) => {
        const t = p?.talk(key); if (!t) return null;
        const k = node ? (({ S: 'agree', T: 'depends', R: 'angle' } as const)[node.angle]) : null;
        const fits = k === mix.kind;
        return (
          <div key={key} className="flex items-center gap-[8px] border-b border-v7-line py-[12px]">
            <button type="button" onClick={() => openTalk(key)} className="flex min-w-0 flex-1 flex-col gap-[4px] text-left">
              {k && <Tag kind={k} />}
              <span className="t-title-row">{t.title}</span>
              <span className="t-fine text-v7-muted">{fits ? 'Fits this mix' : k ? `ARC reads this as “${KIND[k].name}”, not “${KIND[mix.kind].name}”` : 'ARC reads this as not about your question'}</span>
            </button>
            {node ? <GhostButton onClick={() => void add(key, node)}>{fits ? 'Add' : 'Add anyway'}</GhostButton>
              // ARC reads it as off the question: it still goes in this mix, as yours, outside the answer's counts (사용자 12/03 「agrees 안에
              // 들어와서 add Talk 한 이유가 없어서」 — it used to have no button, so people added it to their day instead)
              : <GhostButton onClick={() => { addToMix(arc.id, mix.id, key); onClose(); setText(''); toast('Added to this mix', () => removeFromMix(arc.id, mix.id, key)); }}>Add anyway</GhostButton>}
          </div>
        );
      })}
    </Sheet>
  );
}
