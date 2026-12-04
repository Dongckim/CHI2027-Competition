// Start flow (01–11): welcome, the CHI tour, the question (or a paper), days and kinds, building, the neighbourhood.
// Logic ported from the old screens (screens/arc/Ask, Paper, When, Building): the same draft (arc/draft.js), engine and store.
import { useEffect, useMemo, useRef, useState } from 'react';
import { update, useDevice, currentState } from '../../state/useDevice';
import { arcOf, setQuery, QUERY_MAX, setPaperStart, setWhen, toggleWhat, buildOptions, whenDays, walkOf } from '../../arc/draft.js';
import { engine, topicHelp, type Arc } from '../../engine';
import type { Theme } from '../../engine/types';
import { isTopic, topicOf, questionOf } from '../../arc/topic.js';
import { fold, sameName, findAuthors, type Author } from '../../arc/authors.js';
import { TRIBE } from '../../arc/tribes.js';
import { TRIBE_ICON } from '../../arc/tribeIcons';
import { warm, useWarm, useWarmRatio } from '../../arc/live';
import { loadArcs, saveArc, useArcs } from '../../arc/store';
import { loadSchedule, loadPeople } from '../../data/load';
import { Page, Eyebrow, Lead, Fine, Card, CountUp, Credit, BottomAction, toast, sameArc, AlreadyHave } from '../shell';
import { PrimaryButton, SecondaryButton, PillButton, Back, Chip, Field, Option, Glyph } from '../ui';
import { push, replace, back, tab } from '../nav';
import { setV7, setCurrent, setWild, setThemes, setAlso, useV7, v7Of, makePath } from '../state';
import { useProgramme, chiTalks, DAYS, shortDay } from '../programme';

const BIG = 'text-[30px] leading-[1.12] font-bold tracking-[-0.01em]'; // prototype .t-big
const MID = 't-title-page'; // one page-title size everywhere (was prototype .t-mid 25 px)
const hasWords = (q: string) => /[\p{L}\p{N}]/u.test(q);
// any letter outside the Latin script (한국어, 日本語, …), even beside "AI": ARC reads the programme in English (V12 P2-2, V13)
const notLatin = (q: string) => /(?=\p{L})\P{Script=Latin}/u.test(q);
const ENGLISH = 'ARC reads talks in English. Try your question in English.';
const welcomed = () => setV7(() => ({ welcomed: true }));

// Prototype keyframes not in v7.css (hero lines, step dots, the neighbourhood stamp). All still under reduced motion.
const CSS = `
.v7 .s7-ln{display:block;animation:v7-rise .7s var(--out) both}.v7 .s7-ln+.s7-ln{animation-delay:.16s}
.v7 .s7-dot{width:16px;height:16px;flex:none;border-radius:50%;border:2px solid var(--v7-line);display:grid;place-items:center;transition:background-color .3s,border-color .3s}
.v7 .s7-dot svg{transform:scale(0);transition:transform .4s var(--out)}
.v7 .s7-doing .s7-dot{border-color:var(--v7-accent);border-top-color:transparent;animation:v7-spin .8s linear infinite}
.v7 .s7-done .s7-dot{background:var(--v7-accent);border-color:var(--v7-accent)}.v7 .s7-done .s7-dot svg{transform:scale(1)}
.v7 .nh-stage{position:relative;width:100%;max-width:354px;height:230px}.v7 .nh-stage>*{position:absolute;left:50%;top:50%}
.v7 .nh-wave{width:204px;height:204px;margin:-102px 0 0 -102px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--tribe-soft);opacity:0;animation:nhwave 3.4s cubic-bezier(.2,.6,.35,1) 1.7s infinite}
.v7 .nh-wave.w2{animation-delay:3.4s}
.v7 .nh-core{width:150px;height:150px;margin:-75px 0 0 -75px;border-radius:50%;display:grid;place-items:center}.v7 .nh-core>*{grid-area:1/1}
.v7 .nh-disc{width:150px;height:150px;border-radius:50%;background:var(--tribe-disc);animation:v7-ringin .6s var(--out) both .05s,nhsquash .55s var(--out) .78s,v7-breathe 5s ease-in-out 2.4s infinite}
.v7 .nh-shock{width:150px;height:150px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--tribe);opacity:0;animation:nhshock .85s var(--out) .78s}
.v7 .nh-bits{width:0;height:0;position:relative}
.v7 .nh-bit{position:absolute;left:0;top:0;transform:translate(-50%,-50%);opacity:0;animation:nhbit 1s var(--out) .8s}
.v7 .nh-shape{animation:nhstamp .78s both .22s}
@keyframes nhwave{0%{opacity:.9;transform:scale(.74)}100%{opacity:0;transform:scale(1.5)}}
@keyframes nhstamp{0%{opacity:0;transform:translateY(-26px) scale(2.3);animation-timing-function:cubic-bezier(.55,0,.85,.35)}10%{opacity:1}72%{transform:scale(.86);animation-timing-function:cubic-bezier(.22,1,.36,1)}86%{transform:scale(1.07)}100%{opacity:1;transform:none}}
@keyframes nhsquash{30%{transform:scale(.92)}70%{transform:scale(1.04)}}
@keyframes nhshock{0%{opacity:.75;transform:scale(1)}100%{opacity:0;transform:scale(1.8)}}
@keyframes nhbit{0%{opacity:0;transform:translate(-50%,-50%) rotate(var(--a)) translateX(46px) rotate(calc(-1 * var(--a))) scale(.3)}15%{opacity:1}55%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) rotate(var(--a)) translateX(var(--r)) rotate(calc(-1 * var(--a) + var(--rot))) scale(1)}}
@media (prefers-reduced-motion: reduce){.v7 .s7-ln,.v7 .s7-doing .s7-dot,.v7 .nh-wave,.v7 .nh-disc,.v7 .nh-shock,.v7 .nh-bit,.v7 .nh-shape{animation:none}.v7 .nh-bit{display:none}}
`;
const Style = () => <style>{CSS}</style>;

