// Talk, live, presenter, search and My CHI (Figma v7 16, 25–28, 30–34, 36). Real data only: the programme, the open
// question's Arc, the Q&A server (/api/qa, decision 007), Soniox interpreting (/api/soniox-key). Nothing here invents a
// line: where Figma shows words only an LLM could write (question themes, a "why" summary) the slot is left out.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Page, Card, Shelf, Empty, Eyebrow, Lead, Fine, Sheet, toast, useQuestion, useUndoArrive, useMyDay, isLive, TalkItem, Credit, BottomAction, openSaved } from '../shell';
import { Back, GhostButton, PrimaryButton, LiveBadge, Tag, Field, Glyph, Segments, type Kind } from '../ui';
import { useProgramme, abstractOf, longDay, shortDay, DAYS, plain, type Programme, type Talk } from '../programme';
import { kindIn, WHAT } from '../mixes';
import { makePath, useV7, setV7, toggleSaved, addToDay, removeFromDay, addPick, removePick, setCurrent, mineOf, otherPapersOf, toggleHidden } from '../state';
import { ChooseOne, DayGrid, slotOf, useQuestionOf } from './byday';
import { AfterChi } from './after';
import { dayClashes } from '../overlap.js';
import { isOver } from '../../arc/period.js';
import { localDay } from '../../planner/plan.js';
import { push, back, tab } from '../nav';
import { useNow } from '../../clock.js';
import { useDevice, update, LANGUAGES } from '../../state/useDevice';
import { useOnline } from '../../data/offline';
import { loadAbstracts, loadDebut, loadPeople, loadInstitutions } from '../../data/load';
import { DayStrip } from './share';
import { heardOf, toggleHeard, votedOf, addVoted, setQuery, arcOf, whenDays } from '../../arc/draft.js';
import { useQaToken, listQuestions, ask, vote, flag, remove, type Question } from '../../arc/qa';
import { closeQuestion, closeText } from '../../arc/talk.js';
import { questionOf } from '../../arc/topic.js';
import { TRIBES, TRIBE, tribeOfText } from '../../arc/tribes.js';
import { TRIBE_ICON } from '../../arc/tribeIcons';
import { createConversation } from '../../captions/captions.js';
import { useArcs } from '../../arc/store';
import { engineFor, type TribeId, type Arc } from '../../engine';
import { streamWhy, streamPerson } from '../../arc/why-client.js';
import { setWhy, type WhyOut } from '../state';
import curatedOrgs from '../../../../data/curated/institutions.json';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const MAX_Q = 280;
const enc = encodeURIComponent;
const talkPath = (k: string) => `talk/${enc(k)}`;
const rawOf = (p: Programme, k: string) => p.schedule.index.papers.get(k) as { authors?: string[] } | undefined;

// ── Q&A (functions/qa.mjs): list sorted by “me too”, one vote per phone (the server has no un-vote), report, delete own ──
// The last list per talk stays in memory, so 31 → back to 16 (and any revisit) draws the list at once and refreshes it
// quietly; it used to go "Loading questions…" → list and push the page down (사용자 「질문 등록할때도 한번 튕기는」 12/02).
const qaCache = new Map<string, Question[]>();
// Delete is undoable (as Gmail or Photos): the row goes at once, the server delete waits until the Undo has gone.
// shortcut: a tab closed inside those 4.5 s sends the delete on pagehide, best effort; a killed browser keeps the question
const pendingDel = new Map<string, () => void>();
addEventListener('pagehide', () => pendingDel.forEach(f => f()));
function useQA(key: string) {
  const token = useQaToken(), voted = votedOf(useDevice()) as Set<string>, online = useOnline();
  const [list, setListState] = useState<Question[] | null>(() => qaCache.get(key) ?? null);
  const [error, setError] = useState(false);
  const [reporting, setReporting] = useState<Question | null>(null);
  const setList = useCallback((l: Question[]) => { qaCache.set(key, l); setListState(l); }, [key]);
  const reload = useCallback(() => {
    if (!token || !key) return;
    listQuestions(token, key).then(q => { if (!Array.isArray(q)) throw new Error('bad list'); setList(q.filter(x => !pendingDel.has(x.id))); setError(false); }, () => setError(true));
  }, [token, key, setList]);
  useEffect(() => { if (online) reload(); }, [reload, online]);
  const sorted = useMemo(() => list && [...list].sort((a, b) => b.votes - a.votes || a.createdAt - b.createdAt), [list]);
  const isVoted = (q: Question) => q.voted || voted.has(q.id);
  const fail = (e: unknown) => { toast((e as Error).message || "Couldn't reach the questions."); return false; };
  const now = () => qaCache.get(key) ?? [];
  return {
    list: sorted, error, online, reload, isVoted, ready: !!token, reporting, setReporting,
    meToo: async (q: Question) => {
      if (isVoted(q)) return true;
      setList(now().map(x => (x.id === q.id ? { ...x, votes: x.votes + 1, voted: true } : x))); // counts up under the finger
      try { await vote(token, q.id); update(s => addVoted(s, q.id)); reload(); return true; } catch (e) { reload(); return fail(e); }
    },
    // the new question is in the list before the page goes back to the talk
    post: async (text: string) => { try { const q = await ask(token, key, text); setV7(v => ({ asked: [...v.asked, q.id], askedOn: { ...v.askedOn, [q.id]: { talk: key, text, at: Date.now() } } })); if (q?.id) setList([...now().filter(x => x.id !== q.id), { ...q, mine: true }]); reload(); return true; } catch (e) { return fail(e); } },
    report: (q: Question) => { setReporting(null); flag(token, q.id).then(() => { toast('Reported. Three reports hide a question.'); reload(); }, fail); },
    del: (q: Question) => {
      const before = now();
      setList(before.filter(x => x.id !== q.id));
      let done = false;
      const send = () => { if (done) return; done = true; pendingDel.delete(q.id); remove(token, q.id).then(() => reload(), e => { setList(before); fail(e); }); };
      const t = setTimeout(send, 4500);
      pendingDel.set(q.id, send);
      toast('Question deleted', () => { done = true; clearTimeout(t); pendingDel.delete(q.id); setList([...now(), q]); });
    },
  };
}
type QA = ReturnType<typeof useQA>;

function QuestionRow({ q, qa }: { q: Question; qa: QA }) {
  const [pop, setPop] = useState(0);
  const on = qa.isVoted(q);
  const arrive = useUndoArrive<HTMLLIElement>();
  return (
    <li ref={arrive} className="flex items-start gap-[8px] border-b border-v7-line py-[8px] last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="t-body break-words">{q.text}</p>
        {q.hidden && <p className="t-fine text-v7-muted">Hidden after reports. Only you can see it.</p>}
        {q.mine
          ? <button type="button" disabled={!qa.online} onClick={() => qa.del(q)} className="t-fine -ml-[6px] min-h-[44px] px-[6px] text-v7-muted underline">Delete</button>
          : <button type="button" disabled={!qa.online} onClick={() => qa.setReporting(q)} className="t-fine -ml-[6px] min-h-[44px] px-[6px] text-v7-muted underline">Report</button>}
      </div>
      {/* "Me too" in words: an arrow and a number did not read as a vote (designer v8 71); not on your own question (V12 P2-24) */}
      {q.mine ? <span className="t-label-small inline-flex min-h-[44px] shrink-0 items-center px-[4px] text-v7-muted">Me too · {q.votes}</span> : <button type="button" aria-pressed={on} disabled={!qa.online} aria-label={`Me too, ${q.votes} ${q.votes === 1 ? 'person' : 'people'}`}
        onClick={() => { if (!on) { setPop(n => n + 1); qa.meToo(q); } }}
        className={`t-label-small inline-flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center gap-[4px] rounded-full border px-[10px] ${on ? 'border-v7-accent bg-v7-accent text-v7-on-accent' : 'border-v7-line bg-v7-card text-v7-ink'}`}>
        <span key={pop} aria-hidden="true" className={pop ? 'v7-pop' : ''}>{on ? '✓ ' : ''}Me too</span><span aria-hidden="true">· {q.votes}</span>
      </button>}
    </li>
  );
}

/** The list with its loading, empty, offline and error states. */
function QuestionList({ qa, limit }: { qa: QA; limit?: number }) {
  const [all, setAll] = useState(false);
  if (!qa.online) return <p className="t-body text-v7-muted">Questions need a connection.</p>;
  if (qa.error) return <p role="alert" className="t-body text-v7-muted">Questions are not available right now. <button type="button" className="min-h-[44px] font-semibold text-v7-accent underline" onClick={qa.reload}>Try again</button></p>;
  if (!qa.list) return <p className="t-body text-v7-muted">Loading questions…</p>;
  if (!qa.list.length) return <p className="t-body text-v7-muted">No questions yet.</p>;
  // the list is by Me too, then oldest first, so a question you just posted (0, newest) was last and fell behind "All N";
  // the preview keeps the top ones and yours, in the same order (V12 P2-24)
  const shown = limit && !all ? qa.list.filter((q, i) => i < limit || q.mine) : qa.list;
  return (
    <>
      <ul className="flex flex-col">{shown.map(q => <QuestionRow key={q.id} q={q} qa={qa} />)}</ul>
      {/* one tap is easy to make by mistake and a report can't be taken back: ask first, in the app's own sheet (was confirm()) */}
      <Sheet open={!!qa.reporting} onClose={() => qa.setReporting(null)} label="Report this question">
        <h2 className="text-[17px] font-extrabold">Report this question?</h2>
        <p className="t-body text-v7-muted">Three reports hide it. You can't undo a report.</p>
        <div className="flex gap-[8px] pt-[4px]">
          <PrimaryButton size="small" onClick={() => qa.reporting && qa.report(qa.reporting)}>Report</PrimaryButton>
          <GhostButton onClick={() => qa.setReporting(null)}>Cancel</GhostButton>
        </div>
      </Sheet>
      {limit && qa.list.length > shown.length && <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} className="t-label-semibold min-h-[44px] self-start text-v7-accent">{all ? 'Fewer questions' : `All ${qa.list.length} questions ›`}</button>}
    </>
  );
}

