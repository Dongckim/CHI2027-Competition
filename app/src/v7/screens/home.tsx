// Home and mixes (12–15, 23, 24, 29, 35, 37): the question with its count and mixes, the week with its overlaps, After CHI,
// all talks of a question, and one mix with + Add talks and ⋯ swap. Everything is counted from the Arc and the programme;
// nothing is written per question (mix names, "why" lines and summaries wait for Claude: docs/handoff/claude-api-plan.md).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useArcs, saveArc, deleteArc, loadArcs } from '../../arc/store';
import { STORAGE_KEY } from '../../state/device.js';
import { engineFor, topicHelp, type Arc, type ArcNode } from '../../engine';
import { useNow } from '../../clock.js';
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
import { Page, Eyebrow, Fine, Shelf, Card, Empty, Sheet, toast, useQuestion, isLive, TalkItem, sameArc, AlreadyHave, type Question } from '../shell';
import { Back, Field, GhostButton, Glyph, IconButton, KIND, MixTile, PendingTile, PrimaryButton, SecondaryButton, Segments, ShareButton, Tag, TextLink, type Kind } from '../ui';
import { makePath, useV7, addToDay, removeFromDay, setCurrent, setWild, choose, unchoose, pairKey, setV7, addPick, removePick, addToMix, removeFromMix, setView, mineOf, type V7 } from '../state';
import { useProgramme, chiTalks, DAYS, longDay, shortDay, dateNum, initials, type Programme, type Talk } from '../programme';
import { WHAT, kindIn, plainOf, BAR_KINDS, mixesOf, type Mix } from '../mixes';
import { push, tab, replace } from '../nav';
import { ShareSheet } from './share';
import { ByDay } from './byday';
import { PasteLink } from './talk';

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

/** 13: how the talks relate, not a verdict on them (feedback 12/04: 「의도적으로 편을 가르는 방향은 … 학계에서 출판된 논문에 대한 평가는
 *  peer review system을 거치기 때문에 조금 더 조심」). Only when nothing reports on it head-on does it say so. */
export function relationLine(agree: number, depends: number) {
  return !agree && !depends ? 'No talk here studies it head-on. Another lens comes closest.' : 'How CHI talks relate to your question';
}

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

export function Home() {
  const q = useQuestion(), p = useProgramme(), now = useNow(), arcs = useArcs(), v = useV7(), dev = useDevice();
  const [share, setShare] = useState(false);
  const over = p ? isOver(now, { days: DAYS, timeZone: p.tz }) : false;
  // no question yet (Browse the programme, then Home): Welcome again, not a second "Start with one question" page
  // (사용자 12/04 「Start One Question 페이지 지우고 아직 질문이 하나도 없으면, 다시 welcome 페이지로」)
  // only when there is truly none: while one question is deleted, the current one is empty for a moment and Undo must
  // still land on Home (v7-check 13 Undo)
  const none = q === null && arcs !== null && !arcs.some(a => a.source === 'mine' || v.friends.includes(a.id));
  useEffect(() => { if (none) replace('welcome'); }, [none]);
  if (q === undefined || !p || !q) return <Page label="Home" tabs="home"><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
  // the greeting follows the same clock as the rest of the page, the demo clock outside CHI, in the venue's time zone
  // (V13 fresh judge: "Good afternoon" beside "Tue 10:00"; replaces 12/03 「Good Morning 도 시간 맞춰서」, which used the phone's clock)
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: p.tz, hour: '2-digit', hourCycle: 'h23' }).format(now));
  const greet = over ? 'CHI is over' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <Page label="Home" tabs="home">
      <TopBar title={greet} onShare={() => setShare(true)} />
      {/* after CHI the first thing is what you heard and saved, not planning (designer v8 82: 「학회가 끝나면 홈 맨 위에 '들은 발표
          · 저장한 발표 보기' 카드」) */}
      {over && (
        <button type="button" onClick={() => { try { sessionStorage.setItem('v7.jump', 'after'); } catch { /* no storage */ } tab('mychi'); }}
          className="rise flex w-full items-center justify-between gap-[10px] rounded-[16px] bg-v7-ink px-[16px] py-[14px] text-left text-white">
          <span className="flex flex-col gap-[2px]"><span className="t-label-semibold">See the talks you heard and saved</span>
            <span className="t-body-small opacity-80">{[`${(heardOf(dev) as Set<string>).size} heard`, `${v.saved.length} saved`].join(' · ')} · reading list with DOI links</span></span>
          <span aria-hidden="true" className="t-label-semibold">›</span>
        </button>
      )}
      {/* stage D1 (사용자 결정 12/03, designer.md §41): the question leads, time is a view inside it (By mix | By day); the time
          views of your whole day are My CHI's. Your talk today: a small banner on that day only */}
      <PresentToday p={p} now={now} over={over} />
      <QuestionRail current={q.arc.id} />
      <Today key={q.arc.id} q={q} p={p} now={now} v={v} onShare={() => setShare(true)} />
      <ShareSheet arc={q.arc} open={share} onClose={() => setShare(false)} />
    </Page>
  );
}

