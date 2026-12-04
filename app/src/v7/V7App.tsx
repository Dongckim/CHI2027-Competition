// ARC v7 entry (docs/stages/B1-v7-plan.md). Lives under #/v7/… beside the current UI until the switch; one chunk, so the
// v7's own code stays out of the first download (its utility classes do land in the shared stylesheet: measure). Screens arrive slice by slice; #/v7/ui shows every part for review and checks.
import './v7.css';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useV7Route, replace } from './nav';
import { useArcs } from '../arc/store';
import { useV7, addToDay, removeFromDay } from './state';
import { useProgramme } from './programme';
import { ChromeProvider, PageFallback, Toaster, toast, useMyDay } from './shell';
import { Splash } from '../splash';
import { InAppBar, MoveIn, useEscapeKakao, useCarryInAddress, useCarriedIn } from './handoff';
import { isDemo, setDemoNow, now as clockNow } from '../clock.js';
import {
  Back, Chip, Field, GhostButton, Glyph, IconButton, KIND, LiveBadge, MiniPlayer, MixTile, Option, PendingTile, PillButton,
  PrimaryButton, SecondaryButton, Segments, Tag, TabBar, TalkRow, TextLink, Toast, type Kind,
} from './ui';

const KINDS: Kind[] = ['agree', 'depends', 'angle', 'wild', 'theme'];

// Component gallery (Figma 1119:446). Sample words are Figma's, for this page only.
function Gallery() {
  const [chip, setChip] = useState(true);
  const [seg, setSeg] = useState<'today' | 'week'>('today');
  const [saved, setSaved] = useState(false);
  const [checked, setChecked] = useState(true);
  const [text, setText] = useState('');
  const [opt, setOpt] = useState(1);
  const h = 'mt-[28px] mb-[10px] t-label-small text-v7-muted';
  return (
    <main className="mx-auto max-w-[390px] px-[18px] pb-[40px]">
      <h1 className="t-title-page pt-[24px]">ARC v7 · Components</h1>

      <h2 className={h}>Buttons</h2>
      <div className="flex flex-col gap-[10px]">
        <PrimaryButton>Get started</PrimaryButton>
        <PrimaryButton disabled>Get started</PrimaryButton>
        <SecondaryButton>I have a paper at CHI</SecondaryButton>
        <div className="flex flex-wrap items-center gap-[10px]">
          <PrimaryButton size="small">Add to my day</PrimaryButton>
          <GhostButton>Ask a question</GhostButton>
          <PillButton>Two short guides</PillButton>
        </div>
        <div className="flex items-center gap-[16px]"><Back onClick={() => {}} /><TextLink onClick={() => {}}>All talks</TextLink></div>
      </div>

      <h2 className={h}>Chip · Segment · Icon button</h2>
      <div className="flex flex-wrap items-center gap-[10px]">
        <Chip selected={!chip} onClick={() => setChip(!chip)}>Tue</Chip>
        <Chip selected={chip} onClick={() => setChip(!chip)}>Wed</Chip>
        <Segments label="Home view" value={seg} onChange={setSeg} options={[{ id: 'today', name: 'Today' }, { id: 'week', name: 'This week' }]} />
      </div>
      <div className="mt-[8px] flex items-center">
        <IconButton icon={saved ? 'heart-filled' : 'heart'} label="Save" aria-pressed={saved} onClick={() => setSaved(!saved)} />
        <IconButton icon="more" label="More" />
        <IconButton icon="share" label="Share" />
      </div>

      <h2 className={h}>Glyph · Tag · Live</h2>
      <div className="flex flex-wrap items-center gap-[12px]">
        {KINDS.map(k => <Glyph key={k} kind={k} />)}
        <LiveBadge />
      </div>
      <div className="mt-[8px] flex flex-wrap gap-[12px]">{KINDS.map(k => <Tag key={k} kind={k} />)}</div>

      <h2 className={h}>Toast · Input · Option</h2>
      <Toast action="Undo" onAction={() => {}}>Swapped for the next best talk</Toast>
      <div className="mt-[10px] flex flex-col gap-[10px]">
        <Field label="Your name" value={text} onChange={setText} placeholder="Try “Seo” or “Lee”" />
        <Field label="Topic or question" multi value={text} onChange={setText} placeholder="e.g. AI explanations" />
        {[0, 1].map(i => <Option key={i} title="Do AI explanations increase user trust?" sub="About 46 talks, grouped into themes" selected={opt === i} onClick={() => setOpt(i)} />)}
      </div>

      <h2 className={h}>Mix tile</h2>
      <div className="grid grid-cols-2 gap-[10px]">
        {(['agree', 'depends', 'angle', 'wild'] as Kind[]).map(k => (
          <MixTile key={k} kind={k} title="Explanations that build trust" initials={['LM', 'PI', 'KO']} when="3 talks · Tue, Wed" onOpen={() => {}} />
        ))}
        {[0, 1, 2].map(i => <MixTile key={i} kind="theme" themeIndex={i} title="Explanations in health care" sub="" initials={['LM']} when="3 talks · Tue" onOpen={() => {}} />)}
        <PendingTile />
      </div>

      <h2 className={h}>Talk row</h2>
      <TalkRow kind="agree" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" meta="Tue 10:40 · Room 116 · 2 min walk"
        why="Tests your exact question with 240 clinicians." onOpen={() => {}} saved={saved} onSave={() => setSaved(!saved)} onMore={() => {}} />
      <TalkRow kind="depends" title="Too Much Explanation: Over-Reliance on Convincing but Wrong AI" meta="Tue 11:15 · Room 118 · 3 min walk"
        checked={checked} onCheck={() => setChecked(!checked)} />

      <h2 className={h}>Mini player · Tab bar</h2>
      <MiniPlayer line="Up next · Tue 10:40 · Room 116 · 2 min walk" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" onOpen={() => {}} action="Skip ahead ›" onAction={() => {}} />
      <MiniPlayer live line="LIVE NOW · Room 116" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" onOpen={() => {}} action="Ask" onAction={() => {}} />
      <TabBar active="home" />
      <p className="t-fine mt-[16px] text-v7-muted">{Object.values(KIND).length} kinds · colour, glyph and name together</p>
    </main>
  );
}

