// Talk, live, presenter, search and My CHI (Figma v7 16, 25–28, 30–34, 36). Real data only: the programme, the open
// question's Arc, the Q&A server (/api/qa, decision 007), Soniox interpreting (/api/soniox-key). Nothing here invents a
// line: where Figma shows words only an LLM could write (question themes, a "why" summary) the slot is left out.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Page, Card, Shelf, Empty, Eyebrow, Lead, Fine, Sheet, toast, useQuestion, useMyDay, isLive, TalkItem } from '../shell';
import { Back, GhostButton, PrimaryButton, LiveBadge, Tag, Field, type Kind } from '../ui';
import { useProgramme, abstractOf, longDay, DAYS, type Programme, type Talk } from '../programme';
import { kindIn, WHAT } from '../mixes';
import { useV7, setV7, toggleSaved, addToDay, removeFromDay } from '../state';
import { push, back } from '../nav';
import { useNow } from '../../clock.js';
import { useDevice, update, LANGUAGES } from '../../state/useDevice';
import { useOnline } from '../../data/offline';
import { loadAbstracts, loadDebut } from '../../data/load';
import { heardOf, toggleHeard, votedOf, addVoted, setQuery } from '../../arc/draft.js';
import { useQaToken, listQuestions, ask, vote, flag, remove, type Question } from '../../arc/qa';
import { closeQuestion, closeText } from '../../arc/talk.js';
import { questionOf } from '../../arc/topic.js';
import { TRIBES, TRIBE, tribeOfText } from '../../arc/tribes.js';
import { TRIBE_ICON } from '../../arc/tribeIcons';
import { createConversation } from '../../captions/captions.js';
import { useArcs } from '../../arc/store';
import { weekdayOf } from '../../explore/format';
import { venueClock } from '../../time.js';
import type { TribeId } from '../../engine';

const MAX_Q = 280;
const enc = encodeURIComponent;
const talkPath = (k: string) => `talk/${enc(k)}`;
const rawOf = (p: Programme, k: string) => p.schedule.index.papers.get(k) as { authors?: string[] } | undefined;

// ── Q&A (functions/qa.mjs): list sorted by “me too”, one vote per phone (the server has no un-vote), report, delete own ──
function useQA(key: string) {
  const token = useQaToken(), voted = votedOf(useDevice()) as Set<string>, online = useOnline();
  const [list, setList] = useState<Question[] | null>(null);
  const [error, setError] = useState(false);
  const reload = useCallback(() => {
    if (!token || !key) return;
    listQuestions(token, key).then(q => { if (!Array.isArray(q)) throw new Error('bad list'); setList(q); setError(false); }, () => setError(true));
  }, [token, key]);
  useEffect(() => { if (online) reload(); }, [reload, online]);
  const sorted = useMemo(() => list && [...list].sort((a, b) => b.votes - a.votes || a.createdAt - b.createdAt), [list]);
  const isVoted = (q: Question) => q.voted || voted.has(q.id);
  const fail = (e: unknown) => { toast((e as Error).message || "Couldn't reach the questions."); return false; };
  return {
    list: sorted, error, online, reload, isVoted, ready: !!token,
    meToo: async (q: Question) => {
      if (isVoted(q)) return true;
      try { await vote(token, q.id); update(s => addVoted(s, q.id)); reload(); return true; } catch (e) { return fail(e); }
    },
    post: async (text: string) => { try { const q = await ask(token, key, text); setV7(v => ({ asked: [...v.asked, q.id] })); reload(); return true; } catch (e) { return fail(e); } },
    // one tap is easy to make by mistake: both ask first (as the old Q&A)
    report: (q: Question) => { if (confirm('Report this question? Three reports hide it.')) flag(token, q.id).then(() => { toast('Reported. Three reports hide a question.'); reload(); }, fail); },
    del: (q: Question) => { if (confirm('Delete your question?')) remove(token, q.id).then(() => { toast('Your question was deleted.'); reload(); }, fail); },
  };
}
type QA = ReturnType<typeof useQA>;