// 12 reveal: tiles one by one, 600 ms apart, when Building has just made this Arc (sessionStorage flag)
function useReveal(q: Question, wildLoaded: boolean) {
  // the first Home of a new question: a skeleton until every part is in (the wildcards come from a second engine call),
  // then all of it at once (사용자 12/04 「요소가 제각각으로 와서 … 스켈레톤 UI 있다가 데이터 다 오면 애니메이션으로 깔끔하게」)
  const [on] = useState(() => { try { return sessionStorage.getItem('v7.reveal') === q.arc.id; } catch { return false; } });
  // a slow or silent engine must not hold the skeleton: after 6 s the page comes with what is there (the wildcard tile joins)
  const [late, setLate] = useState(false);
  const [held, setHeld] = useState(!on); // at least 0.5 s of skeleton, so it never flashes
  useEffect(() => { if (!on) return; const a = setTimeout(() => setLate(true), 6000), b = setTimeout(() => setHeld(true), 500); return () => { clearTimeout(a); clearTimeout(b); }; }, [on]);
  const done = !on || ((wildLoaded || late) && held);
  useEffect(() => { if (on && done) try { sessionStorage.removeItem('v7.reveal'); } catch { /* no storage */ } }, [on, done]);
  return { done, revealing: on && done };
}

/** The first Home's shape while its parts arrive: question card with its bar, people, the four tiles. */
function HomeSkeleton() {
  const line = (w: string, h = '.82em') => <span className="why-skel" style={{ width: w, height: h }} />;
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-[14px]">
      <span className="sr-only">Making your mixes…</span>
      <div aria-hidden="true" className="flex flex-col gap-[6px] rounded-[18px] border border-v7-line bg-v7-card px-[14px] py-[14px]">
        {line('28%')}{line('88%', '1.1em')}{line('58%', '1.1em')}
        <span className="pt-[6px]">{line('100%', '10px')}</span>
        <div className="grid grid-cols-2 gap-x-[10px]">{[0, 1, 2, 3].map(i => <span key={i}>{line('72%')}</span>)}</div>
      </div>
      <div aria-hidden="true" className="flex flex-col gap-[8px]">
        {line('46%', '1.1em')}
        <div className="flex gap-[20px]">{[0, 1, 2, 3].map(i => <span key={i} className="why-skel shrink-0" style={{ width: 56, height: 56, borderRadius: 999 }} />)}</div>
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-[10px]">{[0, 1, 2, 3].map(i => <PendingTile key={i} />)}</div>
    </div>
  );
}