const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType<any>>>, name: K) => lazy(() => load().then(m => ({ default: m[name] }))); // eslint-disable-line @typescript-eslint/no-explicit-any
const S = {
  Welcome: named(() => import('./screens/start'), 'Welcome'), Guide: named(() => import('./screens/guide'), 'Guide'),
  Privacy: named(() => import('./screens/privacy'), 'Privacy'),
  Ask: named(() => import('./screens/start'), 'Ask'), FindPaper: named(() => import('./screens/start'), 'FindPaper'),
  Papers: named(() => import('./screens/start'), 'Papers'), ConfirmPaper: named(() => import('./screens/start'), 'ConfirmPaper'),
  When: named(() => import('./screens/start'), 'When'), Building: named(() => import('./screens/start'), 'Building'), Hood: named(() => import('./screens/start'), 'Hood'),
  Home: named(() => import('./screens/home'), 'Home'), AllTalks: named(() => import('./screens/home'), 'AllTalks'), MixView: named(() => import('./screens/home'), 'MixView'),
  TalkView: named(() => import('./screens/talk'), 'TalkView'), AskAuthors: named(() => import('./screens/talk'), 'AskAuthors'),
  FindEach: named(() => import('./screens/talk'), 'FindEach'), PersonView: named(() => import('./screens/talk'), 'PersonView'), OrgView: named(() => import('./screens/talk'), 'OrgView'), SessionView: named(() => import('./screens/talk'), 'SessionView'), Translate: named(() => import('./screens/talk'), 'Translate'),
  Search: named(() => import('./screens/talk'), 'Search'), MyChi: named(() => import('./screens/talk'), 'MyChi'),
  Received: named(() => import('./screens/share'), 'Received'), Pick: named(() => import('./screens/share'), 'Pick'), Yours: named(() => import('./screens/share'), 'Yours'),
};
const TITLES: Record<string, string> = { welcome: 'Welcome', tour: 'What is CHI?', ask: 'Ask', find: 'Find your paper', papers: 'Which paper', confirm: 'Your paper',
  when: 'When are you at CHI', building: 'Making your mixes', hood: 'Your neighbourhood', home: 'Home', search: 'Search', mychi: 'My CHI', q: 'All talks',
  mix: 'Mix', talk: 'Talk', person: 'Person', move: 'Bring your questions', org: 'Institution', session: 'Session', present: 'Your talk', r: 'Shared question', ui: 'Components' };