// ── 01 Welcome ──
export function Welcome() {
  // no engine download here: someone who only reads Welcome, browses or opens a link gets 0 MB of model; Ask (a question
  // is coming), the author's paper and Building start it (V13 PR B; it was 27 MB before the first tap)
  const go = (path: string) => { welcomed(); push(path); };
  return (
    <Page label="Welcome" className="pb-[max(var(--safe-bottom),16px)]">
      <Style />
      <div className="flex flex-1 flex-col items-center justify-center gap-[16px] pb-[48px] text-center">
        <Eyebrow className="rise">CHI 2027</Eyebrow>
        <div className="flex flex-col items-center gap-[12px]">
          <h1 className="text-[36px] leading-[1.12] font-bold tracking-[-0.01em]"><span className="s7-ln">Bring one question.</span><span className="s7-ln">Leave with the talks and people that matter to it.</span></h1>
          <Lead className="rise">ARC reads every CHI talk<br />and makes mixes for your week.</Lead>
        </div>
      </div>
      <div className="flex flex-col items-center gap-[12px]">
        <PrimaryButton className="rise" onClick={() => go('ask')}>Get started</PrimaryButton>
        <SecondaryButton className="rise" onClick={() => go('find')}>I have a paper at CHI</SecondaryButton>
        {/* no question needed to look around: Search, with the neighbourhoods under it (V13 fresh judge) */}
        <div className="rise flex flex-wrap justify-center gap-[8px]">
          <PillButton onClick={() => go('tour')}>Two short guides</PillButton>
          <PillButton onClick={() => { welcomed(); tab('search'); }}>Browse the programme</PillButton>
        </div>
      </div>
      <Credit />
    </Page>
  );
}

// ── Authors of the programme (06, and a name typed on 05), matched on this phone only ──
type RawPaper = { key: string; title: string; authors: string[] };
let authorsOnce: Promise<Author[]> | null = null;
const authorsOf = () => (authorsOnce ??= Promise.all([loadSchedule(), loadPeople()]).then(([s, people]) => {
  const byPerson = new Map<string, string[]>();
  for (const p of s.index.papers.values() as Iterable<RawPaper>) for (const k of p.authors) (byPerson.get(k) ?? byPerson.set(k, []).get(k)!).push(p.key);
  return [...byPerson].filter(([k]) => people[k]?.name).map(([k, papers]) => ({ key: k, name: people[k].name, institution: people[k].affiliations[0]?.institution ?? '', papers }));
}).catch(e => { authorsOnce = null; throw e; }));
function useAuthors(want = true) {
  const [list, setList] = useState<Author[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (want && !list) authorsOf().then(setList, () => setFailed(true)); }, [want, list]);
  return { list, failed };
}
// The author picked on 06/07, so 08 can leave out all of their talks (08's route carries only the paper).
// shortcut: lost on a reload of 08 (then only that paper is left out); put the person in the route if that matters.
// kept in the tab's session so a reload of 08 still knows every paper of theirs (it kept only the one paper)
let pickedAuthor: Author | null = (() => { try { return JSON.parse(sessionStorage.getItem('arc.pickedAuthor') ?? 'null'); } catch { return null; } })();
const pick = (a: Author) => { pickedAuthor = a; try { sessionStorage.setItem('arc.pickedAuthor', JSON.stringify(a)); } catch { /* private mode */ } };
const openAuthor = (a: Author) => { pick(a); push(a.papers.length === 1 ? `confirm/${encodeURIComponent(a.papers[0])}` : `papers/${encodeURIComponent(a.key)}`); };
const paperCount = (n: number) => `${n} paper${n === 1 ? '' : 's'} at CHI`;

// ── 05 / 05b / 05c Ask ──
// examples that come out full on the deployed engine (12/04, arc2027.com): Accessibility ~103 talks, Privacy ~135, and a why
// question with all four mixes (1 · 2 · 4 · 3); a how/why question, not Does X increase Y (사용자 12/04 「how 질문으로 … 때깔 좋은거로」)
const EXAMPLES = ['Accessibility', 'Privacy', 'Why do people over-rely on AI recommendations?'];
type Help = { topic: string; count: number; questions: string[] };
// 05b: the topic's talk count and up to three of the engine's questions whose Arc is not empty (old 07b, one at a time).
async function helpFor(topic: string, live: () => boolean): Promise<Help | null> {
  const m = await topicHelp();
  const { count, questions } = await m.topicQuestions(topic);
  const out: string[] = [];
  for (const q of questions.slice(0, 8)) {
    if (out.length === 3 || !live()) break;
    await new Promise(r => setTimeout(r)); // typing stays smooth
    if ((await m.questionArc(q.text)).nodes.length) out.push(q.text);
  }
  return live() ? { topic, count, questions: out } : null;
}