const CardTitle = ({ children }: { children: React.ReactNode }) => <h2 className="t-eyebrow text-v7-muted">{children}</h2>;

// ── "Why it's here" written by Claude (stage C1, decision 009; 사용자 12/02 「상세하게 서술 … 스트리밍 … generated by AI 표기」) ──
// Opening a talk of an ondevice Arc streams Claude's explanation into the card; the finished answer is checked against our
// abstract and kept on the phone, so the next visit shows it at once and costs nothing. Off, offline, a limit or a failed
// check: the card stays the engine's (its own sentence), as before.
type WhyState = { text: string; out: WhyOut | null; state: 'off' | 'streaming' | 'done' | 'failed'; fresh?: boolean };
function useWhy(arc: Arc | null | undefined, key: string, inArc: boolean, abs: string | null | undefined, wild = false): WhyState {
  const v = useV7(), token = useQaToken(), online = useOnline();
  const saved = arc ? v.why[arc.id]?.[key] : undefined;
  const [st, setSt] = useState<Omit<WhyState, 'out' | 'fresh'>>({ text: '', state: 'off' });
  const [fresh, setFresh] = useState(false); // written on this visit (animate) rather than read back from the phone
  const can = !!arc && inArc && arc.engine.startsWith('ondevice') && !!abs && online && !saved;
  useEffect(() => {
    if (!can || !arc || !abs) return;
    const ctl = new AbortController();
    let live = true;
    setSt({ text: '', state: 'streaming' }); setFresh(true);
    engineFor(arc.engine).whyInput!(key)
      .then(cand => streamWhy({ question: arc.query, cand, abstract: abs, token, wild, signal: ctl.signal, onDelta: (d: string) => { if (live) setSt(s => ({ ...s, text: s.text + d })); } }))
      .then(out => { if (!live) return; if (out) { setWhy(arc.id, key, out); setSt({ text: out.explanation, state: 'done' }); } else setSt({ text: '', state: 'failed' }); },
        () => { if (live) setSt({ text: '', state: 'failed' }); });
    return () => { live = false; ctl.abort(); };
  }, [can, arc?.id, key, abs, token]); // eslint-disable-line react-hooks/exhaustive-deps
  return saved ? { text: saved.explanation, out: saved, state: 'done', fresh } : { ...st, out: null, fresh };
}
const AiBadge = ({ live }: { live?: boolean }) => <span className="t-micro inline-flex items-center gap-[4px] rounded-full border border-v7-line px-[8px] py-[2px] text-v7-muted"><span aria-hidden="true" className={live ? 'why-glow text-v7-accent' : ''}>✦</span>Generated by AI</span>;
// The server sends the explanation in uneven bursts; showing them as they land reads as stutter. Text is let out at a steady
// pace instead (faster when a lot is waiting, so it never falls far behind), and each new word fades in (.why-word).
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function useSteadyText(target: string, run: boolean): string {
  const [n, setN] = useState(run && !calm ? 0 : target.length);
  const at = useRef(n);
  useEffect(() => {
    if (!run || calm) { at.current = target.length; setN(target.length); return; }
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const behind = target.length - at.current, dt = Math.min(64, now - last); last = now;
      if (behind > 0) { at.current = Math.min(target.length, at.current + Math.max(dt * 0.05, behind * dt / 350)); setN(Math.floor(at.current)); }
      if (at.current < target.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run]);
  return target.slice(0, n);
}
function SteadyText({ text, run }: { text: string; run: boolean }) {
  const shown = useSteadyText(text, run);
  if (!run || calm) return <>{text}</>;
  return <>{shown.split(/(\s+)/).map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="why-word">{w}</span>))}</>;
}
function Marked({ sentence, highlight }: { sentence: string; highlight: string }) {
  const i = sentence.indexOf(highlight);
  if (i < 0) return <>“{sentence}”</>;
  return <>“{sentence.slice(0, i)}<mark className="rounded-[3px] px-[1px] text-inherit underline decoration-v7-accent decoration-2 underline-offset-[3px]" style={{ background: 'color-mix(in srgb, var(--v7-accent) 12%, transparent)' }}>{highlight}</mark>{sentence.slice(i + highlight.length)}”</>;
}
const Loading = ({ label }: { label: string }) => <Page label={label}><Back /><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
// says what was not found, and where to go next (V12 P2-4: a missing person read "this talk", with only Back)
const WHAT_MISSING: Record<string, string> = { Talk: 'this talk', 'Ask the authors': 'this talk', Institution: 'this institution', Session: 'this session', Person: 'this person' };
const Missing = ({ label }: { label: string }) => (
  <Page label={label}>
    <Back />
    <p className="t-body">We couldn&rsquo;t find {WHAT_MISSING[label] ?? 'this page'} in the CHI programme. The link may be from another year.</p>
    <div className="flex flex-wrap gap-[8px]"><GhostButton onClick={() => tab('search')}>Search CHI</GhostButton><GhostButton onClick={() => tab('home')}>Go to Home</GhostButton></div>
  </Page>
);

// Every author, in the paper's order, each opening their page (사용자 12/03 「논문 페이지에 모든 저자들 다 보이게 해줘」).
// Names show at once from the programme; affiliations fill in when the people file has loaded.
type Person = { name: string; affiliations: { institution: string }[] };
let peopleFile: Promise<Record<string, Person>> | null = null;
function Authors({ k, isNew }: { k: string; isNew: boolean }) {
  const p = useProgramme();
  const [people, setPeople] = useState<Record<string, Person> | null>(null);
  useEffect(() => { let live = true; (peopleFile ??= loadPeople() as Promise<Record<string, Person>>).then(x => live && setPeople(x), () => {}); return () => { live = false; }; }, []);
  const keys = (p && rawOf(p, k)?.authors) ?? [];
  // the first author shows, the rest fold (feedback 12/04: 「텍스트 heavy … 저자 이름 같은부분은 특정 페이지에서만」)
  const [all, setAll] = useState(false);
  if (!keys.length) return null;
  const shown = all ? keys : keys.slice(0, 1);
  return (
    <div className="flex flex-col">
      <span className="t-eyebrow text-v7-muted">{keys.length === 1 ? 'Author' : `${keys.length} authors`}</span>
      {shown.map((a, i) => {
        const x = people?.[a], aff = x ? [...new Set(x.affiliations.map(f => f.institution))].join(' · ') : '';
        return (
          <button key={a} type="button" onClick={() => push(`person/${encodeURIComponent(a)}`)}
            className="flex min-h-[44px] items-center justify-between gap-[10px] border-b border-v7-line py-[6px] text-left last:border-b-0">
            <span className="flex min-w-0 flex-col">
              <span className="t-label-semibold">{x?.name ?? a}{i === 0 && isNew && <><span aria-hidden="true"> ✦</span><span className="sr-only"> (new to CHI)</span></>}</span>
              {(aff || i === 0) && <span className="t-fine text-v7-muted">{[i === 0 ? 'First author' : null, aff].filter(Boolean).join(' · ')}</span>}
            </span>
            <span aria-hidden="true" className="text-v7-muted">›</span>
          </button>
        );
      })}
      {keys.length > 1 && <button type="button" aria-expanded={all} onClick={() => setAll(x => !x)} className="t-label-semibold min-h-[44px] self-start text-v7-accent">{all ? 'Show fewer authors' : `Show ${keys.length - 1} more ${keys.length === 2 ? 'author' : 'authors'}`}</button>}
    </div>
  );
}

/** First author new to CHI (debut.json: no paper under this name in CHI 2023–2025); loaded on the side, never blocks. */
function useDebutFirst(p: Programme | null, k: string) {
  const [isNew, setNew] = useState(false);
  useEffect(() => {
    const first = p && rawOf(p, k)?.authors?.[0];
    if (!first) return;
    let live = true;
    loadDebut().then(d => live && setNew(d.includes(first)), () => {});
    return () => { live = false; };
  }, [p, k]);
  return isNew;
}

// ── 33 consent sheet (asked once: v7 state `consent`) ──
function ConsentSheet({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="Live translation">
      <h2 className="text-[17px] font-extrabold">Live translation</h2>
      <p className="t-body text-v7-muted">Your voice goes to a translation service while you talk. ARC doesn't save it. Put the phone between you and tap to talk.</p>
      <div className="flex gap-[8px] pt-[4px]">
        <PrimaryButton size="small" onClick={() => { setV7(() => ({ consent: true })); onStart(); }}>Start</PrimaryButton>
        <GhostButton onClick={onClose}>Not now</GhostButton>
      </div>
    </Sheet>
  );
}