function Today({ q, p, now, v, onShare }: { q: Question; p: Programme; now: number; v: V7; onShare: () => void }) {
  const shown = q.mixes.filter(m => m.keys.length);
  // the first + in Search made My picks: it appears in front with a pop and a ring once (사용자 12/03 「바로 앞에 새로운 폴더가 딱
  // 나타나는 인터렉션」)
  const [pickNew] = useState(() => { try { if (sessionStorage.getItem('v7.pickNew') === q.arc.id) { sessionStorage.removeItem('v7.pickNew'); return true; } } catch { /* no storage */ } return false; });
  const wildLoaded = v.wild[q.arc.id] !== undefined || q.arc.source !== 'mine';
  const { done, revealing } = useReveal(q, wildLoaded);
  const talks = q.keys.map(k => p.talk(k)).filter((t): t is Talk => !!t);
  const pool = [...new Set([...v.day, ...q.keys])].map(k => p.talk(k)).filter((t): t is Talk => !!t);
  // Live now speaks for the question: a wildcard (off the question on purpose) is not promoted there unless it is in the
  // person's day (review 12/02: a smart-home privacy wildcard headed a question about blind navigation)
  const wildKeys = new Set(q.mixes.filter(m => m.kind === 'wild').flatMap(m => m.keys));
  const liveList = pool.filter(t => isLive(t, now) && (!wildKeys.has(t.key) || v.day.includes(t.key)));
  const liveCard = liveList.find(t => v.day.includes(t.key)) ?? liveList[0] ?? null;
  // "Starting soon" is today's; when today has nothing left, the next day that has talks, named ("Next: Wed")
  const upcoming = talks.filter(t => t.start != null && t.start >= now).sort((a, b) => a.start! - b.start!);
  // the next talk has its own card above: the list starts after it (V12 P1-9: one talk shown three times)
  const after = done ? upcoming.slice(1) : upcoming; // the card shows once the mixes are revealed
  const soon = after.filter(t => t.day === after[0]?.day);
  // "Starting soon" only within 15 minutes; later today it says how long ("In 4h · 14:00") (사용자 12/03)
  const inHow = (t: Talk) => { const m = Math.round((t.start! - now) / 60000); return m <= 15 ? 'Starting soon' : `In ${m < 60 ? `${m} min` : `${Math.floor(m / 60)}h`} · ${t.clock}`; };
  const soonTitle = soon[0] && soon[0].day !== localDay(now, p?.tz ?? 'UTC') ? `Next: ${soon[0].weekday}` : soon[0] ? inHow(soon[0]) : 'Starting soon';
  // each first author once, with their programme key (people.json) so the face opens their page (stage C2)
  const authorOf = (k: string) => ((p.schedule.index.papers.get(k) as { authors?: string[] } | undefined)?.authors ?? [])[0] ?? null;
  const people = [...new Map(upcoming.filter(t => t.first && authorOf(t.key)).map(t => [authorOf(t.key)!, t])).entries()].slice(0, 8).map(([person, t]) => ({ ...t, person }));
  const total = chiTalks(p);
  const view = v.view[q.arc.id] ?? 'mix'; // By mix by default; each question keeps the last one chosen (사용자 결정 9)
  const inDay = q.keys.filter(k => v.day.includes(k)).length;
  if (!done) return <HomeSkeleton />;
  return (
    // everything mounts in one frame and rises once, in order (v7-reveal: also after a push, which turns .rise off);
    // a real box with the page's own gap (display: contents left axe unsure of the backgrounds under it)
    <div className={cx('flex flex-col gap-[12px]', revealing && 'v7-reveal')}>
      {q.mode === 'topic' ? <TopicBlock q={q} onShare={onShare} /> : <AnswerBlock q={q} done onShare={onShare} />}
      {/* who to meet and what to ask, right under the question: ARC is for meeting people and asking at talks, not for sorting
          papers (feedback 12/04; 사용자 「소셜 기능을 앞으로 꺼내요 … 질문 카드 바로 아래에」) */}
      {(people.length > 0 || upcoming[0]) && (
        <section aria-label="Meet and ask" className="rise flex flex-col gap-[10px]">
          {people.length > 0 && <>
            <Shelf title={q.mode === 'topic' ? 'People near this topic' : 'People near your question'} />
            <div className="v7-rail -mx-[18px] flex gap-[12px] px-[18px] pb-[4px]">
              {people.map(t => {
                const k = kindIn(q.arc, q.wild, t.key);
                return (
                  <button key={t.key} type="button" onClick={() => push(`person/${encodeURIComponent(t.person)}`)}
                    className="flex w-[92px] shrink-0 flex-col items-center gap-[2px] text-center">
                    <span aria-hidden="true" className="mb-[4px] grid size-[56px] place-items-center rounded-full text-[14px] font-extrabold text-white" style={{ background: k ? KIND[k].color : 'var(--v7-ink)' }}>{initials(t.first)}</span>
                    <span className="t-label-small line-clamp-2 min-h-[2.4em]">{t.first}</span>
                    <span className="t-fine text-v7-muted">Talk<br />{t.when}</span>
                  </button>
                );
              })}
            </div>
          </>}
          {upcoming[0] && (
            <Card>
              <span className="t-eyebrow text-v7-muted">At your next talk · {upcoming[0].when}</span>
              <span className="t-label-semibold line-clamp-2">{upcoming[0].title}</span>
              <div className="flex flex-wrap gap-[8px] pt-[2px]">
                <GhostButton onClick={() => push(`talk/${encodeURIComponent(upcoming[0].key)}/ask`)}>Ask the authors</GhostButton>
                {q.arc.tribe && <GhostButton onClick={() => push(`talk/${encodeURIComponent(upcoming[0].key)}/find`)}>Find each other</GhostButton>}
              </div>
            </Card>
          )}
        </section>
      )}
      <p className="rise t-body-small text-v7-muted"><b className="text-v7-ink tabular-nums">{inDay}</b> of {plural(q.keys.length, 'talk')} in your day</p>
      <div className="rise"><Segments label="View" value={view} onChange={x => setView(q.arc.id, x as 'mix' | 'day')} options={[{ id: 'mix', name: 'By mix' }, { id: 'day', name: 'By day' }]} /></div>
      {view === 'day' ? <ByDay q={q} p={p} now={now} /> : <>
      <Shelf title={q.mode === 'topic' ? 'Themes' : 'Made for your question'} action={<TextLink arrow={false} onClick={() => push(`q/${q.arc.id}`)}>All talks ›</TextLink>} />
      <div className="rise grid grid-cols-2 gap-[10px]">{shown.map(m => <Tile key={m.id} q={q} p={p} m={m} className={m.kind === 'pick' && pickNew ? 'pick-new' : undefined} />)}</div>
      {q.mode === 'question' && done && q.arc.tension === 'none' && <NoDepends arc={q.arc} />}
      {liveCard && (
        <Card onClick={() => openTalk(liveCard.key)} className="border-v7-live shadow-[0_0_0_1px_var(--v7-live)]">
          <span><span className="t-micro rounded-full bg-v7-live px-[7px] py-[2px] text-white">Live now</span></span>
          <span className="t-title-row">{liveCard.title}</span>
          <span className="t-fine text-v7-muted">{[liveCard.when, liveCard.room].filter(Boolean).join(' · ')} · Tap to ask a question</span>
        </Card>
      )}
      <Fine className="rise">{`${plural(shown.length, 'mix', 'mixes')} from ${total.toLocaleString('en-US')} CHI talks`}</Fine>
      {done && (
        <>
          {liveList.length > 1 && <><Shelf title="On now" /><div>{liveList.filter(t => t !== liveCard).map(t => <TalkItem key={t.key} k={t.key} kind={kindIn(q.arc, q.wild, t.key)} />)}</div></>}
          {soon.length > 0 && <><Shelf title={soonTitle} /><div>{soon.slice(0, 3).map(t => <TalkItem key={t.key} k={t.key} kind={kindIn(q.arc, q.wild, t.key)} />)}</div></>}
        </>
      )}
      </>}
    </div>
  );
}