export function Ask() {
  const { draft } = arcOf(useDevice());
  const q = draft.query as string, d = q.trim();
  useEffect(() => { warm().catch(() => {}); setV7(v => (v.fromPaper ? { fromPaper: null } : {})); }, []); // a typed question is not from your paper
  const topic = d && isTopic(d) && topicOf(d) ? (topicOf(d) as string) : null;
  const [help, setHelp] = useState<Help | null>(null);
  useEffect(() => { // half a second after typing stops
    if (!topic) { setHelp(null); return; }
    let live = true;
    const t = setTimeout(() => helpFor(topic, () => live).then(h => { if (h) setHelp(h); }, () => {}), 500);
    return () => { live = false; clearTimeout(t); };
  }, [topic]);
  const shown = help && help.topic === topic ? help : null;
  // how much of CHI the words reach, before building (user 12/02 「Chicago bears … 빈 페이지 말고 … 다시 입력해라」): none → can't go
  // on, a few or off-topic → asked to rephrase but allowed. The engine's own count and warning; the mock gives neither.
  const [reach, setReach] = useState<{ text: string; matching?: number; offTopic?: boolean } | null>(null);
  useEffect(() => {
    if (!hasWords(d)) return;
    let live = true;
    const t = setTimeout(() => engine.tribeOf(d).then(r => { if (live) setReach({ text: d, matching: r.matching, offTopic: r.offTopic }); }, () => {}), 600);
    return () => { live = false; clearTimeout(t); };
  }, [d]);
  const r = reach?.text === d ? reach : null;
  const none = r?.matching === 0;
  const few = !none && r != null && (r.offTopic || (r.matching != null && r.matching < FEW));
  // a CHI author's name typed here offers the paper flow: the engine would read the name as a question (old 07)
  const { list: authors } = useAuthors(fold(d).length >= 2);
  const named = useMemo(() => {
    if (!authors || !hasWords(d) || /\?/.test(d)) return [] as Author[];
    const exact = sameName(d, authors) as Author[];
    if (exact.length || fold(d).length < 2) return exact;
    const f = findAuthors(d, authors, 3);
    return f.hits.length === 1 && !f.more ? f.hits : [];
  }, [authors, d]);
  const ready = hasWords(d);
  const set = (text: string) => update(s => setQuery(s, text.replace(/\n/g, ' ')));
  const asTopic = topic && !named.length ? topic : null; // a name is not a topic: the paper option above is the offer
  // the same words as a question you already have: say so instead of making a second ARC
  const arcs = useArcs();
  const [dup, setDup] = useState<Arc | null>(null);
  const next = () => { if (!ready || none) return; const same = sameArc(arcs, asTopic ?? d); if (same) { setDup(same); return; } if (asTopic) set(asTopic); push(makePath()); };
  const label = !ready || !asTopic ? 'Next' : `Explore “${asTopic.length > 24 ? `${asTopic.slice(0, 22)}…` : asTopic}”`;

  return (
    <Page label="Ask" className="pb-0">
      <div className="rise"><Back onClick={() => back('welcome')} /></div>
      <div className="rise flex flex-col gap-[10px] pt-[12px]">
        <h1 className={MID}>What do you want to explore at CHI?</h1>
        <Lead>A word or a question. Both work.</Lead>
      </div>
      <div className="rise flex flex-col gap-[6px]">
        <Eyebrow>Topic or question</Eyebrow>
        <Field multi landing label="Topic or question" value={q} onChange={set} placeholder="A word, or a how or why question" onEnter={next} />
        {/* the field keeps 200 characters (the AI note's limit): say so when it is full, rather than cut the rest silently (V12 P2-1) */}
        {q.length >= QUERY_MAX && <p role="status" className="t-fine text-v7-muted">Keep it under 200 characters for the AI note.</p>}
        {ready && notLatin(d) && <p role="status" className="t-fine text-v7-muted">{ENGLISH}</p>}
        {/* always under the field, not only on the first question (V12 P1-3) */}
        <Fine>Your question and the matched public abstracts are sent to Claude to explain matches. Not stored.</Fine>
      </div>
      <div aria-live="polite" className="flex flex-col gap-[8px]">
        {named.length > 0 && (
          <Option title={`Start from ${named[0].name}’s paper`}
            sub={named.length === 1 ? [named[0].institution, paperCount(named[0].papers.length)].filter(Boolean).join(' · ') : `${named.length} authors at CHI have this name`}
            onClick={() => (named.length === 1 ? openAuthor(named[0]) : push('find'))} />
        )}
        {!d ? (
          <div className="flex flex-wrap gap-[8px]">
            {EXAMPLES.map(x => <Chip key={x} selected={false} onClick={() => set(x)}>{x}</Chip>)}
          </div>
        ) : topic && !named.length ? (
          <Card className="gap-[8px] px-[14px] pt-[12px] pb-[10px]">
            <Eyebrow>Explore a topic</Eyebrow>
            <button type="button" onClick={next} disabled={none} className="flex w-full flex-col disabled:opacity-60 items-start gap-[4px] rounded-[12px] border border-v7-line bg-v7-card px-[14px] py-[12px] text-left">
              <Glyph kind="theme" size={16} />
              <span className="t-body font-semibold">“{topic}”</span>
              {shown && shown.count > 0 && <span className="t-fine text-v7-muted">About {shown.count.toLocaleString('en')} talks, grouped into themes</span>}
            </button>
            {shown && shown.questions.length > 0 && <>
              <Eyebrow className="pt-[4px]">Or ask a question</Eyebrow>
              {shown.questions.map(x => <Option key={x} title={x} onClick={() => set(x)} />)}
            </>}
          </Card>
        ) : null}
        {(none || few) && !named.length && (
          <div role="status" className="flex flex-col gap-[2px] rounded-[12px] border-2 border-v7-accent px-[14px] py-[10px]" style={{ background: 'color-mix(in srgb, var(--v7-accent) 7%, var(--v7-card))' }}>
            <span className="t-body font-semibold">{none ? 'Nothing at CHI matches this' : 'Only a few CHI talks match this'}</span>
            <span className="t-body-small text-v7-muted">{none ? 'Try another word, or a question about people and technology.' : 'Try a broader word, or a ‘how’ or ‘why’ question.'}</span>
          </div>
        )}
      </div>
      <BottomAction>
        <PrimaryButton disabled={!ready || none} why={none ? 'Change the words to continue' : q.trim() ? 'Add a word. ARC can’t search emoji or symbols alone.' : 'Type a word or question to continue'} onClick={next}>{label}</PrimaryButton>
        <SecondaryButton onClick={() => push('find')}>I have a paper at CHI</SecondaryButton>
      </BottomAction>
      <AlreadyHave arc={dup} onClose={() => setDup(null)} other="Change the words" />
    </Page>
  );
}

