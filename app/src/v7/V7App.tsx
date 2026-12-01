// ARC v7 entry (docs/stages/B1-v7-plan.md). Lives under #/v7/… beside the current UI until the switch; one chunk, so the
// v7's own code stays out of the first download (its utility classes do land in the shared stylesheet: measure). Screens arrive slice by slice; #/v7/ui shows every part for review and checks.
import './v7.css';
import { useState } from 'react';
import { useRoute } from '../router';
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
          <PillButton>New to CHI? 1 min tour</PillButton>
        </div>
        <div className="flex items-center gap-[16px]"><Back onClick={() => {}} /><TextLink href="#/v7/ui">All talks</TextLink></div>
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
          <MixTile key={k} kind={k} title="Explanations that build trust" initials={['LM', 'PI', 'KO']} when="3 talks · Tue, Wed" href="#/v7/ui" />
        ))}
        {[0, 1, 2].map(i => <MixTile key={i} kind="theme" themeIndex={i} title="Explanations in health care" sub="" initials={['LM']} when="3 talks · Tue" href="#/v7/ui" />)}
        <PendingTile />
      </div>

      <h2 className={h}>Talk row</h2>
      <TalkRow kind="agree" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" meta="Tue 10:40 · Room 116 · 2 min walk"
        why="Tests your exact question with 240 clinicians." href="#/v7/ui" saved={saved} onSave={() => setSaved(!saved)} onMore={() => {}} />
      <TalkRow kind="depends" title="Too Much Explanation: Over-Reliance on Convincing but Wrong AI" meta="Tue 11:15 · Room 118 · 3 min walk"
        checked={checked} onCheck={() => setChecked(!checked)} />

      <h2 className={h}>Mini player · Tab bar</h2>
      <MiniPlayer line="Up next · Tue 10:40 · Room 116 · 2 min walk" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" href="#/v7/ui" action="Skip ahead ›" actionHref="#/v7/ui" />
      <MiniPlayer live line="LIVE NOW · Room 116" title="Showing the Reasoning: Step-by-Step Explanations Raise Trust in Clinical AI" href="#/v7/ui" action="Ask" actionHref="#/v7/ui" />
      <TabBar active="home" />
      <p className="t-fine mt-[16px] text-v7-muted">{Object.values(KIND).length} kinds · colour, glyph and name together</p>
    </main>
  );
}

export function V7App() {
  const route = useRoute(); // v7/<screen>/…
  const [, screen] = route.split('/');
  return (
    <div className="v7 min-h-dvh">
      {screen === 'ui' ? <Gallery /> : <Gallery />}
    </div>
  );
}