// ⋯ on the question: edit it (a new question from these words) or delete it, with Undo as everywhere else (사용자 12/03 「질문 삭제 기능」)
function QuestionMenu({ arc }: { arc: Arc }) {
  const [open, setOpen] = useState(false), [lastAsk, setLastAsk] = useState(false);
  const arcs = useArcs();
  // the last question: ARC starts over instead (사용자 12/04 「ARC를 모두 삭제하면 팝업으로 이게 마지막 ARC라고 지우면 기존 데이터들도 다 사라져
  // 처음부터 시작」): every question and this phone's ARC data go, then Welcome
  const last = !(arcs ?? []).some(a => a.source === 'mine' && a.id !== arc.id);
  const startOver = async () => {
    for (const a of await loadArcs()) await deleteArc(a.id);
    try { localStorage.removeItem(STORAGE_KEY); sessionStorage.clear(); } catch { /* no storage */ }
    location.replace(`${location.pathname}${location.search}#/v7/welcome`); location.reload();
  };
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
          <button type="button" onClick={() => (last ? setLastAsk(true) : void remove())} className="flex min-h-[52px] items-center text-left t-label-semibold text-v7-live">Delete this question</button>
        </div>
        {lastAsk ? (
          <div role="alert" className="flex flex-col gap-[10px] pt-[4px]">
            <p className="t-body m-0 font-semibold">This is your last question.</p>
            <p className="t-body-small m-0 text-v7-muted">Deleting it clears ARC on this phone: your day, saved and heard talks, and My picks. You start again from the beginning.</p>
            <div className="flex flex-wrap gap-[8px]">
              <PrimaryButton size="small" onClick={() => void startOver()}>Delete and start over</PrimaryButton>
              <GhostButton onClick={() => { setLastAsk(false); setOpen(false); }}>Keep it</GhostButton>
            </div>
          </div>
        ) : <Fine>Deleting removes its mixes and My picks from this phone. Saved talks and your day stay.</Fine>}
      </Sheet>
    </>
  );
}

/** The question's bar: every talk by kind, the same on a saved question and on a topic's questions (사용자 12/03 「똑같은 그래프바」). */
function DistBar({ value }: { value: (k: Kind) => number }) {
  return (
    <div aria-hidden="true" className="v7-dist flex h-[12px] gap-[2px] overflow-hidden rounded-full bg-v7-line">
      {BAR_KINDS.map(k => <span key={k} data-bar={k} className="min-w-0 basis-0" style={{ background: KIND[k].color, flexGrow: value(k) }} />)}
    </div>
  );
}
/** Counts by kind of an Arc not saved yet (a topic's question), as its saved mixes would count them. */
const countsOf = (arc: Arc, p: Programme | null, wild: string[] = []) => {
  const ms = mixesOf(arc, wild, p);
  return Object.fromEntries(BAR_KINDS.map(k => [k, ms.filter(m => m.kind === k).reduce((n, m) => n + m.keys.length, 0)])) as Record<Kind, number>;
};
const countsLine = (c: Record<Kind, number>, query: string) => (['agree', 'depends', 'angle', 'wild'] as Kind[]).filter(k => c[k]).map(k => `${c[k]} ${plainOf(k, c[k], query)}`).join(' · ');