// ── 06 / 06b Find your paper ──
// papers by title, for an author whose name does not match the programme's spelling (designer v8 25)
let titlesOnce: Promise<{ key: string; title: string }[]> | null = null;
const titlesOf = () => (titlesOnce ??= loadSchedule().then(s => [...(s.index.papers.values() as Iterable<RawPaper>)].map(p => ({ key: p.key, title: p.title }))).catch(e => { titlesOnce = null; throw e; }));
export function FindPaper() {
  const [typed, setTyped] = useState('');
  const [byTitle, setByTitle] = useState(false);
  const { list, failed } = useAuthors();
  const found = useMemo(() => (list ? findAuthors(typed, list) : { hits: [] as Author[], more: 0 }), [typed, list]);
  const [titles, setTitles] = useState<{ key: string; title: string }[] | null>(null);
  useEffect(() => { if (byTitle && !titles) titlesOf().then(setTitles, () => setTitles([])); }, [byTitle, titles]);
  const p = useProgramme();
  const words = (fold(typed) as string[]).filter((w: string) => w.length > 1);
  const papers = byTitle && titles && words.length ? titles.filter(t => { const f = (fold(t.title) as string[]).join(' '); return words.every((w: string) => f.includes(w)); }).filter(t => p?.talk(t.key)).slice(0, 8) : [];
  const enough = fold(typed).join('').length >= 2;
  return (
    <Page label="Find your paper">
      <div className="rise"><Back /></div>
      <div className="rise flex flex-col gap-[8px] pt-[8px]">
        <h1 className={MID}>Find your paper</h1>
        <Lead>{byTitle ? 'Type a few words of your paper’s title.' : 'Type your name as it appears on your paper.'}</Lead>
      </div>
      <div className="rise flex flex-col gap-[6px]">
        <Eyebrow>{byTitle ? 'Paper title' : 'Your name'}</Eyebrow>
        <Field label={byTitle ? 'Paper title' : 'Your name'} value={typed} onChange={setTyped} placeholder={byTitle ? 'Words from your title' : 'Your name as on your paper'} autoFocus />
      </div>
      <div aria-live="polite" className="flex flex-col gap-[8px]">
        {byTitle ? (
          !enough ? null
          : !titles ? <p className="t-body text-v7-muted">Loading the programme…</p>
          : !papers.length ? <p className="t-body text-v7-muted">No CHI paper with these words in its title.</p>
          : papers.map(t => <Option key={t.key} title={t.title} sub={presentLine(p?.talk(t.key) ?? null) ?? ''} onClick={() => push(`confirm/${encodeURIComponent(t.key)}`)} />)
        ) : failed ? <p className="t-body text-v7-muted">Could not load the programme. Connect to the internet once and try again.</p>
          : !enough ? null
          : !list ? <p className="t-body text-v7-muted">Loading the programme…</p>
          : !found.hits.length ? (
            // two clear ways on, not one small link at the end of the sentence (designer v8 25: 「문장 아래에 버튼 두 개를 따로 두기」)
            <div className="flex flex-col gap-[8px]">
              <p className="t-body m-0 text-v7-muted">No author named “{typed.trim()}” at CHI.</p>
              <SecondaryButton onClick={() => { setByTitle(true); setTyped(''); }}>Search by paper title</SecondaryButton>
              <SecondaryButton onClick={() => replace('ask', 'push')}>Start from a question</SecondaryButton>
            </div>
          ) : <>
            {found.hits.map(a => <Option key={a.key} title={a.name} sub={[a.institution, paperCount(a.papers.length)].filter(Boolean).join(' · ')} onClick={() => openAuthor(a)} />)}
            {found.more > 0 && <Fine>{found.more} more · type more of your name</Fine>}
          </>}
        {byTitle && <div><button type="button" onClick={() => { setByTitle(false); setTyped(''); }} className="t-label-semibold min-h-[44px] text-v7-accent">Search by name instead</button></div>}
      </div>
      <Fine className="rise">ARC searches the CHI programme on this phone. {byTitle ? 'What you type' : 'Your name'} isn't sent anywhere.</Fine>
    </Page>
  );
}

const presentLine = (t: { when: string; room: string; start: number | null } | null) => (t && t.start != null ? ['Talk', `${t.when}${t.room ? ` · ${t.room}` : ''}`].join(' · ') : null);

// ── 07 Which paper? ──
export function Papers({ person }: { person: string }) {
  const { list, failed } = useAuthors();
  const p = useProgramme();
  const a = list?.find(x => x.key === person) ?? null;
  const [sel, setSel] = useState<string | null>(null);
  const chosen = sel ?? a?.papers[0] ?? null;
  return (
    <Page label="Which paper" className="pb-0">
      <div className="rise"><Back /></div>
      {failed ? <Lead>Could not load the programme. Connect to the internet once and try again.</Lead>
        : !list ? <Lead>Loading the programme…</Lead>
        : !a ? <><Lead>This author is not in the programme.</Lead><SecondaryButton onClick={() => replace('find', 'pop')}>Search again</SecondaryButton></>
        : <>
          <div className="rise flex flex-col gap-[8px] pt-[8px]">
            <h1 className={MID}>Which paper?</h1>
            <Lead>{a.name} has {a.papers.length} paper{a.papers.length === 1 ? '' : 's'} at CHI.</Lead>
          </div>
          <div role="radiogroup" aria-label="Your papers" className="flex flex-col gap-[8px]">
            {a.papers.map(k => {
              const t = p?.talk(k), on = k === chosen;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setSel(k)}
                  className={`rise flex w-full flex-col gap-[4px] rounded-[12px] bg-v7-card px-[14px] py-[12px] text-left ${on ? 'border-2 border-v7-accent' : 'border border-v7-line'}`}>
                  <span className="t-title-row">{t?.title ?? '…'}</span>
                  {presentLine(t ?? null) && <span className="t-fine text-v7-muted">{presentLine(t ?? null)}</span>}
                </button>
              );
            })}
          </div>
          <BottomAction><PrimaryButton disabled={!chosen} onClick={() => { pick(a); push(`confirm/${encodeURIComponent(chosen!)}`); }}>Continue</PrimaryButton></BottomAction>
        </>}
    </Page>
  );
}