function QuestionRow({ q, qa }: { q: Question; qa: QA }) {
  const [pop, setPop] = useState(0);
  const on = qa.isVoted(q);
  return (
    <li className="flex items-start gap-[8px] border-b border-v7-line py-[8px] last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="t-body break-words">{q.text}</p>
        {q.hidden && <p className="t-fine text-v7-muted">Hidden after reports. Only you can see it.</p>}
        {q.mine
          ? <button type="button" disabled={!qa.online} onClick={() => qa.del(q)} className="t-fine -ml-[6px] min-h-[44px] px-[6px] text-v7-muted underline">Delete</button>
          : <button type="button" disabled={!qa.online} onClick={() => qa.report(q)} className="t-fine -ml-[6px] min-h-[44px] px-[6px] text-v7-muted underline">Report</button>}
      </div>
      <button type="button" aria-pressed={on} disabled={!qa.online} aria-label={`Me too, ${q.votes} ${q.votes === 1 ? 'person' : 'people'}`}
        onClick={() => { if (!on) { setPop(n => n + 1); qa.meToo(q); } }}
        className={`t-label-small inline-flex min-h-[44px] min-w-[52px] shrink-0 items-center justify-center gap-[4px] rounded-full border px-[10px] ${on ? 'border-v7-accent bg-v7-accent text-v7-on-accent' : 'border-v7-line bg-v7-card text-v7-ink'}`}>
        <span key={pop} aria-hidden="true" className={pop ? 'v7-pop' : ''}>▲</span>{q.votes}
      </button>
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
  const shown = limit && !all ? qa.list.slice(0, limit) : qa.list;
  return (
    <>
      <ul className="flex flex-col">{shown.map(q => <QuestionRow key={q.id} q={q} qa={qa} />)}</ul>
      {limit && qa.list.length > limit && <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)} className="t-label-semibold min-h-[44px] self-start text-v7-accent">{all ? 'Fewer questions' : `All ${qa.list.length} questions ›`}</button>}
    </>
  );
}