function AnswerBlock({ q, done, onShare }: { q: Question; done: boolean; onShare: () => void }) {
  const count = (k: Kind) => q.mixes.filter(m => m.kind === k).reduce((s, m) => s + m.keys.length, 0);
  const c = Object.fromEntries([...QUESTION_KINDS, 'pick' as Kind].map(k => [k, count(k)])) as Record<Kind, number>;
  const legend: Kind[] = [...QUESTION_KINDS, ...(c.pick ? ['pick' as Kind] : [])];
  const mixOf = (k: Kind) => q.mixes.find(m => m.kind === k);
  // the bar grows once the reveal has shown that kind (grows from 0 after mount: v7-dist transition)
  const [grown, setGrown] = useState(reduced());
  useEffect(() => { const t = requestAnimationFrame(() => setGrown(true)); return () => cancelAnimationFrame(t); }, []);
  const shownKind = (_k: Kind) => true; // the skeleton waits for every part (useReveal): nothing is held back here
  return (
    <section aria-label="How CHI talks relate to your question" className="rise flex flex-col gap-[8px] rounded-[18px] border border-v7-line bg-v7-card px-[14px] pt-[14px] pb-[10px]">
      <div className="flex items-start justify-between gap-[8px]">
        <div className="flex min-w-0 flex-col gap-[3px]"><Eyebrow>Your question</Eyebrow>{/* three lines and …; the whole question heads All talks (V12 P2-8) */}<span className="line-clamp-3 text-[19px] leading-[1.25] font-semibold break-words">{q.arc.query}</span></div>
        <QuestionMenu arc={q.arc} />
      </div>
      <UnderTitle arc={q.arc} />
      {/* both lines sit in one cell, so the card is its final height from the start: it used to grow by ~75 px when the
          reveal ended and push the tiles down (사용자 「질문 등록할때도 한번 튕기는 형상」 12/02) */}
      <p role="status" className="grid text-[15px] leading-[1.35] font-extrabold">
        <span className={cx('[grid-area:1/1] transition-[opacity,visibility] duration-300', !done && 'invisible opacity-0')}>{relationLine(c.agree, c.depends)}</span>
        <span className={cx('[grid-area:1/1] transition-[opacity,visibility] duration-200', done && 'invisible opacity-0')}>Reading CHI talks…</span>
      </p>
      <DistBar value={k => (grown && shownKind(k) ? c[k] : 0)} />
      <div className="grid grid-cols-2 gap-x-[10px]">
        {legend.map(k => {
          const m = mixOf(k), on = shownKind(k) && !!m?.keys.length;
          const body = <><Glyph kind={k} size={14} /><span><b className="tabular-nums">{shownKind(k) ? c[k] : '–'}</b> {plainOf(k, shownKind(k) ? c[k] : 2, q.arc.query)}</span></>;
          return on
            // a count opens its mix: it looks pressable now, a › after it (designer v8 34: 「숫자를 누르면 그 믹스로 감. 근데 그냥 글자처럼
            // 생겨서 … 오른쪽에 › 를 붙이거나」)
            ? <button key={k} type="button" onClick={() => push(`mix/${q.arc.id}/${m!.id}`)} className="t-body-small flex min-h-[44px] items-center gap-[6px] text-left">{body}<span aria-hidden="true" className="t-label-semibold text-v7-accent">›</span></button>
            : <span key={k} className={cx('t-body-small flex min-h-[44px] items-center gap-[6px]', !shownKind(k) && 'opacity-40')}>{body}</span>;
        })}
      </div>
      {/* kept in place while the reveal runs (hidden, out of the tab order), then faded in: no jump */}
      <div className={cx('flex flex-col gap-[8px] transition-[opacity,visibility] duration-300', !done && 'invisible opacity-0')}>
        <Fine>Grouped by what each abstract reports, not a judgment of the work. Read the talks before you quote them.</Fine>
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
      <span className="flex items-center gap-[6px]"><Glyph kind="depends" size={16} /><Eyebrow>{KIND.depends.name}</Eyebrow></span>
      <span className="t-body">No talk in the programme looks at it in another setting.</span>
      <div className="flex flex-wrap gap-x-[14px]">
        {explore && <TextLink onClick={() => { update(s => setQuery(s, explore)); push(makePath()); }}>Explore “{explore}” as a topic</TextLink>}
        <TextLink onClick={() => askEdit(arc.query)}>Ask a narrower question</TextLink>
      </div>
    </Card>
  );
}

// 13b topic: the topic's questions from the engine, each with its own Arc's counts (S and T nodes, real)
type TopicQ = { text: string; arc: Arc; wild: string[] };
const topicCache = new Map<string, Promise<{ count: number; list: TopicQ[] }>>();
function topicQuestions(topic: string) {
  if (!topicCache.has(topic)) topicCache.set(topic, (async () => {
    const m = await topicHelp();
    const { count, questions } = await m.topicQuestions(topic);
    const list: TopicQ[] = [];
    for (const q of questions.slice(0, 6)) {
      if (list.length === 3) break;
      const arc = await m.questionArc(q.text);
      // the same 3 wildcards a saved question asks its engine for (useQuestion), so this bar is the bar it will have
      // (사용자 12/04 「WILD CARD가 리스팅에는 아예 카운팅이 안되는거 같아」)
      const wild = arc.nodes.length ? await engineFor(arc.engine).wildcard(q.text, arc.nodes.map(n => n.key), 3, arc.filters).then(l => l.map(n => n.key), () => []) : [];
      if (arc.nodes.length) list.push({ text: q.text, arc, wild });
    }
    return { count, list };
  })().catch(e => { topicCache.delete(topic); throw e; }));
  return topicCache.get(topic)!;
}