// ── 08 Your paper: questions from its abstract (engine.paperQuestions), editable ──
export function ConfirmPaper({ paper }: { paper: string }) {
  const p = useProgramme();
  const t = p?.talk(paper) ?? null;
  const [qs, setQs] = useState<string[] | null>(null);
  const [text, setText] = useState('');
  const [slow, setSlow] = useState(false);
  const own = useRef(false); // "Write my own question" was pressed: a late answer from the engine must not overwrite it
  const warmState = useWarm(), ratio = useWarmRatio();
  useEffect(() => {
    if (!t) return;
    let live = true;
    const fallback = [questionOf(t.title) ?? t.title];
    void warm().catch(() => {}); // so the loading card can show the one-time download
    const slowT = setTimeout(() => { if (live) setSlow(true); }, 15000);
    engine.paperQuestions(paper).then(list => list.slice(0, 3), () => fallback).then(list => {
      if (!live || own.current) return;
      const l = list.length ? list : fallback;
      setQs(l); setText(l[0]);
    });
    return () => { live = false; clearTimeout(slowT); };
  }, [paper, !!t]); // eslint-disable-line react-hooks/exhaustive-deps
  const next = () => {
    const q = text.trim();
    if (!q) return;
    const mine = pickedAuthor?.papers.includes(paper) ? pickedAuthor.papers : [paper];
    update(s => setPaperStart(s, q, mine));
    // only the paper picked here goes into the day as "Your talk"; the author's other papers wait in After CHI with + Add
    // (사용자 12/03 「07r에서 고른 논문만 My CHI에 자동 추가 … 다른 논문은 After CHI에 "Your other papers (N)" … 자동 추가 X」)
    setV7(v => ({ presenting: paper, me: pickedAuthor?.key ?? v.me, mine: [...new Set([...v.mine, ...mine])], fromPaper: paper,
      day: v.day.includes(paper) ? v.day : [...v.day, paper] }));
    push(makePath());
  };
  return (
    <Page label="Your paper" className="pb-0">
      <div className="rise"><Back /></div>
      {!p ? <Lead>Loading the programme…</Lead>
        : !t ? <><Lead>This paper is not in the programme.</Lead><SecondaryButton onClick={() => replace('find', 'pop')}>Search again</SecondaryButton></>
        : <>
          <div className="rise flex flex-col gap-[4px] pt-[8px]">
            <Eyebrow>Your paper</Eyebrow>
            <span className="t-title-paper">{t.title}</span>
            {presentLine(t) && <Fine>{presentLine(t)}</Fine>}
          </div>
          <h2 className="rise pt-[4px] text-[17px] leading-[1.25] font-extrabold">ARC read your abstract. What do you want to explore?</h2>
          {/* one editable question, filled with the first one ARC read (사용자 결정 「08: 질문 카드 빼고 편집칸 하나만」) */}
          {/* a loading card, not one grey line: with the on-device engine the first visit also downloads it (사용자 12/03 「저자라면 CHI PAPER
              선택해서 읽어오는 과정에 로딩창 넣어줘 하염없이 기다리게 되는거 같아」) */}
          {!qs ? (
            <div role="status" className="rise flex flex-col gap-[12px] rounded-[16px] border border-v7-line bg-v7-card p-[16px]">
              <div className="flex items-center gap-[12px]">
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" className="shrink-0 animate-spin motion-reduce:animate-none"><circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--v7-line)" strokeWidth="3" /><path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" fill="none" stroke="var(--v7-accent)" strokeWidth="3" strokeLinecap="round" /></svg>
                <span className="flex flex-col"><span className="t-label-semibold">Reading your abstract…</span>
                  <span className="t-fine text-v7-muted">{warmState !== 'ready' && ratio < 0.99 ? `Getting ARC ready on this phone, one time only · ${Math.round(ratio * 100)}%` : 'Finding the questions your paper asks'}</span></span>
              </div>
              {warmState !== 'ready' && ratio < 0.99 && (
                <div className="h-[4px] overflow-hidden rounded-full bg-v7-line"><div className="h-full rounded-full bg-v7-accent transition-[width] duration-300" style={{ width: `${Math.max(4, Math.round(ratio * 100))}%` }} /></div>
              )}
              {slow && <div className="flex flex-col gap-[6px]"><Fine>This is taking a while on this connection.</Fine>
                <SecondaryButton onClick={() => { own.current = true; setQs([]); setText(questionOf(t.title) ?? ''); }}>Write my own question</SecondaryButton></div>}
            </div>
          ) : <>
            <div className="rise flex flex-col gap-[6px]">
              <Eyebrow>Edit if you like</Eyebrow>
              <Field multi label="Your question" value={text} onChange={v => setText(v.replace(/\n/g, ' '))} onEnter={next} />
            </div>
            <Fine className="rise">Your own talks are left out of your mixes.</Fine>
            <BottomAction><PrimaryButton disabled={!text.trim()} why="Write a question to continue" onClick={next}>Next</PrimaryButton></BottomAction>
          </>}
        </>}
    </Page>
  );
}