const CardTitle = ({ children }: { children: React.ReactNode }) => <h2 className="t-eyebrow text-v7-muted">{children}</h2>;
const Loading = ({ label }: { label: string }) => <Page label={label}><Back /><p role="status" className="t-body text-v7-muted">Loading…</p></Page>;
const Missing = ({ label }: { label: string }) => <Page label={label}><Back /><p className="t-body">We couldn't find this talk in the CHI programme.</p></Page>;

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
  if (!p) return <Loading label="Talk" />;
  const t = p.talk(k);
  if (!t) return <Missing label="Talk" />;

  const kind = q ? kindIn(q.arc, q.wild, k) : undefined;
  const node = q?.arc.nodes.find(n => n.key === k);
  const live = isLive(t, now);
  const walk = day.walkTo(t);
  const inDay = v.day.includes(k), saved = v.saved.includes(k);
  const heard = (heardOf(dev) as Set<string>).has(k);
  const started = t.start != null && t.start <= now;
  const tribe = q?.arc.tribe;
  const similar = kind && q ? (q.mixes.find(m => m.kind === kind)?.keys ?? []).filter(x => x !== k && p.talk(x)?.day != null && p.talk(x)?.day === t.day).slice(0, 2) : [];
  const translate = () => (v.consent ? push(`${talkPath(k)}/translate`) : setAsking(true));

  return (
    <Page label="Talk">
      <Back />
      <div className="rise flex flex-col gap-[8px]">
        {(live || kind) && <div className="flex flex-wrap items-center gap-[8px]">
          {live && <span className="inline-flex items-center gap-[6px]"><LiveBadge /><span className="t-label-meta text-v7-live">{t.room}</span></span>}
          {kind && <Tag kind={kind} />}
        </div>}
        <h1 className="text-[24px] leading-[1.2] font-extrabold">{t.title}</h1>
        <p className="t-fine text-v7-muted">
          {[t.when, t.room, walk != null ? `${walk} min walk` : null].filter(Boolean).join(' · ')}
          {t.first && <> · First author {t.first}{isNew && <><span aria-hidden="true"> ✦</span><span className="sr-only"> (new to CHI)</span></>}</>}
        </p>
        {isNew && <p className="t-fine text-v7-muted"><span aria-hidden="true">✦ </span>New to CHI · no paper under this name in CHI 2023–2025</p>}
      </div>

      {live
        ? <PrimaryButton className="rise" onClick={() => push(`${talkPath(k)}/ask`)}>Ask during the talk</PrimaryButton>
        : <div className="rise flex flex-wrap gap-[8px]">
            <PrimaryButton size="small" aria-pressed={inDay} onClick={() => {
              if (inDay) { removeFromDay([k]); toast('Removed from your day', () => addToDay([k])); }
              else { addToDay([k]); toast('Added to your day', () => removeFromDay([k])); }
            }}><span key={String(inDay)} className="v7-pop">{inDay ? 'In your day ✓' : 'Add to my day'}</span></PrimaryButton>
            <GhostButton aria-pressed={saved} onClick={() => { toggleSaved(k); toast(saved ? 'Removed from Saved' : 'Saved to My CHI', () => toggleSaved(k)); }}>
              <span key={String(saved)} className="v7-pop">{saved ? 'Saved' : 'Save'}</span>
            </GhostButton>
          </div>}

      {kind && <Card><CardTitle>Why it's here</CardTitle><p className="t-body">{WHAT[kind]}</p></Card>}

      <Card>
        <CardTitle>From the abstract</CardTitle>
        {node?.evidence && <p className="t-body">“{node.evidence.sentence}”</p>}
        {abs === undefined ? <p className="t-body text-v7-muted">Loading…</p>
          : abs ? <details className="group">
              <summary className="t-label-semibold flex min-h-[44px] cursor-pointer list-none items-center text-v7-accent">
                <span className="group-open:hidden">Read the abstract ›</span><span className="hidden group-open:inline">Hide the abstract</span></summary>
              <p className="t-body text-v7-muted">{abs}</p>
            </details>
          : !node?.evidence && <p className="t-body text-v7-muted">{abs === null ? 'The abstract needs a connection.' : 'No abstract in the programme.'}</p>}
        {t.doi && <a href={t.doi} target="_blank" rel="noreferrer" className="t-label-semibold inline-flex min-h-[44px] items-center self-start text-v7-accent">Read the paper (ACM DL) ›</a>}
      </Card>

      <Card>
        <CardTitle>Questions for the authors{qa.list ? ` · ${qa.list.length}` : ''}</CardTitle>
        <QuestionList qa={qa} limit={3} />
        <GhostButton className="self-start" disabled={!qa.online} onClick={() => push(`${talkPath(k)}/ask`)}>Ask a question</GhostButton>
      </Card>

      <Card>
        <CardTitle>After the talk</CardTitle>
        {t.first && tribe && <p className="t-body">Want to talk to {t.first}? Show your shape at the front so you find each other.</p>}
        <div className="flex flex-wrap gap-[8px] pt-[2px]">
          {tribe && <GhostButton onClick={() => push(`${talkPath(k)}/find`)}>Find each other</GhostButton>}
          <GhostButton onClick={translate}>Talk with live translation</GhostButton>
          {started && <GhostButton aria-pressed={heard} onClick={() => update(s => toggleHeard(s, k))}>{heard ? 'Heard ✓' : 'I heard it'}</GhostButton>}
        </div>
      </Card>

      {similar.length > 0 && <><Shelf title="Similar, same day" />{similar.map(x => <TalkItem key={x} k={x} kind={kind} />)}</>}

      <div className="rise">
        <GhostButton onClick={() => { update(s => setQuery(s, questionOf(t.title) ?? t.title)); push('when'); }}>Make mixes from this talk</GhostButton>
      </div>
      <Fine className="rise">Programme data © ACM CHI 2026, licensed under CC BY-NC-SA 4.0.</Fine>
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
      <h1 className="rise text-[18px] leading-[1.3] font-bold">{t.title}</h1>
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
            if (await qa.meToo(close.question)) done(was ? 'You already said “me too” to that one.' : 'Added your “me too”. It moves up the list.');
          }}><span aria-hidden="true">▲</span>Me too, ask that</GhostButton>
        </div>
      )}
      {!qa.online && <p role="status" className="rise t-body text-v7-muted">Questions need a connection.</p>}
      <PrimaryButton className="rise" disabled={!text.trim() || busy || !qa.online || !qa.ready} onClick={post}>{busy ? 'Posting…' : 'Post question'}</PrimaryButton>
      <Fine className="rise">Public · No names · Questions with more “me too” go first. The author answers in the session.</Fine>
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
// shape colours are made for a dark screen; on a light tint the shape is drawn deeper (the tribe's name is written under it)
const deep = (c: string) => `color-mix(in oklab, ${c} 72%, #000)`;