// ── 16 / 30 Talk ──
export function TalkView({ k }: { k: string }) {
  const p = useProgramme(), q = useQuestion(), v = useV7(), now = useNow(), dev = useDevice(), day = useMyDay(p);
  const qa = useQA(k);
  const isNew = useDebutFirst(p, k);
  const [abs, setAbs] = useState<string | null | undefined>(undefined);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!p) return;
    let live = true;
    abstractOf(p, k).then(a => live && setAbs(a), () => live && setAbs(null));
    return () => { live = false; };
  }, [p, k]);
  // a wildcard gets a note too, one short sentence on what you could borrow (사용자 12/04 「와일드 카드도 … 짧게 생성」)
  const isWild = !!q?.wild.includes(k) && !q?.arc.nodes.some(n => n.key === k);
  const why = useWhy(q?.arc, k, !!q?.arc.nodes.some(n => n.key === k) || isWild, abs, isWild);
  const [posted, setPosted] = useState(false);
  if (!p) return <Loading label="Talk" />;
  const t = p.talk(k);
  if (!t) return <Missing label="Talk" />;

  const kind = q ? kindIn(q.arc, q.wild, k) : undefined;
  const node = q?.arc.nodes.find(n => n.key === k);
  const live = isLive(t, now);
  const walk = day.walkTo(t);
  const inDay = v.day.includes(k), saved = v.saved.includes(k), own = mineOf(v).includes(k);
  const heard = (heardOf(dev) as Set<string>).has(k);
  const started = t.start != null && t.start <= now;
  const tribe = q?.arc.tribe;
  const similar = kind && q ? (q.mixes.find(m => m.kind === kind)?.keys ?? []).filter(x => x !== k && p.talk(x)?.day != null && p.talk(x)?.day === t.day).slice(0, 2) : [];
  const translate = () => (v.consent ? push(`${talkPath(k)}/translate`) : setAsking(true));

  return (
    <Page label="Talk" className="pb-0">
      <Back />
      <div className="rise flex flex-col gap-[8px]">
        {(live || kind) && <div className="flex flex-wrap items-center gap-[8px]">
          {live && <span className="inline-flex items-center gap-[6px]"><LiveBadge /><span className="t-label-meta text-v7-live">{t.room}</span></span>}
          {kind && <Tag kind={kind} />}
        </div>}
        {own && <Eyebrow>Your talk</Eyebrow>}
        <h1 className="t-title-paper [text-wrap:pretty]">{t.title}</h1>
        <p className="t-fine text-v7-muted">
          {[t.when, t.room, walk != null ? `${walk} min walk` : null].filter(Boolean).join(' · ')}
        </p>
        <Authors k={k} isNew={isNew} />
        {isNew && <p className="t-fine text-v7-muted"><span aria-hidden="true">✦ </span>New to CHI · no paper under this name in CHI 2023–2025</p>}
      </div>

      {/* your own talk: what the audience asks comes first, all of it; the attendee's buttons (Ask, Add to my day, Save) are not
          for the presenter (designer v8 78) */}
      {own && <Card>
        <CardTitle>Questions from the audience{qa.list ? ` · ${qa.list.length}` : ''}</CardTitle>
        <QuestionList qa={qa} />
        <p className="t-fine text-v7-muted">People ask before and during your talk. Those with the most “Me too” come first.</p>
      </Card>}

      {/* one reason, not three (사용자 12/02 「이유가 하나만 뜨게 … 겹치는거 다 빼고」): the tag above says the mix, this card says why —
          the talk's own sentence when ARC has one, else what the mix means; the abstract and the paper are links under it */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-[8px]">
          <CardTitle>{kind ? 'Why it\u2019s here' : 'From the abstract'}</CardTitle>
          {/* the badge only over words the AI wrote, never over the abstract's sentence while waiting (V12 P1-1) */}
          {why.text && (why.state === 'streaming' || why.state === 'done') && <AiBadge live={why.state === 'streaming'} />}
        </div>
        {/* Claude's words stream in place of the engine's; the block keeps its room so nothing below jumps */}
        {(why.state === 'streaming' || why.state === 'done') && (
          <p className={why.state === 'streaming' ? 't-body min-h-[14em]' : 't-body'} aria-busy={why.state === 'streaming'}>
            {why.text ? <SteadyText text={why.text} run={!!why.fresh} />
              : <span role="status" aria-label="Writing why this talk fits"><span className="why-skel w-full" /><span className="why-skel w-[92%]" /><span className="why-skel w-[64%]" /></span>}
          </p>
        )}
        {why.out ? <p key="ai-quote" className={cx('t-body text-v7-muted', why.fresh && 'why-rise')}><Marked sentence={why.out.sentence} highlight={why.out.highlight} /></p>
          : node?.evidence ? <p className={why.state === 'streaming' ? 't-body text-v7-muted' : 't-body'}>“{node.evidence.sentence}”</p>
          : kind && why.state !== 'streaming' && <p className="t-body">{WHAT[kind]}</p>}
        {why.out && (
          <div className={cx('flex flex-col gap-[6px] rounded-[12px] bg-v7-app px-[12px] py-[10px]', why.fresh && 'why-rise')} style={why.fresh ? { animationDelay: '.12s' } : undefined}>
            <span className="t-eyebrow text-v7-muted">Ask them</span>
            <p className="t-body">{why.out.ask_them}</p>
            <GhostButton className="self-start" disabled={posted || !qa.online} onClick={async () => { if (await qa.post(why.out!.ask_them)) { setPosted(true); toast('Question posted'); } }}>{posted ? '✓ Posted' : 'Post this question'}</GhostButton>
          </div>
        )}
        {abs === undefined ? <p className="t-body text-v7-muted">Loading…</p>
          : abs ? <details className="group">
              <summary className="t-label-semibold relative flex min-h-[25px] cursor-pointer list-none items-center text-v7-accent before:absolute before:-inset-y-[10px] before:inset-x-0 before:content-['']">
                <span className="group-open:hidden">Read the abstract ›</span><span className="hidden group-open:inline">Hide the abstract</span></summary>
              <p className="t-body text-v7-muted">{plain(abs)}</p>
            </details>
          : !node?.evidence && <p className="t-body text-v7-muted">{abs === null ? 'The abstract needs a connection.' : 'No abstract in the programme.'}</p>}
        {t.doi && <a href={t.doi} target="_blank" rel="noreferrer" className="t-label-semibold relative mt-[6px] inline-flex min-h-[25px] items-center self-start text-v7-accent before:absolute before:-inset-y-[10px] before:inset-x-0 before:content-['']">Read the paper (ACM DL) ›</a>}
      </Card>

      {!own && <Card>
        <CardTitle>Questions for the authors{qa.list ? ` · ${qa.list.length}` : ''}</CardTitle>
        <QuestionList qa={qa} limit={3} />
        <GhostButton className="self-start" disabled={!qa.online} onClick={() => push(`${talkPath(k)}/ask`)}>Ask a question</GhostButton>
      </Card>}

      <Card>
        <CardTitle>After the talk</CardTitle>
        {t.first && tribe && !mineOf(v).includes(k) && <p className="t-body">Want to talk to {t.first}? Show your shape at the front so you find each other.</p>}
        <div className="flex flex-wrap gap-[8px] pt-[2px]">
          {tribe && <GhostButton onClick={() => push(`${talkPath(k)}/find`)}>Find each other</GhostButton>}
          <GhostButton data-v7-wrap onClick={translate}>Talk with live translation</GhostButton>
          {started && <GhostButton aria-pressed={heard} onClick={() => { update(s => toggleHeard(s, k)); toast(heard ? 'Not marked as heard' : 'Marked as heard. It’s in After CHI', () => update(s => toggleHeard(s, k))); }}>{heard ? '✓ Heard' : 'I heard it'}</GhostButton>}
        </div>
      </Card>

      {similar.length > 0 && <><Shelf title="Similar, same day" />{similar.map(x => <TalkItem key={x} k={x} kind={kind} />)}</>}

      <div className="rise">
        <GhostButton data-v7-wrap onClick={() => { update(s => setQuery(s, questionOf(t.title) ?? t.title)); push(makePath()); }}>Make a new question from this talk</GhostButton>
      </div>
      <Credit />
      {/* Add to my day and Save stay at hand at the bottom, over the mini player (사용자 결정 「"Add to my day"·"Save"를 화면 아래 고정 막대로」) */}
      {!own && <BottomAction row>
        {live
          ? <PrimaryButton size="small" onClick={() => push(`${talkPath(k)}/ask`)}>Ask during the talk</PrimaryButton>
          : <>
            {inDay
              ? <GhostButton aria-pressed className="border-v7-ink" onClick={() => { removeFromDay([k]); toast('Removed from My CHI', () => addToDay([k])); }}><span className="v7-pop">✓ Added to my day</span></GhostButton>
              : <PrimaryButton size="small" aria-pressed={false} onClick={() => { addToDay([k]); toast(`Added to My CHI${t.when ? ` · ${t.when}` : ""}`, () => removeFromDay([k])); }}>Add to my day</PrimaryButton>}
            <GhostButton aria-pressed={saved} className={saved ? 'border-v7-ink' : undefined} onClick={() => { toggleSaved(k); toast(saved ? 'Removed from Saved' : 'Saved for later', () => toggleSaved(k), saved ? undefined : openSaved); }}>
              <span key={String(saved)} className="v7-pop">{saved ? '✓ Saved for later' : 'Save for later'}</span>
            </GhostButton>
          </>}
      </BottomAction>}
      <ConsentSheet open={asking} onClose={() => setAsking(false)} onStart={() => { setAsking(false); push(`${talkPath(k)}/translate`); }} />
    </Page>
  );
}

// ── 31 Ask the authors ──
export function AskAuthors({ k }: { k: string }) {
  const p = useProgramme(), now = useNow(), qa = useQA(k);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const close = useMemo(() => (qa.online ? closeQuestion(text, qa.list) as { question: Question; count: number } | null : null), [text, qa.list, qa.online]);
  if (!p) return <Loading label="Ask the authors" />;
  const t = p.talk(k);
  if (!t) return <Missing label="Ask the authors" />;
  const done = (msg: string) => { back(talkPath(k)); toast(msg); };
  const post = async () => {
    const s = text.trim();
    if (!s || busy) return;
    setBusy(true);
    if (await qa.post(s)) done('Posted. The author sees it in the session.');
    setBusy(false);
  };
  const left = MAX_Q - text.length;
  return (
    <Page label="Ask the authors">
      <Back />
      <div className="rise flex items-center gap-[6px]">{isLive(t, now) && <LiveBadge />}<Eyebrow>Ask the authors</Eyebrow></div>
      <h1 className="rise t-title-paper">{t.title}</h1>
      <div className="rise flex flex-col gap-[6px]">
        <span aria-hidden="true" className="t-eyebrow text-v7-muted">Your question</span>
        <Field label="Your question" multi value={text} onChange={x => setText(x.slice(0, MAX_Q))} placeholder="What would you like to know?" onEnter={post} />
        {left < 40 && <p className="t-fine text-v7-muted" aria-live="polite">{left} characters left</p>}
      </div>
      {close && (
        <div role="status" className="rise flex flex-col gap-[4px] rounded-[14px] bg-v7-line/50 p-[12px]">
          <span className="t-label-small">{closeText(close.count)}</span>
          <span className="t-body-small">“{close.question.text}”</span>
          <GhostButton className="mt-[4px] gap-[4px] self-start" disabled={busy} onClick={async () => {
            const was = qa.isVoted(close.question);
            if (await qa.meToo(close.question)) done(was ? 'You already said “Me too” to that one.' : 'Added your “Me too”. It moves up the list.');
          }}>Me too, ask that</GhostButton>
        </div>
      )}
      {!qa.online && <p role="status" className="rise t-body text-v7-muted">Questions need a connection.</p>}
      <PrimaryButton className="rise" disabled={!text.trim() || busy || !qa.online || !qa.ready} why={!qa.online ? 'Questions need a connection' : !text.trim() ? 'Type your question to post it' : undefined} onClick={post}>{busy ? 'Posting…' : 'Post question'}</PrimaryButton>
      <Fine className="rise">Public · No names · Questions with more “Me too” go first. The author answers in the session.</Fine>
    </Page>
  );
}