// ── 09 When are you at CHI? ──
const KINDS = [['talks', 'Talks'], ['posters', 'Posters'], ['demos', 'Demos']] as const;
/** 09. Asked once and shared by every question (사용자 12/03 「처음 한 번만, 모든 질문에 공통, My CHI에서 수정 가능」); `edit` = opened from My CHI. */
export function When({ edit = false }: { edit?: boolean }) {
  const { draft } = arcOf(useDevice());
  const [going, setGoing] = useState(false); // one press makes one question: a second tap while it moves on does nothing (V12 P2-23)
  const [none, setNone] = useState(false); // no day picked: draft.when has no "none" ('' / all = every day), so it lives here
  const chosen = none ? [] : (whenDays(draft.when, DAYS) as string[]).length ? whenDays(draft.when, DAYS) as string[] : DAYS;
  // 사용자 결정 「09: 기본은 "All week ✓" 하나만 선택된 모양. 날짜 하나 누르면 All week 해제」: every day = All week lit, days unlit
  const allWeek = chosen.length === DAYS.length;
  const setDays = (list: string[]) => { setNone(!list.length); if (list.length) update(s => setWhen(s, list.length === DAYS.length ? 'all' : list.join(','))); };
  const toggleDay = (day: string) => setDays(allWeek ? [day] : chosen.includes(day) ? chosen.filter(x => x !== day) : DAYS.filter(x => x === day || chosen.includes(x)));
  const kinds = KINDS.filter(([k]) => (draft.what as string[]).includes(k));
  const ok = chosen.length > 0 && kinds.length > 0;
  return (
    <Page label="When are you at CHI" className="pb-0">
      <div className="rise"><Back /></div>
      <div className="rise flex flex-col gap-[8px] pt-[8px]">
        <h1 className={MID}>When are you at CHI?</h1>
        <Lead>{edit ? 'Your next questions pick talks on these days. Mixes you already have stay as they are.' : 'ARC only picks talks you can go to. You can change this later in My CHI.'}</Lead>
      </div>
      <div className="rise flex flex-col gap-[10px]" role="group" aria-labelledby="w-days">
        <Eyebrow><span id="w-days">Days</span></Eyebrow>
        {/* All week on its own line, the five days as five equal columns (in one wrapping row, Fri fell to a line alone) */}
        <div className="flex"><Chip selected={allWeek} onClick={() => setDays(DAYS)}>All week</Chip></div>
        <div className="grid grid-cols-5 gap-[8px]">
          {DAYS.map(day => <Chip key={day} selected={!allWeek && chosen.includes(day)} onClick={() => toggleDay(day)}>{shortDay(day)}</Chip>)}
        </div>
      </div>
      <div className="rise flex flex-col gap-[10px] py-[4px]" role="group" aria-labelledby="w-what">
        <Eyebrow><span id="w-what">What to include</span></Eyebrow>
        <div className="flex flex-wrap gap-[8px]">
          {KINDS.map(([k, name]) => <Chip key={k} selected={(draft.what as string[]).includes(k)} onClick={() => update(s => toggleWhat(s, k))}>{name}</Chip>)}
        </div>
      </div>
      {/* Figma says the question goes to a server and Claude; today the engine runs on the phone, so this says that */}
      {/* the question leaves the phone for "Why it's here" (decision 009); 사용자 12/03 문구 「When you write your own question, it's sent to
          Claude (Anthropic)… It isn't stored.」, the middle (what for) 해석(확인 전) */}
      <Fine className="rise">ARC builds your mixes on this phone. When you write your own question, it&rsquo;s sent to Claude (Anthropic) to explain why each talk fits. It isn&rsquo;t stored.</Fine>
      <BottomAction>
        <PrimaryButton disabled={!ok || going} why={!ok ? (!chosen.length ? 'Pick at least one day to continue' : 'Pick at least one kind of talk to continue') : undefined} onClick={() => { if (going) return; setGoing(true); setV7(() => ({ whenSet: true })); if (edit) { toast('Saved. New questions use these days'); back('mychi'); } else replace('building'); }}>{edit ? 'Save' : 'Make my mixes'}</PrimaryButton>
      </BottomAction>
    </Page>
  );
}