function Screen({ route }: { route: string }) {
  const [head, a, b] = route.split('/').map(x => decodeURIComponent(x ?? ''));
  switch (head) {
    case 'ui': return <Gallery />;
    case 'welcome': return <S.Welcome />;
    case 'privacy': return <S.Privacy />;
    case 'tour': return <S.Guide chapter={a} />;
    case 'ask': return <S.Ask />;
    case 'find': return <S.FindPaper />;
    case 'papers': return <S.Papers person={a} />;
    case 'confirm': return <S.ConfirmPaper paper={a} />;
    case 'when': return <S.When edit={a === 'edit'} />;
    case 'building': return <S.Building />;
    case 'hood': return <S.Hood id={a} />;
    case 'search': return <S.Search />;
    case 'mychi': return <S.MyChi />;
    case 'q': return <S.AllTalks id={a} />;
    case 'mix': return <S.MixView id={a} mix={b} />;
    case 'talk': return b === 'ask' ? <S.AskAuthors k={a} /> : b === 'find' ? <S.FindEach k={a} /> : b === 'translate' ? <S.Translate k={a} /> : <S.TalkView k={a} />;
    case 'move': return <MoveIn data={a} />;
    case 'person': return <S.PersonView id={a} />;
    case 'org': return <S.OrgView id={a} />;
    case 'session': return <S.SessionView id={a} />;
    case 'present': return <S.TalkView k={a} />; // 36 hidden in the submission (사용자 결정 「36은 앱에서 숨김」): old links open the talk
    case 'r': return b === 'pick' ? <S.Pick payload={a} /> : b === 'yours' ? <S.Yours payload={a} /> : <S.Received payload={a} />;
    default: return <S.Home />;
  }
}

export function V7App() {
  const route = useV7Route();
  const v = useV7();
  const p = useProgramme();
  const { next, list } = useMyDay(p);
  const head = route.split('/')[0];
  useEscapeKakao(route);
  useCarryInAddress(route);
  useCarriedIn();
  // opening the app: the first time 01, afterwards Home (also for someone with questions from the earlier ARC screens)
  const arcs = useArcs();
  useEffect(() => { if (!route && arcs) replace(v.welcomed || arcs.length ? 'home' : 'welcome'); }, [route, v.welcomed, arcs]);
  useEffect(() => { document.title = `${TITLES[head] ?? 'ARC'} · ARC`; }, [head]);
  // light page under the status bar and the browser's own bars (v7.css :root[data-v7]); the earlier screens are dark
  useEffect(() => {
    const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]'), before = meta?.getAttribute('content');
    root.dataset.v7 = '';
    meta?.setAttribute('content', '#f7f8fa');
    return () => { delete root.dataset.v7; if (before) meta?.setAttribute('content', before); };
  }, []);
  // the three tabs' code, fetched once the app is idle, so a tab tap does not wait on it
  useEffect(() => { const go = () => { void import('./screens/home'); void import('./screens/talk'); };
    const t = setTimeout(go, 1500); // after the first screen has settled (Safari has no requestIdleCallback)
    return () => clearTimeout(t); }, []);
  // Skip ahead (mini player): outside CHI the demo clock moves to the end of the talk; during CHI the talk leaves My day
  const skip = () => {
    if (!next) return;
    // "Skip this talk", and the note says what happened with Undo (designer v8 34: 「› 를 빼고 Skip this talk … 누르면 '빠졌어요 · 되돌리기' 안내」)
    if (isDemo()) { const was = clockNow(); setDemoNow(next.end!); toast(list.some(t => t.key !== next.key && t.start! >= next.end!) ? 'Skipped. Demo clock moved past this talk' : 'Skipped. Nothing else in your day', () => setDemoNow(was)); return; }
    removeFromDay([next.key]); toast('Skipped. It left your day', () => addToDay([next.key]));
  };
  return (
    <div className="v7 min-h-dvh">
      {head !== 'move' && <InAppBar />}
      <ChromeProvider value={{ skip }}>
        <Suspense fallback={<PageFallback />}>{route ? <Screen route={route} /> : <Splash />}</Suspense>
      </ChromeProvider>
      <Toaster />
    </div>
  );
}