// ── 32 Find each other: the question's tribe shape, big, with a gentle beacon; the screen stays awake ──
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      navigator.wakeLock.request('screen').then(l => { if (gone) l.release(); else lock = l; }, () => {});
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
  }, []);
}
const shapeStyle = (id: TribeId, color: string): React.CSSProperties => ({
  WebkitMask: `url(${TRIBE_ICON[id]}) center / contain no-repeat`, mask: `url(${TRIBE_ICON[id]}) center / contain no-repeat`, background: color,
});
// 색 = 관점, 동네 = 모양 (사용자 결정 「색 = 관점(Agrees/It depends/New angle/Wildcard), 동네 = 모양」): neighbourhoods are drawn in ink

export function FindEach({ k }: { k: string }) {
  const p = useProgramme(), q = useQuestion();
  useWakeLock();
  const t = p?.talk(k);
  const id = (q?.arc.tribe ?? (t ? tribeOfText(t.title) : null)) as TribeId | null;
  if (q === undefined || !p) return <Loading label="Find each other" />;
  if (!id) return <Page label="Find each other"><Back /><p className="t-body">Make a question first, so ARC knows your shape.</p></Page>;
  const tr = TRIBE[id];
  return (
    <Page label="Find each other" bare className="items-center justify-center text-center">
      <style>{`
        @keyframes v7-beacon { 0% { transform: scale(.85); opacity: .55; } 100% { transform: scale(1.45); opacity: 0; } }
        .v7 .v7-beacon { animation: v7-beacon 2.4s cubic-bezier(.22,1,.36,1) infinite; }
        @media (prefers-reduced-motion: reduce) { .v7 .v7-beacon { animation: none; opacity: 0; } }
      `}</style>
      <div aria-hidden="true" className="relative my-[24px] size-[210px]">
        <span className="v7-beacon absolute inset-0" style={shapeStyle(id, 'color-mix(in srgb, var(--v7-ink) 35%, transparent)')} />
        <span className="absolute inset-0" style={shapeStyle(id, 'var(--v7-ink)')} />
      </div>
      <p className="rise t-label-semibold">{tr.name}</p>
      <h1 className="rise t-title-page">Hold your phone up.</h1>
      <Lead className="rise max-w-[300px] text-v7-ink">Hold it up at the front so the author and others with your question can spot you.</Lead>
      {/* what the shape means to the person who sees it (V13 fresh judge: "a black square") */}
      <Fine className="rise max-w-[300px]">People whose question is close to yours get this same shape, so when they see it they know you are asking about something like theirs.</Fine>
      <GhostButton className="rise mt-[8px]" onClick={() => back(talkPath(k))}>Done</GhostButton>
    </Page>
  );
}

// ── 33 / 34 Live translation, face to face (Soniox two-way translation, as the old Interpret) ──
const native = (code: string) => { try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code; } catch { return code; } };
const SORTED = [...LANGUAGES].sort((a, b) => a.name.localeCompare(b.name));
const COMMON = ['en', 'ko', 'ja', 'zh', 'es', 'fr', 'de', 'pt', 'it', 'nl', 'hi', 'ar'].filter(c => LANGUAGES.some(l => l.code === c));
type Run = { ws: WebSocket; stream: MediaStream; recorder?: MediaRecorder; wake?: WakeLockSentinel | null; conv: ReturnType<typeof createConversation> };
type Half = { theirs: string[]; mine: string[] };

function LanguageSheet({ open, title, value, exclude, onPick, onClose }: { open: boolean; title: string; value: string; exclude: string; onPick: (c: string) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <h2 className="text-[17px] font-extrabold">{title}</h2>
      <div className="grid grid-cols-3 gap-[8px]">
        {COMMON.filter(c => c !== exclude).map(c => (
          <button key={c} type="button" aria-pressed={c === value} onClick={() => onPick(c)}
            className={`t-label-semibold min-h-[48px] rounded-[12px] border px-[6px] ${c === value ? 'border-v7-ink bg-v7-ink text-v7-app' : 'border-v7-line bg-v7-card text-v7-ink'}`}>{native(c)}</button>
        ))}
      </div>
      <label className="t-fine flex flex-col gap-[6px] text-v7-muted">All languages
        <select value={value} onChange={e => onPick(e.target.value)} className="t-body-input min-h-[44px] rounded-[12px] border border-v7-line bg-v7-card px-[10px] text-v7-ink">
          {SORTED.filter(l => l.code !== exclude).map(l => <option key={l.code} value={l.code}>{native(l.code)} · {l.name}</option>)}
        </select>
      </label>
    </Sheet>
  );
}

/** Words that arrive animate in; words already shown keep their place (keyed by index, so they do not replay). */
const Words = ({ text }: { text: string }) => <span className="v7-words">{text.split(/\s+/).filter(Boolean).map((w, i) => <span key={i}>{w}&nbsp;</span>)}</span>;

export function Translate({ k }: { k: string }) {
  const v = useV7(), dev = useDevice() as { plan?: { language?: string } };
  const [mine, setMine] = useState<string>(dev.plan?.language || 'en');
  const [theirs, setTheirs] = useState(mine === 'en' ? 'ko' : 'en');
  const [picking, setPicking] = useState<'mine' | 'theirs' | null>(null);
  const [asking, setAsking] = useState(!v.consent); // a direct link or reload skips 16's sheet: ask here; never start on open
  const [view, setView] = useState<{ me: Half; them: Half }>({ me: { theirs: [], mine: [] }, them: { theirs: [], mine: [] } });
  const [state, setState] = useState<'idle' | 'starting' | 'on'>('idle');
  const [note, setNote] = useState('');
  const run = useRef<Run | null>(null);

  const stop = () => {
    const r = run.current; run.current = null;
    if (r) {
      if (r.recorder?.state === 'recording') r.recorder.stop();
      r.stream.getTracks().forEach(t => t.stop());
      if (r.ws.readyState === WebSocket.OPEN) r.ws.send('');
      r.wake?.release().catch(() => {});
    }
    setState('idle');
  };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    if (mine === theirs) { setNote('Pick two different languages.'); return; }
    setState('starting'); setNote('');
    try {
      const res = await fetch('/api/soniox-key', { method: 'POST' });
      const key = await res.json().catch(() => ({}));
      if (!res.ok || !key.apiKey) throw new Error(key.error || `key ${res.status}`);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const conv = createConversation(mine, theirs);
      const ws = new WebSocket('wss://stt-rt.soniox.com/transcribe-websocket', ['soniox-api-key', key.apiKey]);
      const r: Run = { ws, stream, conv, wake: await (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } }).wakeLock?.request('screen').catch(() => null) };
      run.current = r;
      ws.onopen = () => {
        ws.send(JSON.stringify({ model: 'stt-rt-v5', audio_format: 'auto', language_hints: [mine, theirs], enable_language_identification: true,
          enable_endpoint_detection: true, translation: { type: 'two_way', language_a: mine, language_b: theirs } }));
        r.recorder = new MediaRecorder(stream);
        r.recorder.ondataavailable = e => { if (e.data.size && ws.readyState === WebSocket.OPEN) ws.send(e.data); };
        r.recorder.start(120);
        setState('on');
      };
      ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.error_code != null) { setNote('Interpreting stopped. Tap to talk to try again.'); stop(); return; } // the service's own words stay off screen (V12 P2-5)
        if (run.current !== r) return;
        r.conv.update(msg);
        setView({ me: r.conv.view(mine), them: r.conv.view(theirs) });
        if (msg.finished) stop();
      };
      ws.onclose = () => { if (run.current === r) { setNote('The connection closed. Tap to talk again.'); stop(); } };
    } catch (err) {
      setNote(/denied|NotAllowed/i.test(String(err)) ? 'ARC needs the microphone to translate. Allow it in this site’s settings (Safari: aA › Website Settings › Microphone), then tap to talk again.' : "Live translation isn't available right now. Try again in a moment.");
      stop();
    }
  };
  const toggle = () => (state !== 'idle' ? stop() : v.consent ? start() : setAsking(true));
  const close = () => { stop(); back(talkPath(k)); };
  const talkLabel = state === 'on' ? 'Listening · tap to stop' : state === 'starting' ? 'Starting…' : 'Tap to talk';
  const bubble = (h: Half, lang: string, empty: string) => (
    <div lang={lang} className="flex flex-col gap-[6px]">
      <p aria-live="polite" className="line-clamp-4 text-[22px] leading-[1.3] font-semibold [word-break:keep-all]">{h.theirs.length ? <Words text={h.theirs.join(' ')} /> : <span className="text-v7-muted">{empty}</span>}</p>
      {h.mine.length > 0 && <p className="t-body-small line-clamp-2 text-v7-muted">{h.mine.join(' ')}</p>}
    </div>
  );
  return (
    <div className="v7-page flex min-h-dvh flex-col bg-v7-card" role="main" aria-label="Live translation">
      {/* the top half faces the other person */}
      <section aria-label={`Their side, ${native(theirs)}`} className="flex flex-1 rotate-180 flex-col justify-end gap-[8px] bg-v7-app px-[22px] pt-[20px] pb-[max(var(--safe-top),20px)]">
        {/* which half is whose, said on each (designer v8 74: 「위쪽에 '상대방 쪽' 표시」) */}
        <span className="t-eyebrow text-v7-muted">Their side · {native(theirs)}</span>
        {bubble(view.them, theirs, native(theirs))}
      </section>
      <div className="flex items-center justify-center gap-[8px] border-y border-v7-line px-[16px] py-[10px]">
        <GhostButton disabled={state === 'starting'} aria-pressed={state === 'on'} onClick={toggle}>{talkLabel}</GhostButton>
        <GhostButton onClick={close}>Close</GhostButton>
      </div>
      <section aria-label="Your side" className="flex flex-1 flex-col gap-[8px] px-[22px] pt-[20px] pb-[max(var(--safe-bottom),20px)]">
        <span className="t-eyebrow text-v7-muted">Your side · {native(mine)}{state === 'on' ? ' · listening' : ''}</span>
        {bubble(view.me, mine, 'Tap to talk. Your words appear in their language.')}
        <div className="mt-auto flex flex-wrap items-center gap-[4px] pt-[12px]">
          <button type="button" onClick={() => setPicking('mine')} aria-label={`Your language: ${native(mine)}`} className="t-label-semibold min-h-[44px] rounded-full border border-v7-line px-[12px]">{native(mine)} ▾</button>
          {/* the arrow is a button that says so (designer v8 74: 「화살표는 글자 버튼으로」) */}
          <button type="button" onClick={() => { stop(); setMine(theirs); setTheirs(mine); }} className="t-label-semibold min-h-[44px] px-[8px] text-v7-accent">⇄ Switch</button>
          <button type="button" onClick={() => setPicking('theirs')} aria-label={`Their language: ${native(theirs)}`} className="t-label-semibold min-h-[44px] rounded-full border border-v7-line px-[12px]">{native(theirs)} ▾</button>
        </div>
        {note && <p role="status" className="t-body-small">{note}</p>}
        <Fine>Nothing is saved. Closing clears the conversation.</Fine>
      </section>
      <LanguageSheet open={picking != null} title={picking === 'mine' ? 'Your language' : 'Their language'} value={picking === 'mine' ? mine : theirs}
        exclude={picking === 'mine' ? theirs : mine} onClose={() => setPicking(null)}
        onPick={c => { stop(); if (picking === 'mine') setMine(c); else setTheirs(c); setPicking(null); }} />
      <ConsentSheet open={asking} onClose={() => setAsking(false)} onStart={() => setAsking(false)} />
    </div>
  );
}