// ── 10 / 10b Building ──
const MIN_MS = 3300, STALL_MS = 30000, SETUP_MS = 90000;
const FEW = 5; // fewer CHI talks than this use the words: ask for a broader one (the engine warns under 5 too, WARN_MATCH)
const CHECK = <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5.2 4.1 7.3 8 3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
export function Building() {
  const device = useDevice(), { draft } = arcOf(device), walk = walkOf(device) as string[];
  const query = (draft.query as string).trim(), topic = isTopic(query);
  const p = useProgramme();
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  // no talk came back (e.g. "VR Actually Helps blinds": the engine could not read it, and every talk it padded with was too weak to
  // show): nothing is saved, the person changes the words here instead of landing on an empty page (user 12/02)
  const [empty, setEmpty] = useState(false);
  // why the engine is not ready: no connection, or the phone could not set it up (the download finished, then it stopped)
  const [stuck, setStuck] = useState<false | 'net' | 'start'>(false);
  const [attempt, setAttempt] = useState(0);
  const warmState = useWarm(), ratio = useWarmRatio();
  const opts = useMemo(() => ({ ...buildOptions(draft, whenDays(draft.when, DAYS)), walk }) as Parameters<typeof engine.buildArc>[1] & { days: string[]; types: string[] }, [draft, walk]);
  const count = p ? chiTalks(p) : null; // the same "CHI talks" as Home
  const steps = topic
    ? ['Finding talks about this topic', 'Grouping them into themes', 'Finding the questions CHI is asking', 'Adding wildcards']
    : [count != null ? `Reading ${count.toLocaleString('en')} CHI talks` : 'Reading CHI talks', 'Finding the closest talks', 'Finding them in other settings', 'Looking through other lenses, and wildcards'];
  // 30 s without download progress, or offline, while the engine is still getting ready. Once the model is in (99%) the
  // phone reads it, with no progress to show and no connection needed: that is not "connect to the internet" (user 12/02
  // screenshot); only if it never finishes is it the phone (a worker crash rejects warm() sooner).
  const downloaded = ratio >= 0.99;
  // the size the download really is: model.json's wire total (brotli, worked out at build); none in a mock build
  const [modelMb, setModelMb] = useState<number | null>(null);
  useEffect(() => { fetch('/model.json').then(r => r.json()).then(m => { if (m?.wire > 0) setModelMb(Math.round(m.wire / 1048576)); }, () => {}); }, []);
  useEffect(() => {
    if (warmState === 'ready' || stuck) return;
    if (!navigator.onLine && !downloaded) { setStuck('net'); return; }
    const t = setTimeout(() => setStuck(downloaded ? 'start' : 'net'), downloaded ? SETUP_MS : STALL_MS);
    const off = () => { if (!downloaded) setStuck('net'); };
    addEventListener('offline', off);
    return () => { clearTimeout(t); removeEventListener('offline', off); };
  }, [ratio, warmState, stuck, attempt, downloaded]);
  useEffect(() => {
    if (!query) { replace('ask'); return; }
    let live = true;
    setStep(0);
    let started = Date.now(); // reset when the engine is ready, so the steps get their time after a download
    // the steps tick only once the engine is ready: while the model downloads, "Getting ARC ready… N%" is the honest
    // state and step one stays in progress (review 12/02: steps showed "done" at 79%). The last step waits for the save.
    let tick = 0 as ReturnType<typeof setInterval> | 0;
    warm().then(() => { started = Date.now(); if (live) tick = setInterval(() => setStep(s => Math.min(s + 1, 3)), MIN_MS / 4); return engine.buildArc(query, opts); }, e => { if (live) setStuck(!navigator.onLine || /fetch|network|load failed/i.test(String(e?.message ?? e)) ? 'net' : 'start'); throw e; }).then(async ({ themes, wild, also, ...arc }: Arc & { themes?: Theme[]; wild?: string[]; also?: string }) => {
      if (!live) return;
      await new Promise(r => setTimeout(r, Math.max(0, MIN_MS - (Date.now() - started))));
      if (!live) return; // Back during 10 cancels: nothing saved
      if (!arc.nodes.length && !themes?.length) { clearInterval(tick); setEmpty(true); return; }
      const have = sameArc((await loadArcs()).filter(a => a.id !== arc.id), arc.query);
      if (have) { clearInterval(tick); setCurrent(have.id); replace('home'); return; } // already yours (two taps, two tabs): open it, don't add it twice (V12 P2-23)
      await saveArc(arc);
      setV7(v => (v.fromPaper ? { paperOf: { ...v.paperOf, [arc.id]: v.fromPaper }, fromPaper: null } : {})); // a question from your paper (35 card)
      if (themes?.length) setThemes(arc.id, themes); // a topic: the library's themes (model 12/02d)
      if (wild) setWild(arc.id, wild.filter(k => !arc.nodes.some(n => n.key === k)));
      if (also && also !== arc.tribe) setAlso(arc.id, also); // not in the Arc: the contract keeps one tribe (사용자 결정 「A로 가」)
      clearInterval(tick); setStep(4);
      setCurrent(arc.id);
      setTimeout(() => { if (live) replace(`hood/${encodeURIComponent(arc.id)}`); }, 450);
    }).catch(() => { if (live) { clearInterval(tick); setFailed(true); } });
    return () => { live = false; clearInterval(tick); };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps
  const retry = () => { setStuck(false); setFailed(false); setAttempt(a => a + 1); };
  const setup = stuck && warmState !== 'ready';
  const status = empty ? null : setup ? (stuck === 'net' ? 'Connect to the internet to finish setting up ARC.' : 'ARC could not finish setting up on this phone. Try again.')
    : failed ? 'Could not make your mixes. Check the connection and try again.'
    : null;
  // the first visit downloads the model once (slow on a venue network): say it is one time and that ARC then runs on the phone
  // (사용자 12/02 「처음에만 받으면 된다는걸 … on-device 강조 … 깔끔 씸플하게 애플스럽게」; 해석(확인 전), 디자이너 확인 전)
  const setting = warmState !== 'ready' && !setup && !failed && !empty;
  return (
    <Page label="Making your mixes">
      <Style />
      <div className="rise"><Back onClick={() => (v7Of(currentState()).whenSet ? back() : replace('when', 'pop'))} /></div>
      <div className="rise flex flex-col gap-[8px] pt-[8px]">
        <Eyebrow>{topic ? 'Exploring a topic' : 'Making your mixes'}</Eyebrow>
        <h1 className={MID}>“{query}”</h1>
      </div>
      <ul className="rise py-[6px]" aria-label="Progress">
        {steps.map((s, i) => {
          const st = i < step ? 'done' : i === step && !failed && !setup && !empty ? 'doing' : '';
          return (
            <li key={i} className={`flex items-center gap-[10px] py-[9px] text-[14px] transition-colors ${st ? `s7-${st}` : ''} ${st === 'done' ? 'text-v7-ink' : 'text-v7-muted'}`}>
              <span className="s7-dot">{CHECK}</span>{s}<span className="sr-only">{st === 'done' ? ', done' : st === 'doing' ? ', in progress' : ''}</span>
            </li>
          );
        })}
      </ul>
      {setting && (
        <div role="status" className="flex flex-col gap-[8px]">
          <span className="t-body font-semibold">{downloaded ? 'Almost ready' : `Setting up ARC · ${Math.round(ratio * 100)}%`}</span>
          <span aria-hidden="true" className="h-[4px] overflow-hidden rounded-full bg-v7-line">
            <span className="block h-full rounded-full bg-v7-accent transition-[width] duration-300" style={{ width: `${Math.round((downloaded ? 1 : ratio) * 100)}%` }} />
          </span>
          <span className="t-body-small text-v7-muted">{modelMb ? `One time only, about ${modelMb} MB. After this, ARC runs on your phone.` : 'One time only. After this, ARC runs on your phone.'}</span>
        </div>
      )}
      <p role="status" className="t-body text-v7-muted">{status}</p>
      {empty && (
        <div role="status" className="flex flex-col gap-[2px] rounded-[12px] border-2 border-v7-accent px-[14px] py-[10px]" style={{ background: 'color-mix(in srgb, var(--v7-accent) 7%, var(--v7-card))' }}>
          <span className="t-body font-semibold">ARC found no CHI talks for this</span>
          <span className="t-body-small text-v7-muted">{notLatin(query) ? ENGLISH : 'Try other words, or a ‘how’ or ‘why’ question.'}</span>
        </div>
      )}
      {empty && <PrimaryButton onClick={() => replace('ask', 'pop')}>Change my words</PrimaryButton>}
      {(setup || failed) && <PrimaryButton onClick={retry}>Try again</PrimaryButton>}
    </Page>
  );
}

// ── 11 Your neighbourhood: the tribe's shape stamps in ──
const BITS: [number, number, number, number, boolean][] = [[-90, 132, 14, -150, true], [-42, 118, 11, 210, false], [-2, 140, 13, -190, true], [44, 122, 11, 160, false], [92, 134, 14, -220, true], [138, 120, 11, 180, false], [184, 138, 13, -170, true], [232, 124, 11, 200, false]];
function Shape({ src, size, color, className, style }: { src: string; size: number; color: string; className?: string; style?: React.CSSProperties }) {
  const mask = `url(${src}) center / contain no-repeat`;
  return <span aria-hidden="true" className={`block ${className ?? ''}`} style={{ width: size, height: size, background: color, WebkitMask: mask, mask, ...style }} />;
}
const toMixes = (id: string) => {
  try { sessionStorage.setItem('v7.reveal', id); } catch { /* private mode: Home just shows the mixes */ }
  replace('home');
};
export function Hood({ id }: { id: string }) {
  const arcs = useArcs();
  const arc = arcs?.find(a => a.id === id);
  const [run, setRun] = useState(0);
  const also = TRIBE[useV7().also[id] as keyof typeof TRIBE];
  if (arcs && !arc) {
    return (
      <Page label="Your neighbourhood">
        <h1 className={`${MID} pt-[60px] text-center`}>This question is no longer on this phone.</h1>
        <PrimaryButton onClick={() => replace('home')}>Go home</PrimaryButton>
      </Page>
    );
  }
  const tribe = arc ? TRIBE[arc.tribe] : null;
  // colour means an angle, a neighbourhood is its shape (사용자 결정 「색 = 관점 …, 동네 = 모양」): the shape is drawn in ink
  const deep = 'var(--v7-ink)';
  const vars = tribe ? { '--tribe': deep, '--tribe-soft': `color-mix(in srgb, ${deep} 40%, transparent)`, '--tribe-disc': `color-mix(in srgb, ${deep} 14%, transparent)` } as React.CSSProperties : undefined;
  return (
    <Page label="Your neighbourhood" className="pb-0">
      <Style />
      {/* label, shape and name read as one group in the middle (사용자 결정 「11 라벨·모양·이름 한 덩어리로 가운데」) */}
      {tribe && arc && <>
        {/* each question gets its own neighbourhood, so the screen stays; Skip leaves before the shape has played (사용자 12/03 「질문마다 내용이 달라지면 남기고 Skip 추가」) */}
        <div className="flex justify-end"><button type="button" onClick={() => toMixes(arc.id)} className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-[4px] t-label-semibold text-v7-accent">Skip</button></div>
        <div className="flex flex-1 flex-col items-center justify-center gap-[14px]" style={vars}>
          <Eyebrow className="rise">Your neighbourhood</Eyebrow>
          <div className="nh-stage" key={run}>
            <span className="nh-wave" /><span className="nh-wave w2" />
            <button type="button" className="nh-core" aria-label={`Your shape, ${tribe.look}. Tap to replay`} onClick={() => setRun(r => r + 1)}>
              <span className="nh-disc" /><span className="nh-shock" />
              <span className="nh-bits">
                {BITS.map(([a, r, sz, rot, own], i) => (
                  <Shape key={i} src={TRIBE_ICON[arc.tribe]} size={sz} color={own ? 'var(--tribe)' : 'var(--tribe-soft)'} className="nh-bit"
                    style={{ '--a': `${a}deg`, '--r': `${r}px`, '--rot': `${rot}deg` } as React.CSSProperties} />
                ))}
              </span>
              <Shape src={TRIBE_ICON[arc.tribe]} size={84} color="var(--tribe)" className="nh-shape" />
            </button>
          </div>
          <div className="flex flex-col items-center gap-[10px] text-center">
            <h1 className={`${MID} rise`} style={{ animationDelay: '.9s' }}>{tribe.name}</h1>
            {/* why this neighbourhood, and a second one only when it is nearly as close (사용자 결정 12/02, 70%) */}
            <Lead className="rise">Most of the talks closest to your {isTopic(arc.query) ? 'topic' : 'question'} are in {tribe.name}.{also ? <><br />Also close to {also.name}.</> : null}</Lead>
            <Lead className="rise">People with questions like yours get this shape too.<br />Hold it up in Find each other to spot them.</Lead>
          </div>
        </div>
        <BottomAction><PrimaryButton onClick={() => toMixes(arc.id)}>See my mixes</PrimaryButton></BottomAction>
      </>}
    </Page>
  );
}