export function FindEach({ k }: { k: string }) {
  const p = useProgramme(), q = useQuestion();
  useWakeLock();
  const t = p?.talk(k);
  const id = (q?.arc.tribe ?? (t ? tribeOfText(t.title) : null)) as TribeId | null;
  if (q === undefined || !p) return <Loading label="Find each other" />;
  if (!id) return <Page label="Find each other"><Back /><p className="t-body">Make a question first, so ARC knows your shape.</p></Page>;
  const tr = TRIBE[id];
  return (
    <Page label="Find each other" className="items-center justify-center text-center" bg={`color-mix(in oklab, ${tr.color} 30%, #fff)`}>
      <style>{`
        @keyframes v7-beacon { 0% { transform: scale(.85); opacity: .55; } 100% { transform: scale(1.45); opacity: 0; } }
        .v7 .v7-beacon { animation: v7-beacon 2.4s cubic-bezier(.22,1,.36,1) infinite; }
        @media (prefers-reduced-motion: reduce) { .v7 .v7-beacon { animation: none; opacity: 0; } }
      `}</style>
      <div aria-hidden="true" className="relative my-[24px] size-[210px]">
        <span className="v7-beacon absolute inset-0" style={shapeStyle(id, tr.color)} />
        <span className="absolute inset-0" style={shapeStyle(id, deep(tr.color))} />
      </div>
      <p className="rise t-label-semibold">{tr.name}</p>
      <h1 className="rise text-[24px] leading-[1.2] font-extrabold">Hold your phone up.</h1>
      <Lead className="rise max-w-[300px] text-v7-ink">The author sees the same shape on their screen. Walk toward it.</Lead>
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
        if (msg.error_code != null) { setNote(`Interpreting stopped (${msg.error_message ?? msg.error_code}).`); stop(); return; }
        if (run.current !== r) return;
        r.conv.update(msg);
        setView({ me: r.conv.view(mine), them: r.conv.view(theirs) });
        if (msg.finished) stop();
      };
      ws.onclose = () => { if (run.current === r) { setNote('The connection closed. Tap to talk again.'); stop(); } };
    } catch (err) {
      setNote(/denied|NotAllowed/i.test(String(err)) ? 'ARC needs the microphone to translate.' : "Live translation isn't available right now. Try again in a moment.");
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
      <section aria-label={`Their side, ${native(theirs)}`} className="flex flex-1 rotate-180 flex-col justify-end gap-[8px] bg-v7-app px-[22px] pt-[20px] pb-[max(env(safe-area-inset-top,0px),20px)]">
        <span className="t-eyebrow text-v7-muted">{native(theirs)}</span>
        {bubble(view.them, theirs, native(theirs))}
      </section>
      <div className="flex items-center justify-center gap-[8px] border-y border-v7-line px-[16px] py-[10px]">
        <GhostButton disabled={state === 'starting'} aria-pressed={state === 'on'} onClick={toggle}>{talkLabel}</GhostButton>
        <GhostButton onClick={close}>Close</GhostButton>
      </div>
      <section aria-label="Your side" className="flex flex-1 flex-col gap-[8px] px-[22px] pt-[20px] pb-[max(env(safe-area-inset-bottom,0px),20px)]">
        <span className="t-eyebrow text-v7-muted">{native(mine)}{state === 'on' ? ' · listening' : ''}</span>
        {bubble(view.me, mine, 'Tap to talk. Your words appear in their language.')}
        <div className="mt-auto flex flex-wrap items-center gap-[4px] pt-[12px]">
          <button type="button" onClick={() => setPicking('mine')} aria-label={`Your language: ${native(mine)}`} className="t-label-semibold min-h-[44px] rounded-full border border-v7-line px-[12px]">{native(mine)} ▾</button>
          <span aria-hidden="true">⇄</span>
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

// ── 36 Presenting: the questions people asked about your paper, most “me too” first ──
export function Presenting({ paper }: { paper: string }) {
  const p = useProgramme(), qa = useQA(paper);
  if (!p) return <Loading label="Your talk" />;
  const t = p.talk(paper);
  if (!t) return <Missing label="Your talk" />;
  const n = qa.list?.length;
  return (
    <Page label="Your talk" tabs="mychi">
      <Back />
      <div className="rise flex flex-col gap-[6px]">
        <Eyebrow style={{ color: 'var(--v7-agree)' }}>{["You're presenting", t.when, t.room].filter(Boolean).join(' · ')}</Eyebrow>
        <h1 className="text-[24px] leading-[1.2] font-extrabold">{n == null ? 'Questions' : `${n} ${n === 1 ? 'question' : 'questions'}`}</h1>
        <p className="t-body-small">{t.title}</p>
        <Lead>Questions with more “me too” go first.</Lead>
      </div>
      <Card><QuestionList qa={qa} /></Card>
    </Page>
  );
}

// ── 25 / 26 Search: titles and first authors at once, then every abstract (one file per day, loaded once) ──
let everyAbstract: Promise<Record<string, string>> | null = null;
const abstracts = () => (everyAbstract ??= Promise.all([...DAYS, 'unscheduled'].map(d => loadAbstracts(d))).then(l => Object.assign({}, ...l)).catch(e => { everyAbstract = null; throw e; }));
const SHOWN = 60;
let tribeIndex: Map<string, string | null> | null = null; // talk key → tribe by its title, worked out once

export function Search() {
  const p = useProgramme(), q = useQuestion();
  const [text, setText] = useState('');
  const [s, setS] = useState('');
  const [abs, setAbs] = useState<Record<string, string> | 'loading' | 'failed' | null>(null);
  const [tribe, setTribe] = useState<string | null>(null);
  useEffect(() => { const t = setTimeout(() => setS(text.trim().toLowerCase()), 200); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    if (!s || (abs && abs !== 'failed')) return;
    setAbs('loading');
    abstracts().then(a => setAbs(a), () => setAbs('failed'));
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const index = useMemo(() => p ? p.keys().map(k => { const t = p.talk(k)!; return { k, hay: `${t.title} ${t.first ?? ''}`.toLowerCase() }; }) : [], [p]);
  const hits = useMemo(() => {
    if (!s) return { top: [] as string[], more: [] as string[] };
    const top = index.filter(x => x.hay.includes(s)).map(x => x.k);
    const seen = new Set(top);
    const more = abs && typeof abs === 'object' ? index.filter(x => !seen.has(x.k) && abs[x.k]?.toLowerCase().includes(s)).map(x => x.k) : [];
    return { top, more };
  }, [s, index, abs]);
  const tribeTalks = useMemo(() => {
    if (!tribe || !p) return [];
    tribeIndex ??= new Map(p.keys().map(k => [k, tribeOfText(p.talk(k)!.title)]));
    return [...tribeIndex].filter(([, id]) => id === tribe).map(([k]) => k);
  }, [tribe, p]);
  const kind = (k: string): Kind | undefined => (q ? kindIn(q.arc, q.wild, k) : undefined);
  const list = (keys: string[]) => keys.slice(0, SHOWN).map(k => <TalkItem key={k} k={k} kind={kind(k)} />);
  const all = [...hits.top, ...hits.more];
  return (
    <Page label="Search" tabs="search">
      <h1 className="rise t-title-page">Search</h1>
      <div className="rise flex flex-col gap-[6px]">
        <span aria-hidden="true" className="t-eyebrow text-v7-muted">Title, author or abstract</span>
        <Field label="Title, author or abstract" value={text} onChange={setText} placeholder="Try “trust” or “Moreno”" />
      </div>
      {!p ? <p role="status" className="t-body text-v7-muted">Loading…</p> : s ? (
        <>
          <p role="status" className="t-fine text-v7-muted">
            {abs === 'loading' ? `${hits.top.length} in titles and authors · searching abstracts…`
              : abs === 'failed' ? `${hits.top.length} in titles and authors · abstracts need a connection`
              : all.length ? `${all.length} ${all.length === 1 ? 'talk' : 'talks'}${all.length > SHOWN ? `, first ${SHOWN} shown` : ''}` : ''}
          </p>
          {all.length ? <div>{list(all)}</div> : abs !== 'loading' && <Empty>No talks match “{text.trim()}”.</Empty>}
        </>
      ) : (
        <>
          <Empty>Search every CHI talk, including abstracts.</Empty>
          <Shelf title="Browse neighbourhoods" />
          <ul aria-label="Neighbourhoods" tabIndex={0} className="rise -mx-[18px] flex gap-[10px] overflow-x-auto px-[18px] pb-[4px] [scrollbar-width:none]">
            {TRIBES.map(tr => (
              <li key={tr.id} className="shrink-0">
                <button type="button" aria-pressed={tribe === tr.id} onClick={() => setTribe(tribe === tr.id ? null : tr.id)}
                  className={`flex h-[104px] w-[124px] flex-col justify-between rounded-[14px] p-[12px] text-left text-v7-ink ${tribe === tr.id ? 'outline-[3px] outline-offset-2 outline-v7-ink' : ''}`} style={{ background: tr.color }}>
                  <span aria-hidden="true" className="size-[26px]" style={shapeStyle(tr.id as TribeId, deep(tr.color))} />
                  <span className="t-label-small">{tr.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {tribe && <>
            <Shelf title={`${TRIBE[tribe].name} · ${tribeTalks.length} talks`} />
            <Fine className="rise">Talks whose title uses this neighbourhood's words.</Fine>
            <div>{list(tribeTalks)}</div>
          </>}
        </>
      )}
    </Page>
  );
}

// ── 27 / 28 My CHI: your talk, your day in order with the walks between, Saved, and questions friends sent ──
export function MyChi() {
  const p = useProgramme(), q = useQuestion(), v = useV7(), arcs = useArcs();
  const { list, next, live, now } = useMyDay(p);
  const kind = (k: string): Kind | undefined => (q ? kindIn(q.arc, q.wild, k) : undefined);
  const mine = v.presenting && p ? p.talk(v.presenting) : null;
  const friends = (arcs ?? []).filter(a => v.friends.includes(a.id) && a.source === 'received');
  const days = new Set(list.map(t => t.day)).size;
  return (
    <Page label="My CHI" tabs="mychi">
      <h1 className="rise t-title-page">My CHI</h1>
      {p && <Eyebrow className="rise">Now {weekdayOf(now, p.tz)} {venueClock(now, p.tz)}</Eyebrow>}
      {mine && (
        <Card onClick={() => push(`present/${enc(mine.key)}`)}>
          <Eyebrow style={{ color: 'var(--v7-agree)' }}>{["You're presenting", mine.when, mine.room].filter(Boolean).join(' · ')}</Eyebrow>
          <span className="t-title-row">{mine.title}</span>
          <span className="t-label-semibold text-v7-accent">Questions from attendees ›</span>
        </Card>
      )}
      <Shelf title="Your day" />
      {!p ? <p role="status" className="t-body text-v7-muted">Loading…</p>
        : !list.length ? <Empty>Nothing here yet. Open a mix and tap “Add to my day”. ARC will tell you what's next and how far to walk.</Empty>
        : <div>{list.map((t, i) => <DayRow key={t.key} t={t} before={list[i - 1]} p={p} showDay={days > 1}
            tag={t.key === next?.key ? (live ? 'Live now' : 'Up next') : t.end! <= now ? 'Over' : null} kind={kind(t.key)} />)}</div>}
      <Shelf title="Saved" />
      {v.saved.length ? <div>{v.saved.map(k => <TalkItem key={k} k={k} kind={kind(k)} />)}</div>
        : <Empty>Tap ♡ on any talk to keep it, even if it isn't in a mix.</Empty>}
      {friends.length > 0 && <>
        <Shelf title="From friends" />
        {friends.map(a => (
          <Card key={a.id} onClick={() => push(`q/${enc(a.id)}`)}>
            <span className="t-title-row">{a.query}</span>
            <span className="t-fine text-v7-muted">{a.nodes.length} talks · shared with you</span>
          </Card>
        ))}
      </>}
    </Page>
  );
}

function DayRow({ t, before, p, showDay, tag, kind }: { t: Talk; before?: Talk; p: Programme; showDay: boolean; tag: string | null; kind?: Kind }) {
  const sameDay = before && before.day === t.day;
  const walk = sameDay ? p.walk(before.roomKey, t.roomKey) : null;
  const overlap = sameDay && t.start! < before.end!;
  return (
    <>
      {showDay && !sameDay && t.day && <h3 className="rise t-label-small pt-[10px] text-v7-muted">{longDay(t.day)}</h3>}
      {sameDay && (walk != null || overlap) && (
        <p className="rise t-fine border-l-2 border-v7-line py-[6px] pl-[12px] text-v7-muted">
          {[walk != null && `${walk} min walk to ${t.room}`, overlap && '⚠ overlaps the talk before'].filter(Boolean).join(' · ')}
        </p>
      )}
      {tag && <span className={`rise t-eyebrow block pt-[8px] ${tag === 'Live now' ? 'text-v7-live' : tag === 'Up next' ? 'text-v7-accent' : 'text-v7-muted'}`}>{tag}</span>}
      <TalkItem k={t.key} kind={kind} />
    </>
  );
}