function TopicBlock({ q, onShare }: { q: Question; onShare: () => void }) {
  const [res, setRes] = useState<{ count: number; list: TopicQ[] } | null | 'error'>(null);
  const [own, setOwn] = useState('');
  useEffect(() => { let live = true; topicQuestions(q.arc.query).then(r => live && setRes(r), () => live && setRes('error')); return () => { live = false; }; }, [q.arc.query]);
  // a tap asks first (사용자 12/03 「팝업하나 뜨게 해줘 진짜 추가하냐고 … RQ로 지정해서 봐볼까요?」); a question you already have is
  // not added again and says so (「같은 키워드면 … denied 된게 보이면」); `busy` stops a second tap while saving
  const arcs = useArcs(), p = useProgramme(), busy = useRef(false);
  const [asking, setAsking] = useState<TopicQ | null>(null);
  const [dup, setDup] = useState<Arc | null>(null);
  const tap = (t: TopicQ) => { const same = sameArc(arcs, t.text); if (same) setDup(same); else setAsking(t); };
  const open = async (t: TopicQ) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const arc: Arc = { ...t.arc, id: newArcId(), createdAt: Date.now(), source: 'mine', query: t.text };
      await saveArc(arc);
      setWild(arc.id, t.wild); // the wildcards the row showed, not a fresh draw
      try { sessionStorage.setItem('v7.reveal', arc.id); } catch { /* no storage */ }
      setAsking(null);
      setCurrent(arc.id);
      toast('Added as your question. Here’s how CHI talks relate to it');
    } finally { busy.current = false; }
  };
  const askOwn = () => { const t = own.trim(); if (!t) return; update(s => setQuery(s, t)); push(makePath()); };
  const n = q.keys.length, count = res && res !== 'error' ? res.count : null;
  return (
    <section aria-label="Your topic" className="rise flex flex-col gap-[8px] rounded-[18px] border border-v7-line bg-v7-card px-[14px] pt-[14px] pb-[12px]">
      <div className="flex flex-col gap-[3px]">
        <div className="flex items-start justify-between gap-[8px]"><div className="flex min-w-0 flex-col gap-[3px]"><Eyebrow>Topic</Eyebrow><span className="text-[19px] leading-[1.25] font-semibold">{q.arc.query}</span></div><QuestionMenu arc={q.arc} /></div>
        <UnderTitle arc={q.arc} />
        <Fine>{plural(n, 'talk')} in your themes{count ? ` · about ${count} at CHI` : ''}</Fine>
        {count === 0 && <p className="t-body-small">No talk at CHI uses “{q.arc.query}”. Try another word or a question.</p>}
        {/* "about 1 at CHI" under themes about something else read as a match (review 12/02, "phenomenology") */}
        {count != null && count > 0 && count <= 2 && <p className="t-body-small">Only {plural(count, 'talk')} at CHI {count === 1 ? 'uses' : 'use'} “{q.arc.query}”.</p>}
      </div>
      <div className="flex flex-col gap-[2px] pt-[4px]">
        <h2 className="text-[15px] leading-[1.35] font-extrabold">What CHI talks study about this</h2>
        <Fine>Made from the talks in the programme. Pick one to see how CHI talks relate to it, or ask your own below.</Fine>
      </div>
      {res === null && <p role="status" className="t-fine text-v7-muted">Finding questions…</p>}
      {res === 'error' && <p role="status" className="t-fine text-v7-muted">Couldn't find questions for this topic. Ask your own below.</p>}
      {res && res !== 'error' && !res.list.length && <p className="t-fine text-v7-muted">No question in the programme reads right for this topic. Ask your own below.</p>}
      {/* rows split by hairlines, not cards inside the card (사용자 결정 「13b 주제 카드 안쪽 카드 → 구분선」) */}
      {res && res !== 'error' && res.list.length > 0 && <div className="divide-y divide-v7-line border-y border-v7-line">{res.list.map(t => {
        const c = countsOf(t.arc, p, t.wild), had = !!sameArc(arcs, t.text);
        return (
          <button key={t.text} type="button" onClick={() => tap(t)} className="flex w-full flex-col gap-[6px] py-[12px] text-left">
            <span className="flex items-start justify-between gap-[10px]"><span className="t-label-small">{t.text}</span>
              {/* it adds the question, not a page: ＋, not › (designer v8 35) */}
              <span aria-hidden="true" className={cx('grid size-[28px] shrink-0 place-items-center rounded-full text-[17px] leading-none font-semibold', had ? 'bg-v7-ink text-white' : 'border border-v7-line bg-v7-card text-v7-accent')}>{had ? '✓' : '+'}</span></span>
            <DistBar value={k => c[k]} />
            <span className="t-fine text-v7-muted">{[countsLine(c, t.text), had ? 'Already one of your questions' : null].filter(Boolean).join(' · ')}</span>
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
      <Sheet open={!!asking} onClose={() => setAsking(null)} label="Use this as your research question?">
        {asking && (() => { const c = countsOf(asking.arc, p, asking.wild); return <>
          <Eyebrow>From “{q.arc.query}”</Eyebrow>
          <h2 className="text-[17px] leading-[1.25] font-extrabold">Use this as your research question?</h2>
          <p className="t-body m-0 font-semibold">“{asking.text}”</p>
          <DistBar value={k => c[k]} />
          <span className="t-body-small text-v7-muted">{countsLine(c, asking.text)}</span>
          <Fine>ARC adds it to your questions, with its own mixes on Home. Your topic stays.</Fine>
          <PrimaryButton onClick={() => void open(asking)}>Add as my question</PrimaryButton>
          <SecondaryButton onClick={() => setAsking(null)}>Not now</SecondaryButton>
        </>; })()}
      </Sheet>
      <AlreadyHave arc={dup} onClose={() => setDup(null)} />
    </section>
  );
}

// 35: the person presents (started from "I have a paper at CHI")
/** Your talk, on the question you started from that paper (07p → 07r): when, where, and attendees' questions. */
function YourTalk({ k }: { k: string }) {
  const p = useProgramme(), token = useQaToken();
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    if (!token) return;
    let live = true;
    listQuestions(token, k).then(l => live && setN(l.filter(x => !x.hidden).length), () => {}); // offline or no server: no number
    return () => { live = false; };
  }, [k, token]);
  const t = p?.talk(k);
  if (!t) return null;
  return (
    <button type="button" onClick={() => push(`talk/${encodeURIComponent(k)}`)}
      className="flex min-h-[44px] flex-col gap-[2px] rounded-[12px] border-2 border-v7-ink bg-v7-card px-[12px] py-[9px] text-left">
      <span className="t-label-semibold">{['Your talk', t.when, t.room].filter(Boolean).join(' · ')}</span>
      <span className="t-label-small text-v7-accent">{n != null ? `${plural(n, 'question')} from attendees ›` : 'Questions from attendees ›'}</span>
    </button>
  );
}

/** Under the question's title: a friend's question says so; a question started from your paper shows that talk. */
function UnderTitle({ arc }: { arc: Arc }) {
  const v = useV7();
  const paper = v.paperOf[arc.id];
  return (
    <>
      {arc.source === 'received' && (
        <p className="t-body-small text-v7-muted">From a friend · <button type="button" onClick={() => askEdit(arc.query)} className="relative font-semibold text-v7-accent underline before:absolute before:-inset-y-[12px] before:inset-x-0 before:content-['']">change it to make it yours</button></p>
      )}
      {paper && <YourTalk k={paper} />}
    </>
  );
}

/** Home's top, on your talk's day only (사용자 결정: 「Home 배너도 "Your talk today at {시간} · {방}"」). */
function PresentToday({ p, now, over }: { p: Programme; now: number; over: boolean }) {
  const v = useV7();
  if (over) return null;
  const today = localDay(now, p.tz);
  const t = mineOf(v).map(k => p.talk(k)).filter((x): x is Talk => !!x && x.day === today && (x.end ?? 0) > now).sort((a, b) => a.start! - b.start!)[0];
  if (!t) return null;
  return (
    <button type="button" onClick={() => push(`talk/${encodeURIComponent(t.key)}`)}
      className="rise flex min-h-[44px] items-center gap-[8px] rounded-[12px] border-2 border-v7-ink bg-v7-card px-[12px] py-[8px] text-left t-label-semibold">
      <span aria-hidden="true">🎤</span>Your talk today at {t.clock}{t.room ? ` · ${t.room}` : ''}<span aria-hidden="true" className="ml-auto text-v7-muted">›</span>
    </button>
  );
}

/** Your questions as chips, most recently opened first, + New in front; a friend's question in the same row, marked. */
function QuestionRail({ current }: { current: string }) {
  const v = useV7(), arcs = useArcs();
  const [all, setAll] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [link, setLink] = useState(false);
  const rank = (id: string) => { const i = v.recent.indexOf(id); return i < 0 ? 1e6 : i; };
  const list = (arcs ?? []).filter(a => a.source === 'mine' || (a.source === 'received' && v.friends.includes(a.id)))
    .map((a, i) => ({ a, i })).sort((x, y) => rank(x.a.id) - rank(y.a.id) || x.i - y.i).map(x => x.a);
  const chip = (a: Arc, wide = false) => {
    const on = a.id === current, friend = a.source === 'received';
    return (
      <button key={a.id} type="button" aria-pressed={on} onClick={e => { const rail = e.currentTarget.closest('.v7-rail'); setAll(false); setCurrent(a.id); rail?.scrollTo({ left: 0 }); }}
        className={cx('relative inline-flex h-[32px] shrink-0 items-center gap-[6px] rounded-full border px-[12px] before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-[""]',
          wide ? 'max-w-full' : 'max-w-[220px]', on ? 'border-v7-ink bg-v7-card text-v7-ink t-label-semibold' : 'border-v7-line bg-transparent text-v7-muted t-body-small')}>
        <span className="block truncate">{a.query}</span>
        {friend && <span className="shrink-0 rounded-full bg-v7-line px-[6px] text-[12px] leading-[18px] font-semibold text-v7-ink">friend</span>}
      </button>
    );
  };
  return (
    <>
      <div role="group" aria-label="Your questions" className="v7-rail rise -mx-[18px] -mt-[4px] flex gap-[6px] px-[18px] py-[6px]">
        {/* "+ New" (사용자 12/03 「+ new question 말고 + new 정도로」): a sheet with a new question or a link someone sent */}
        <button type="button" onClick={() => { setLink(false); setNewOpen(true); }} aria-label="New question or link"
          className="relative inline-flex h-[32px] shrink-0 items-center gap-[4px] rounded-full bg-v7-accent px-[12px] t-label-semibold text-white before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-['']">
          <span aria-hidden="true" className="text-[17px] leading-none">+</span><span aria-hidden="true">New</span>
        </button>
        {list.map(a => chip(a))}
        {list.length >= 5 && (
          <button type="button" onClick={() => setAll(true)}
            className="relative inline-flex h-[32px] shrink-0 items-center rounded-full border border-v7-line px-[12px] t-label-semibold text-v7-accent before:absolute before:-inset-y-[6px] before:inset-x-0 before:content-['']">All ({list.length})</button>
        )}
      </div>
      <Sheet open={all} onClose={() => setAll(false)} label="All your questions">
        <h2 className="text-[17px] leading-[1.25] font-extrabold">All your questions</h2>
        <div className="flex flex-col items-start gap-[8px]">{list.map(a => chip(a, true))}</div>
      </Sheet>
      <Sheet open={newOpen} onClose={() => setNewOpen(false)} label="New">
        <div className="flex flex-col">
          <button type="button" onClick={() => { setNewOpen(false); askNew(); }} className="flex min-h-[52px] items-center border-b border-v7-line text-left t-label-semibold">Ask a new question</button>
          <button type="button" aria-expanded={link} onClick={() => setLink(true)} className="flex min-h-[52px] items-center text-left t-label-semibold">Open a link someone sent</button>
        </div>
        {link && <PasteLink />}
      </Sheet>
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
  // the button says what it does (designer v8 39: 「누르면 일어나는 일을 그대로 쓰기 (예: Remove all from my day)」)
  const removeAll = () => { const keys = q.keys.filter(k => v.day.includes(k)); removeFromDay(keys); toast(`Removed ${plural(keys.length, 'talk')} from your day`, () => addToDay(keys)); };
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
        {q.keys.length > 0 && (q.keys.every(k => v.day.includes(k)) ? <GhostButton onClick={removeAll}>Remove all from my day</GhostButton> : <PrimaryButton size="small" onClick={addAll}>Add all to my day</PrimaryButton>)}
        <GhostButton onClick={() => askEdit(q.arc.query)}>Change question</GhostButton>
      </div>
      <Shelf title="Mixes" />
      <Tiles q={q} p={p} />
      <Shelf title="All talks" />
      <div>{q.keys.length ? q.keys.map(k => <TalkItem key={k} k={k} kind={kindIn(q.arc, q.wild, k)} />) : <Empty>No talks for this question yet.</Empty>}</div>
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
  if (q === undefined || !p) return <Page label="Mix"><Back /><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
  const m = q?.mixes.find(x => x.id === mix);
  if (!q || !m) return <Page label="Mix"><Back /><Empty>This mix is no longer on this phone.</Empty></Page>;
  const arc = q.arc;
  const over = isOver(now, { days: DAYS, timeZone: p.tz });
  const notOver = (k: string) => { const t = p.talk(k); return !!t && (over || t.end == null || t.end > now); };
  const allIn = m.keys.length > 0 && m.keys.every(k => v.day.includes(k));
  const removeMix = () => { const keys = m.keys.filter(k => v.day.includes(k)); removeFromDay(keys); toast(`Removed ${plural(keys.length, 'talk')} from your day`, () => addToDay(keys)); };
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
      undo = () => { void saveArc(arc).then(() => setLeaving(null)); update(s => unhideTalk(s, arc.id, key)); };
    }
    setLeaving(null);
    // Undo: the swapped-in talk slides out first, as the first one did, then the first one slides back in its place
    const back = undo;
    toast(next ? 'Swapped for the next best talk' : 'No similar talk to swap in, so it was just removed',  next ? () => { setLeaving(next.key); setTimeout(() => { back(); if (wild) setLeaving(null); }, reduced() ? 0 : 220); } : undo);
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
        {m.keys.length > 0 && (allIn ? <GhostButton onClick={removeMix}>Remove all from my day</GhostButton> : <PrimaryButton size="small" onClick={addMix} aria-pressed={false}>Add to my day</PrimaryButton>)}
        {canAdd && <GhostButton onClick={() => setAdding(true)}>+ Add talks</GhostButton>}
      </div>
      <div>
        {m.keys.length ? m.keys.map(k => (
          <div key={k} style={reduced() ? undefined : { transition: 'opacity .22s ease-in, transform .22s ease-in', ...(leaving === k ? { opacity: 0, transform: 'translateX(-16px)' } : {}) }}>
            {/* inside a mix its own angle goes without saying; only a talk put here with Add anyway shows the angle ARC read (사용자 결정 12/02) */}
            <TalkItem k={k} kind={v.anyway[`${arc.id}|${k}`] as Kind | undefined} from={arc.id}
              more={m.kind === 'pick' ? [{ label: 'Remove from My picks', danger: true, run: () => { removePick(arc.id, k); toast('Removed from My picks', () => addPick(arc.id, k)); } }]
                : canSwap && !leaving ? [{ label: 'Not relevant', sub: `It leaves ${m.title}; ARC puts its next best in its place. Undo in the note.`, run: () => void swap(k) }] : []} />
          </div>
        )) : <Empty>No talks in this mix now.</Empty>}
        {/* talks you put here that ARC reads as off the question: in the mix, marked as yours, not in its counts */}
        {(v.added[arc.id]?.[m.id] ?? []).filter(k => !m.keys.includes(k)).map(k => (
          <TalkItem key={`you-${k}`} k={k} from={arc.id} why="You added this. ARC reads it as off your question, so it isn't in the counts."
            more={[{ label: 'Remove from this mix', danger: true, run: () => { removeFromMix(arc.id, m.id, k); toast('Removed from this mix', () => addToMix(arc.id, m.id, k)); } }]} />
        ))}
      </div>
      {canSwap && m.keys.length > 0 && <Fine className="rise">Not useful? Swipe it left: ARC swaps in the next best talk.</Fine>}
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