// ── 25 / 26 Search: titles and first authors at once, then every abstract (one file per day, loaded once) ──
let everyAbstract: Promise<Record<string, string>> | null = null;
const abstracts = () => (everyAbstract ??= Promise.all([...DAYS, 'unscheduled'].map(d => loadAbstracts(d))).then(l => Object.assign({}, ...l)).catch(e => { everyAbstract = null; throw e; }));
const SHOWN = 60;
let tribeIndex: Map<string, string | null> | null = null; // talk key → tribe by its title, worked out once

// ── 25 Search: one box for everything in the programme (사용자 12/03 「저자이름넣으면 저자 … 논문 제목이면 … 기관이면 기관으로 …
// 통합 서칭 공간」): people, talks, institutions and sessions, grouped with a top result first (as Spotlight, Slack or Spotify
// search). A talk's + puts it in the open question's My picks; that folder appears on Home with the first one. ──
type Hit = { kind: 'person' | 'talk' | 'org' | 'session'; key: string; score: number };
// matches start at a word: "lee" finds Lee, not sleep (sample 12/03)
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordStart = (hay: string, s: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(s)}`, 'u').test(hay);
// several words: each must start a word, in any order ("voice older adults" finds "Voice Assistants … Older Adults")
const scoreOf = (hay: string, s: string) => {
  if (hay === s) return 3; if (hay.startsWith(s)) return 2; if (wordStart(hay, s)) return 1.5;
  const w = s.split(/\s+/).filter(Boolean);
  return w.length > 1 && w.every(x => wordStart(hay, x)) ? 1 : 0;
};
/** A session's first talk by time (the feed lists them in its own order). */
const firstOf = (p: Programme, keys: string[]) => keys.map(k => p.talk(k)).filter((t): t is Talk => !!t && t.start != null).sort((a, b) => a.start! - b.start!)[0];
type Directory = {
  people: { key: string; name: string; low: string; aff: string; talks: string[]; orgs: string[] }[];
  orgs: { key: string; name: string; low: string; talks: string[] }[];
  aliases: Record<string, string[]>;
  sessions: { key: string; name: string; low: string; talks: string[] }[];
};
let directory: Promise<Directory> | null = null;
// one institution under several feed names (KAIST, "School of Computing, KAIST"…): shown as one, the feed untouched (사용자 12/03 「표시만 합침」)
const SAME_ORG: Record<string, string> = Object.fromEntries(Object.entries((curatedOrgs as { display?: Record<string, string[]> }).display ?? {}).flatMap(([main, l]) => l.map(k => [k, main])));
const orgOf = (k: string) => SAME_ORG[k] ?? k;
/** People, institutions and sessions with their talks, built once from the feed files the app already has. */
function directoryOf(p: Programme): Promise<Directory> {
  return (directory ??= Promise.all([loadPeople(), loadInstitutions()]).then(([people, inst]) => {
    const byAuthor = new Map<string, string[]>(), bySession = new Map<string, string[]>();
    for (const k of p.keys()) {
      for (const a of rawOf(p, k)?.authors ?? []) byAuthor.set(a, [...(byAuthor.get(a) ?? []), k]);
      const sk = p.talk(k)?.sessionKey; if (sk) bySession.set(sk, [...(bySession.get(sk) ?? []), k]);
    }
    const byOrg = new Map<string, Set<string>>();
    const ppl = Object.entries(people).filter(([key]) => byAuthor.has(key)).map(([key, x]) => {
      for (const a of x.affiliations) { const o = orgOf(a.institutionKey); const set = byOrg.get(o) ?? byOrg.set(o, new Set()).get(o)!; byAuthor.get(key)!.forEach(t => set.add(t)); }
      return { key, name: x.name, low: x.name.toLowerCase(), aff: [...new Set(x.affiliations.map(a => a.institution))].join(' · '), talks: byAuthor.get(key)!, orgs: [...new Set(x.affiliations.map(a => orgOf(a.institutionKey)))] };
    });
    const orgs = inst.institutions.filter(o => byOrg.has(o.key)).map(o => ({ key: o.key, name: o.name, low: o.name.toLowerCase(), talks: [...byOrg.get(o.key)!] }));
    const sessions = ((p.schedule.sessions ?? []) as { key: string; name: string }[]).filter(x => bySession.has(x.key))
      .map(x => ({ key: x.key, name: x.name, low: x.name.toLowerCase(), talks: bySession.get(x.key)! }));
    const aliases = Object.fromEntries(Object.entries(inst.lookup).map(([n, l]) => [n, [...new Set(l.map(orgOf))]]));
    return { people: ppl, orgs, aliases, sessions };
  }).catch(e => { directory = null; throw e; }));
}
export const useDirectory = (p: Programme | null) => {
  const [d, setD] = useState<Directory | null>(null);
  useEffect(() => { if (p) directoryOf(p).then(setD, () => setD(null)); }, [p]);
  return d;
};

// a talk in Search: the folder-＋ puts it in a question's My picks (사용자 12/04 「통합검색에서 +만 My Picks로」)
const PickRow = ({ k, kind, why }: { k: string; kind?: Kind; why?: string }) => <TalkItem k={k} kind={kind} why={why} pick />;

function ResultRow({ title, sub, onOpen, lead }: { title: string; sub: string; onOpen: () => void; lead: ReactNode }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-[12px] border-b border-v7-line py-[12px] text-left">
      <span aria-hidden="true" className="grid size-[40px] shrink-0 place-items-center rounded-full bg-v7-app text-[13px] font-extrabold text-v7-ink">{lead}</span>
      <span className="flex min-w-0 flex-col gap-[2px]"><span className="t-title-row line-clamp-2 text-v7-ink">{title}</span><span className="t-fine line-clamp-1 text-v7-muted">{sub}</span></span>
      <span aria-hidden="true" className="ml-auto t-label-small text-v7-muted">›</span>
    </button>
  );
}
const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();

// what the search screen showed, so Back to it finds the same results at the same height (the scroll is restored by nav)
const searchState: { text: string; open: Hit['kind'] | null; tribe: string | null } = { text: '', open: null, tribe: null };
export function Search() {
  const p = useProgramme(), q = useQuestion(), d = useDirectory(p);
  const [text, setTextState] = useState(searchState.text);
  const setText = (t: string) => { searchState.text = t; setTextState(t); };
  const [s, setS] = useState(searchState.text.trim().toLowerCase());
  const [abs, setAbs] = useState<Record<string, string> | 'loading' | 'failed' | null>(null);
  const [tribe, setTribeState] = useState<string | null>(searchState.tribe);
  const setTribe = (t: string | null) => { searchState.tribe = t; setTribeState(t); };
  const [open, setOpenState] = useState<Hit['kind'] | null>(searchState.open); // a section shown in full
  const setOpen = (k: Hit['kind'] | null) => { searchState.open = k; setOpenState(k); };
  const first = useRef(true);
  useEffect(() => { const t = setTimeout(() => { setS(text.trim().toLowerCase()); if (!first.current) setOpen(null); first.current = false; }, first.current ? 0 : 200); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!s || (abs && abs !== 'failed')) return;
    setAbs('loading');
    abstracts().then(a => setAbs(a), () => setAbs('failed'));
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const talkIndex = useMemo(() => p ? p.keys().map(k => { const t = p.talk(k)!; return { k, low: t.title.toLowerCase() }; }) : [], [p]);
  const found = useMemo(() => {
    const none = { people: [] as Hit[], talks: [] as Hit[], orgs: [] as Hit[], sessions: [] as Hit[] };
    if (!s || !p) return none;
    const rank = (l: Hit[]) => l.filter(h => h.score > 0).sort((a, b) => b.score - a.score);
    const talks = rank(talkIndex.map(x => ({ kind: 'talk' as const, key: x.k, score: scoreOf(x.low, s) * 1.2 })));
    const seen = new Set(talks.map(h => h.key));
    const inAbstracts = abs && typeof abs === 'object' ? talkIndex.filter(x => !seen.has(x.k) && !!abs[x.k] && wordStart(abs[x.k].toLowerCase(), s)).map(x => ({ kind: 'talk' as const, key: x.k, score: 0.5 })) : [];
    if (!d) return { ...none, talks: [...talks, ...inAbstracts] };
    const alias = new Set(d.aliases[s] ?? []); // "cmu", "kaist"
    return {
      people: rank(d.people.map(x => ({ kind: 'person' as const, key: x.key, score: scoreOf(x.low, s) + (x.low.split(' ').some(w => w === s) ? 1 : 0) }))),
      talks: [...talks, ...inAbstracts],
      orgs: rank(d.orgs.map(x => ({ kind: 'org' as const, key: x.key, score: alias.has(x.key) ? 3.5 : scoreOf(x.low, s) }))),
      sessions: rank(d.sessions.map(x => ({ kind: 'session' as const, key: x.key, score: scoreOf(x.low, s) }))),
    };
  }, [s, p, d, abs, talkIndex]);
  const tribeTalks = useMemo(() => {
    if (!tribe || !p) return [];
    tribeIndex ??= new Map(p.keys().map(k => [k, tribeOfText(p.talk(k)!.title)]));
    return [...tribeIndex].filter(([, id]) => id === tribe).map(([k]) => k);
  }, [tribe, p]);
  const kind = (k: string): Kind | undefined => (q ? kindIn(q.arc, q.wild, k) : undefined);
  const person = (k: string) => d?.people.find(x => x.key === k), org = (k: string) => d?.orgs.find(x => x.key === k), session = (k: string) => d?.sessions.find(x => x.key === k);
  const row = (h: Hit) => {
    if (h.kind === 'talk') return <PickRow key={h.key} k={h.key} kind={kind(h.key)} />;
    if (h.kind === 'person') { const x = person(h.key)!; return <ResultRow key={h.key} lead={initialsOf(x.name)} title={x.name} sub={[x.aff, plural(x.talks.length, 'talk')].filter(Boolean).join(' · ')} onOpen={() => push(`person/${encodeURIComponent(h.key)}`)} />; }
    if (h.kind === 'org') { const x = org(h.key)!; return <ResultRow key={h.key} lead={initialsOf(x.name.replace(/\b(of|and|the|for|at|de|des|für)\b/gi, ''))} title={x.name} sub={`${plural(x.talks.length, 'talk')} at CHI`} onOpen={() => push(`org/${encodeURIComponent(h.key)}`)} />; }
    const x = session(h.key)!, t = p ? firstOf(p, x.talks) : undefined;
    return <ResultRow key={h.key} lead={<Glyph kind="theme" size={18} />} title={x.name} sub={[t?.when, t?.room, plural(x.talks.length, 'talk')].filter(Boolean).join(' · ')} onOpen={() => push(`session/${encodeURIComponent(h.key)}`)} />;
  };
  const SECTIONS: [Hit['kind'], string, Hit[]][] = [['person', 'People', found.people], ['talk', 'Talks', found.talks], ['org', 'Institutions', found.orgs], ['session', 'Sessions', found.sessions]];
  const all = SECTIONS.flatMap(([, , l]) => l);
  const top = all.reduce<Hit | null>((b, h) => (!b || h.score > b.score ? h : b), null);
  // the section of the top result leads; the rest keep their order
  const ordered = top ? [...SECTIONS.filter(([k]) => k === top.kind), ...SECTIONS.filter(([k]) => k !== top.kind)] : SECTIONS;
  return (
    <Page label="Search" tabs="search">
      <h1 className="rise t-title-page">Search</h1>
      <div className="rise flex flex-col gap-[6px]">
        <span aria-hidden="true" className="t-eyebrow text-v7-muted">Talks, people, institutions, sessions</span>
        <Field label="Search talks, people, institutions and sessions" value={text} onChange={setText} placeholder="Try “trust”, “Moreno” or “KAIST”" />
      </div>
      {!p ? <p role="status" className="t-body text-v7-muted">Loading…</p> : s ? (
        <>
          <p role="status" className="t-fine text-v7-muted">
            {all.length ? SECTIONS.filter(([, , l]) => l.length).map(([, name, l]) => (l.length === 1 ? `1 ${({ People: 'person', Talks: 'talk', Institutions: 'institution', Sessions: 'session' } as Record<string, string>)[name]}` : `${l.length} ${name.toLowerCase()}`)).join(' · ') : ''}
            {abs === 'loading' ? `${all.length ? ' · ' : ''}searching abstracts…` : abs === 'failed' ? ' · abstracts need a connection' : ''}
          </p>
          {!all.length && abs !== 'loading' && <Empty>Nothing at CHI matches “{text.trim()}”.</Empty>}
          {ordered.filter(([, , l]) => l.length).map(([k, name, l]) => {
            const n = open === k ? l.length : k === 'talk' ? 5 : 3; // Show all is all of them (it stopped at 60)
            return (
              <section key={k} aria-label={name} className="rise flex flex-col">
                <div className="flex items-baseline justify-between pt-[10px]"><Shelf title={name} />{l.length > n && <TextLinkButton onClick={() => setOpen(k)}>Show all {l.length}</TextLinkButton>}</div>
                <div>{l.slice(0, n).map(row)}</div>
              </section>
            );
          })}
        </>
      ) : (
        <>
          <Empty>Search every CHI talk, person, institution and session. The folder button adds a talk to a question’s My picks (＋ to My CHI before your first question). Swipe right to save, hold for more.</Empty>
          <Shelf title="Browse neighbourhoods" />
          <ul aria-label="Neighbourhoods" tabIndex={0} className="v7-rail rise -mx-[18px] flex gap-[10px] px-[18px] pb-[4px]">
            {TRIBES.map(tr => (
              <li key={tr.id} className="shrink-0">
                <button type="button" aria-pressed={tribe === tr.id} onClick={() => setTribe(tribe === tr.id ? null : tr.id)}
                  className={`flex h-[104px] w-[124px] flex-col justify-between rounded-[14px] border p-[12px] text-left ${tribe === tr.id ? 'border-v7-ink bg-v7-ink text-v7-app' : 'border-v7-line bg-v7-card text-v7-ink'}`}>
                  <span aria-hidden="true" className="size-[26px]" style={shapeStyle(tr.id as TribeId, 'currentColor')} />
                  <span className="t-label-small">{tr.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {tribe && <>
            <Shelf title={`${TRIBE[tribe].name} · ${tribeTalks.length} talks`} />
            <Fine className="rise">Talks whose title uses this neighbourhood's words.</Fine>
            <div>{tribeTalks.slice(0, SHOWN).map(k => <PickRow key={k} k={k} kind={kind(k)} />)}</div>
          </>}
        </>
      )}
    </Page>
  );
}
const TextLinkButton = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="t-label-semibold relative min-h-[25px] text-v7-accent before:absolute before:-inset-y-[10px] before:inset-x-0 before:content-['']">{children}</button>
);

// ── An institution or a session from Search: its talks, each with + ──
function ListPage({ label, eyebrow, title, sub, keys }: { label: string; eyebrow: string; title: string; sub: string; keys: string[] }) {
  const p = useProgramme(), q = useQuestion();
  const sorted = p ? [...keys].sort((a, b) => (p.talk(a)?.start ?? Infinity) - (p.talk(b)?.start ?? Infinity)) : keys;
  return (
    <Page label={label}>
      <Back />
      <div className="rise flex flex-col gap-[8px]">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="t-title-paper [text-wrap:pretty]">{title}</h1>
        <p className="t-fine text-v7-muted">{sub}</p>
      </div>
      <div>{sorted.map(k => <TalkItem key={k} k={k} kind={q ? kindIn(q.arc, q.wild, k) : undefined} />)}</div>
      <Credit />
    </Page>
  );
}
export function OrgView({ id }: { id: string }) {
  const p = useProgramme(), d = useDirectory(p);
  if (!p || !d) return <Loading label="Institution" />;
  const o = d.orgs.find(x => x.key === id);
  if (!o) return <Missing label="Institution" />;
  const people = d.people.filter(x => x.orgs.includes(o.key)).length; // by key: "KAIST" authors were missed when the name was spelled otherwise
  return <ListPage label="Institution" eyebrow="Institution" title={o.name} sub={`${plural(o.talks.length, 'talk')} · ${plural(people, 'author')} at CHI`} keys={o.talks} />;
}
export function SessionView({ id }: { id: string }) {
  const p = useProgramme(), d = useDirectory(p);
  if (!p || !d) return <Loading label="Session" />;
  const x = d.sessions.find(s => s.key === id);
  if (!x) return <Missing label="Session" />;
  const raw = ((p.schedule.sessions ?? []) as { key: string; chairs?: string[] }[]).find(s => s.key === id);
  const t = firstOf(p, x.talks);
  const chairs = (raw?.chairs ?? []).map(c => c.split(' · ')[0]).join(', ');
  return <ListPage label="Session" eyebrow="Session" title={x.name} sub={[t?.when, t?.room, chairs && `Chair ${chairs}`].filter(Boolean).join(' · ')} keys={x.talks} />;
}

/** Where a pasted link goes in this tab: a shared question (…/s/<payload>, #/v7/r/<payload>) or a move (~arc=, #/v7/move/). */
export function routeOfLink(text: string): string | null {
  const t = text.trim();
  const move = t.match(/~arc=([A-Za-z0-9_-]+)/) ?? t.match(/#\/v7\/move\/([A-Za-z0-9_-]+)/);
  if (move) return `move/${move[1]}`;
  const shared = t.match(/\/s\/([A-Za-z0-9_.-]+)/) ?? t.match(/#\/(?:v7\/)?r\/([A-Za-z0-9_.-]+)/);
  return shared ? `r/${shared[1]}` : null;
}
export function PasteLink() {
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const go = (t: string) => { const r = routeOfLink(t); if (r) { setText(''); push(r); } else toast('That isn’t an ARC link. Copy the whole link and try again.'); };
  const paste = async () => { try { go(await navigator.clipboard.readText()); } catch { setTyping(true); toast('Paste it into the box instead.'); } };
  // one filled card with one big button, as "Paste link" / "Add from link" sits in Spotify, Notion or Google Maps (사용자 12/03
  // 「paste and open이랑 링크 넣는거가 눈에 확 안띄어서」); typing the link is the quieter second way
  return (
    <div className="flex flex-col gap-[10px]">
      <span className="t-body-small text-v7-muted">A friend&rsquo;s question or your own from another browser opens right here.</span>
      <PrimaryButton onClick={() => void paste()}>Paste link</PrimaryButton>
      {typing || text ? <>
        <Field label="Paste a link" value={text} onChange={setText} placeholder="https://arc2027.com/s/…" onEnter={() => go(text)} />
        {text.trim() && <GhostButton onClick={() => go(text)}>Open here</GhostButton>}
      </> : <div><TextLinkButton onClick={() => setTyping(true)}>Type or paste it yourself</TextLinkButton></div>}
    </div>
  );
}

// ── 27 / 28 My CHI: your talk, your day in order with the walks between, Saved, and questions friends sent ──
type MySeg = 'today' | 'week' | 'after';
let justSeen: { j: { ids: string[]; note: string; at: number }; seen: number } | null = null; // a second mount right after landing (the tab remounts) still sees it
let lastMySeg: MySeg | null = null, lastMyDay: string | null = null; // kept across Back (the tab remounts)
export function MyChi() {
  const p = useProgramme(), v = useV7(), arcs = useArcs(), dev7 = useDevice();
  const { list, next, live, now } = useMyDay(p);
  const qOf = useQuestionOf(v);
  const over = p ? isOver(now, { days: DAYS, timeZone: p.tz }) : false;

  const setSeg = (x: MySeg) => { lastMySeg = x; setSegS(x); };
  const [qsOpen, setQsOpen] = useState(false);
  const friends = (arcs ?? []).filter(a => v.friends.includes(a.id) && a.source === 'received');
  const qs = (arcs ?? []).filter(a => a.source === 'mine' || friends.includes(a));
  // what just arrived (a friend's question added, your ARC brought over): shown once, marked, then forgotten
  const [just] = useState<{ ids: string[]; note: string } | null>(() => {
    try { const j = JSON.parse(sessionStorage.getItem('arc.justAdded') ?? 'null'); sessionStorage.removeItem('arc.justAdded'); if (j) justSeen = { j, seen: Date.now() }; const x = j ?? (justSeen && Date.now() - justSeen.seen < 3000 ? justSeen.j : null); return x && Date.now() - x.at < 60000 ? x : null; } catch { return null; }
  });
  const jumpTo = useRef<string | null>((() => { try { const j = sessionStorage.getItem('v7.jump'); sessionStorage.removeItem('v7.jump'); return j; } catch { return null; } })());
  const [seg, setSegS] = useState<MySeg>(jumpTo.current === 'saved-week' ? 'week' : jumpTo.current === 'after' ? 'after' : just ? 'after' : lastMySeg ?? (over ? 'after' : 'today'));
  useEffect(() => { if (jumpTo.current && jumpTo.current !== 'after') { const id = jumpTo.current; jumpTo.current = null; setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350); } }, []);
  const today = p ? (localDay(now, p.tz) as string) : DAYS[0];
  // the day follows today once the programme is in (it opened on Monday when chosen before)
  const [dayS, setDayS] = useState<string | null>(lastMyDay);
  const day = dayS ?? (DAYS.includes(today) ? today : DAYS[0]);
  const setDay = (d: string) => { lastMyDay = d; setDayS(d); };
  const own = mineOf(v);
  // a hidden question hides its rows here, never its overlaps (사용자 결정 「Overlaps are always checked across every question.」)
  const visible = (t: Talk) => { if (own.includes(t.key)) return true; const a = qOf(t.key); return !a || !v.hidden.includes(a.id); };
  const on = (d: string) => list.filter(t => t.day === d);
  const clashes = (d: string) => dayClashes(on(d).filter(t => !(t.end != null && t.end <= now)).map(slotOf), v.choice); // over: nothing left to choose
  const nameOf = (k: string) => { if (own.includes(k)) return null; const a = qOf(k); return a ? (a.query.length > 32 ? `${a.query.slice(0, 31)}…` : a.query) : null; };
  const shownQ = qs.filter(a => !v.hidden.includes(a.id)).length;
  const dayView = (d: string) => {
    const all = on(d), rows = all.filter(visible);
    const pairs = clashes(d).map(([x, y]) => [p!.talk(x.key)!, p!.talk(y.key)!] as [Talk, Talk]);
    return (
      <>
        {pairs.map(([x, y]) => <ChooseOne key={`${x.key}|${y.key}`} a={x} b={y} nameOf={nameOf} />)}
        {!rows.length
          ? <>
              <Empty>{`Nothing in your day on ${longDay(d).split(',')[0]}. Pick talks from a question on Home, By day.`}{all.length > rows.length ? ` ${plural(all.length - rows.length, 'talk')} from hidden questions.` : ''}</Empty>
              {/* an empty day still points at what comes next, e.g. an author's own talk on Wednesday (V12 P2-25) */}
              {(() => { const n = list.find(t => !!t.day && DAYS.indexOf(t.day) > DAYS.indexOf(d) && visible(t)); return n?.day && (
                <button type="button" onClick={() => { setDay(n.day!); setSeg('week'); }} className={cx(LINK, 'self-start text-left')}>
                  Next in your day: {n.weekday} {n.clock} · {own.includes(n.key) ? 'Your talk' : n.title.length > 40 ? `${n.title.slice(0, 39)}…` : n.title} ›
                </button>); })()}
            </>
          : <div>{rows.map((t, i) => <DayRow key={t.key} t={t} before={rows[i - 1]} p={p!} showDay={false} own={own.includes(t.key)} q={nameOf(t.key)}
              tag={t.key === next?.key ? (live ? 'Live now' : 'Up next') : t.end! <= now ? 'Over' : null} />)}</div>}
      </>
    );
  };
  const week = list.filter(visible), nClash = DAYS.reduce((s, d) => s + clashes(d).length, 0);
  const jump = (id: string) => () => { setSeg('after'); requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' })); };
  const nPapers = otherPapersOf(v).length;
  const atDays = whenDays((arcOf(dev7).draft as { when: string }).when, DAYS) as string[];
  const atLine = !atDays.length ? 'All week' : atDays.map(d => shortDay(d)).join(', ');
  const LINK = "relative inline-flex min-h-[44px] shrink-0 items-center t-label-semibold text-v7-accent before:absolute before:-inset-y-[12px] before:inset-x-0 before:content-['']";
  return (
    <Page label="My CHI" tabs="mychi">
      <div className="rise flex items-center justify-between gap-[8px]">
        <h1 className="t-title-page">My CHI</h1>
        {qs.length > 0 && <GhostButton onClick={() => setQsOpen(true)}>{shownQ === qs.length ? 'All questions' : `${shownQ} of ${qs.length} questions`}</GhostButton>}
      </div>
      {just && (
        <div role="status" className="rise flex flex-col gap-[6px] rounded-[14px] bg-v7-ink px-[14px] py-[12px] text-white">
          <span className="t-label-semibold">✓ {just.note}</span>
          {(arcs ?? []).filter(a => just.ids.includes(a.id) && a.source === 'mine').map(a => (
            <button key={a.id} type="button" onClick={() => { setCurrent(a.id); push('home'); }} className="t-body-small flex min-h-[36px] items-center justify-between gap-[8px] text-left text-white/90">
              <span className="truncate">{a.query}</span><span aria-hidden="true">Open ›</span></button>
          ))}
        </div>
      )}
      <div className="rise"><Segments label="When" value={seg} onChange={x => setSeg(x as MySeg)} options={[{ id: 'today', name: 'Today' }, { id: 'week', name: 'This week' }, { id: 'after', name: 'After CHI' }]} /></div>
      {!p ? <p role="status" className="t-body text-v7-muted">Loading…</p>
        : seg === 'today' ? <>
          <h2 className="rise text-[19px] leading-[1.2] font-extrabold">{longDay(today)}</h2>
          {dayView(today)}
        </> : seg === 'week' ? <>
          <div className="rise flex flex-wrap items-center justify-between gap-x-[8px]">
            <p className="t-body-small text-v7-muted"><b className="text-v7-ink">{plural(week.length, 'talk')}</b> across {plural(new Set(week.map(t => t.day)).size, 'day')}{nClash ? <> · <b className="text-v7-ink">⚠ {plural(nClash, 'overlap')}</b></> : ''}</p>
            {/* 사용자 결정 3: 「My CHI This week 요약 줄 오른쪽에 "♡ Saved N ›" 지름길」, and beside it the same shortcut to the author's
                other papers (사용자 12/03 「"♡ Saved N ›"과 나란히 "Your papers N ›" 링크 … 이미 있는 지름길 패턴을 그대로」) */}
            <span className="ml-auto flex gap-[16px]">
              <button type="button" onClick={() => document.getElementById('saved-week')?.scrollIntoView({ block: 'start', behavior: 'smooth' })} className={LINK}>♡ Saved {v.saved.length} ›</button>
              {nPapers > 0 && <button type="button" onClick={jump('papers')} className={LINK}>Your papers {nPapers} ›</button>}
            </span>
          </div>
          {/* the days asked once in 09, changed here (사용자 12/03 「My CHI에서 수정 가능」) */}
          <div className="rise flex flex-wrap items-center justify-between gap-x-[8px]">
            <p className="t-body-small text-v7-muted">You&rsquo;re at CHI: <b className="text-v7-ink">{atLine}</b></p>
            <button type="button" onClick={() => push('when/edit')} className={LINK}>Change days ›</button>
          </div>
          <DayGrid label="Days of CHI in your day" day={day} onDay={setDay} count={d => on(d).filter(visible).length} clashes={d => clashes(d).length}
            dots={d => on(d).filter(visible).map(t => ({ key: t.key, color: 'var(--v7-ink)', filled: true }))} />
          <h2 className="rise text-[19px] leading-[1.2] font-extrabold">{longDay(day)}{day === today && !over ? ' · Today' : ''}</h2>
          {dayView(day)}
          {/* saved for later, here during the week, not only in After CHI (designer v8 46) */}
          <Shelf title={`Saved for later${v.saved.length ? ` (${v.saved.length})` : ''}`} id="saved-week" />
          {v.saved.length ? <div>{[...v.saved].sort((a, b) => (p.talk(a)?.start ?? Infinity) - (p.talk(b)?.start ?? Infinity)).map(k => <TalkItem key={k} k={k} />)}</div>
            : <Empty>Swipe a talk right, or tap Save for later on it, to keep it here without a time.</Empty>}
        </> : <AfterChi just={just?.ids ?? []} now={now} />}
      <Sheet open={qsOpen} onClose={() => setQsOpen(false)} label="Questions shown in My CHI">
        <h2 className="text-[17px] leading-[1.25] font-extrabold">Your questions</h2>
        <div className="flex flex-col">
          {qs.map(a => (
            <label key={a.id} className="flex min-h-[52px] items-center gap-[12px] border-b border-v7-line py-[8px] last:border-b-0">
              <input type="checkbox" checked={!v.hidden.includes(a.id)} onChange={() => toggleHidden(a.id)} className="size-[22px] shrink-0 accent-[var(--v7-accent)]" />
              <span className="t-label-semibold min-w-0 break-words">{a.query}{a.source === 'received' ? ' · friend' : ''}</span>
            </label>
          ))}
        </div>
        <Fine>Each question has its own mixes. Overlaps are always checked across all of them.</Fine>
      </Sheet>
    </Page>
  );
}

function DayRow({ t, before, p, showDay, tag, own, q }: { t: Talk; before?: Talk; p: Programme; showDay: boolean; tag: string | null; own?: boolean; q?: string | null }) {
  const sameDay = before && before.day === t.day;
  const walk = sameDay ? p.walk(before.roomKey, t.roomKey) : null;
  return (
    <>
      {showDay && !sameDay && t.day && <h3 className="rise t-label-small pt-[10px] text-v7-muted">{longDay(t.day)}</h3>}
      {sameDay && walk != null && <p className="rise t-fine border-l-2 border-v7-line py-[6px] pl-[12px] text-v7-muted">{walk} min walk to {t.room}</p>}
      {tag && <span className={`rise t-eyebrow block pt-[8px] ${tag === 'Live now' ? 'text-v7-live' : tag === 'Up next' ? 'text-v7-accent' : 'text-v7-muted'}`}>{tag}</span>}
      {/* your own talk: a heavy outline in every view (사용자 결정 「My CHI의 그날 일정에 진한 테두리 줄」) */}
      <div className={own ? 'my-[4px] rounded-[12px] border-2 border-v7-ink px-[10px]' : undefined}>
        <TalkItem k={t.key} note={own ? 'Your talk' : q ? <span className="inline-block max-w-full truncate rounded-full border border-v7-line px-[8px] align-middle">{q}</span> : undefined} />
      </div>
    </>
  );
}

// ── A person near the question (stage C2; 사용자 12/03 「저자 … 어디 소속이고 … 어떤 세션, 언제언제 뭐하는데 논문 뭐있는지 … 이 사람이
// 왜 맞는지도 Generated by AI」): name and affiliation from the programme feed (people.json), every talk they are on (role,
// session, day, time, room), and Claude's reason to meet them for the question, from their own talks, checked like 14's ──
type PersonWhy = { text: string; out: (WhyOut & { talk: number }) | null; state: 'off' | 'streaming' | 'done' | 'failed'; fresh: boolean };
function usePersonWhy(arc: Arc | null | undefined, id: string, person: { name: string; affiliation: string } | null, keys: string[], abs: Record<string, string> | null): PersonWhy {
  const v = useV7(), token = useQaToken(), online = useOnline();
  const slot = `person:${id}`;
  const saved = arc ? (v.why[arc.id]?.[slot] as (WhyOut & { talk: number }) | undefined) : undefined;
  const [st, setSt] = useState<{ text: string; state: PersonWhy['state'] }>({ text: '', state: 'off' });
  const [fresh, setFresh] = useState(false);
  const can = !!arc && !!person && keys.length > 0 && arc.engine.startsWith('ondevice') && !!abs && online && !saved;
  useEffect(() => {
    if (!can || !arc || !person || !abs) return;
    const ctl = new AbortController();
    let live = true;
    setSt({ text: '', state: 'streaming' }); setFresh(true);
    const e = engineFor(arc.engine);
    Promise.all(keys.slice(0, 6).map(k => e.whyInput!(k)))
      .then(list => {
        const cands = list.filter((c): c is NonNullable<typeof c> => !!c);
        const byId = Object.fromEntries(keys.map(k => [Number(k.split(':')[1]), abs[k] ?? '']));
        return streamPerson({ question: arc.query, person, cands, abstracts: byId, token, signal: ctl.signal, onDelta: (d: string) => { if (live) setSt(s => ({ ...s, text: s.text + d })); } });
      })
      .then(out => { if (!live) return; if (out) { setWhy(arc.id, slot, out as WhyOut); setSt({ text: out.explanation, state: 'done' }); } else setSt({ text: '', state: 'failed' }); },
        () => { if (live) setSt({ text: '', state: 'failed' }); });
    return () => { live = false; ctl.abort(); };
  }, [can, arc?.id, id, keys.join('|'), !!abs, token]); // eslint-disable-line react-hooks/exhaustive-deps
  return saved ? { text: saved.explanation, out: saved, state: 'done', fresh } : { ...st, out: null, fresh };
}

export function PersonView({ id }: { id: string }) {
  const p = useProgramme(), q = useQuestion(), token = useQaToken(), online = useOnline();
  const [people, setPeople] = useState<Awaited<ReturnType<typeof loadPeople>> | null>(null);
  const [abs, setAbs] = useState<Record<string, string> | null>(null);
  const [posted, setPosted] = useState(false);
  useEffect(() => { loadPeople().then(setPeople, () => setPeople({})); }, []);
  const keys = useMemo(() => (p ? p.keys().filter(k => (rawOf(p, k)?.authors ?? []).includes(id)).sort((a, b) => (p.talk(a)?.start ?? 0) - (p.talk(b)?.start ?? 0)) : []), [p, id]);
  useEffect(() => {
    if (!p || !keys.length) return;
    let live = true;
    Promise.all(keys.map(k => abstractOf(p, k).then(a => [k, a ?? ''] as const, () => [k, ''] as const))).then(l => { if (live) setAbs(Object.fromEntries(l)); });
    return () => { live = false; };
  }, [p, keys.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const who = people?.[id];
  const affiliation = who ? [...new Set(who.affiliations.map(a => [a.institution, a.country].filter(Boolean).join(', ')))].join(' · ') : '';
  // the talks of this question first, so the reason speaks from the ones that brought them here
  const inArc = q ? keys.filter(k => q.arc.nodes.some(n => n.key === k)) : [];
  const ordered = [...inArc, ...keys.filter(k => !inArc.includes(k))];
  const why = usePersonWhy(q?.arc, id, who ? { name: who.name, affiliation } : null, ordered, abs);
  if (!p || !people) return <Loading label="Person" />;
  if (!who) return <Missing label="Person" />;
  const talkKey = why.out ? keys.find(k => Number(k.split(':')[1]) === why.out!.talk) : undefined;
  const show = why.state === 'streaming' || why.state === 'done';
  return (
    <Page label="Person" className="pb-0">
      <Back />
      <div className="rise flex flex-col gap-[8px]">
        {/* with no question yet there is nothing to be near (V12 P0-6) */}
        <Eyebrow>{!q ? 'People at CHI' : q.mode === 'topic' ? 'Near your topic' : 'Near your question'}</Eyebrow>
        <h1 className="t-title-paper [text-wrap:pretty]">{who.name}</h1>
        {affiliation && <p className="t-body text-v7-muted">{affiliation}</p>}
        <p className="t-fine text-v7-muted">{keys.length} talk{keys.length === 1 ? '' : 's'} at CHI</p>
      </div>
      {show && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-[8px]">
            <CardTitle>{q?.mode === 'topic' ? 'Why they’re near your topic' : 'Why they’re near your question'}</CardTitle>
            {why.text && <AiBadge live={why.state === 'streaming'} />}
          </div>
          <p className={why.state === 'streaming' ? 't-body min-h-[10em]' : 't-body'} aria-busy={why.state === 'streaming'}>
            {why.text ? <SteadyText text={why.text} run={why.fresh} />
              : <span role="status" aria-label="Writing why to meet them"><span className="why-skel w-full" /><span className="why-skel w-[88%]" /><span className="why-skel w-[60%]" /></span>}
          </p>
          {why.out && talkKey && (
            <>
              <p className={cx('t-body text-v7-muted', why.fresh && 'why-rise')}><Marked sentence={why.out.sentence} highlight={why.out.highlight} /></p>
              <p className={cx('t-fine text-v7-muted', why.fresh && 'why-rise')}>From “{p.talk(talkKey)?.title}”</p>
              <div className={cx('flex flex-col gap-[6px] rounded-[12px] bg-v7-app px-[12px] py-[10px]', why.fresh && 'why-rise')} style={why.fresh ? { animationDelay: '.12s' } : undefined}>
                <span className="t-eyebrow text-v7-muted">Ask them</span>
                <p className="t-body">{why.out.ask_them}</p>
                <GhostButton className="self-start" disabled={posted || !online || !token} onClick={async () => {
                  try { const r = await ask(token, talkKey, why.out!.ask_them); setV7(v => ({ asked: [...v.asked, r.id], askedOn: { ...v.askedOn, [r.id]: { talk: talkKey, text: why.out!.ask_them, at: Date.now() } } })); setPosted(true); toast('Question posted to their talk'); } catch { toast('Could not post. Try again.'); }
                }}>{posted ? '✓ Posted' : 'Post this question'}</GhostButton>
              </div>
            </>
          )}
        </Card>
      )}
      <Shelf title="At CHI" />
      <div>{keys.map(k => {
        const t = p.talk(k), role = (rawOf(p, k)?.authors ?? [])[0] === id ? 'First author' : 'Co-author';
        return <TalkItem key={k} k={k} kind={q ? kindIn(q.arc, q.wild, k) : undefined} why={[role, t?.session].filter(Boolean).join(' · ')} />;
      })}</div>
      <Credit />
    </Page>
  );
}
