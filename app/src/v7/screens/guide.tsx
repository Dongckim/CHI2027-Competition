// 02 Guide ("Two short guides"): two short guides, Apple-onboarding style — a contents page with two tiles, then a
// chapter as full-screen pages: one picture, one title, one line, Continue (사용자 12/03 「new to CHI 1min tour에 … 붙일까 …
// 애플 느낌 나게 깔끔하게 통합」, from the user's artifact "ARC New to CHI"). Built from the app's own parts and tokens. Example
// talks, times, rooms and the quote are real CHI 2026 programme entries (the artifact's were made up).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Page } from '../shell';
import { PrimaryButton, Glyph, KIND, type Kind } from '../ui';
import { push, back } from '../nav';
import { TRIBE_ICON } from '../../arc/tribeIcons';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
type P = { h: string; p: string; vis: ReactNode };
const Mask = ({ src, size, color }: { src: string; size: number; color: string }) =>
  <span aria-hidden="true" className="block" style={{ width: size, height: size, background: color, WebkitMask: `url(${src}) center / contain no-repeat`, mask: `url(${src}) center / contain no-repeat` }} />;
const Row = ({ t, title, chip, add }: { t: string; title: string; chip: string; add?: boolean }) => (
  <div className="flex items-center gap-[12px] border-b border-v7-line py-[12px]">
    <span className="w-[44px] shrink-0 text-[13px] font-bold text-v7-muted tabular-nums">{t}</span>
    <span className="t-label-semibold min-w-0 flex-1 line-clamp-2">{title}</span>
    <span className={cx('shrink-0 rounded-full border px-[10px] py-[5px] text-[12px] font-bold', add ? 'border-v7-accent text-v7-accent' : 'border-v7-ink')}>{chip}</span>
  </div>
);
const Soft = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('rounded-[16px] bg-v7-card px-[14px] py-[12px] shadow-[0_0_0_1px_var(--v7-line)]', className)}>{children}</div>;

const CHI101: P[] = [
  { h: 'The biggest week in HCI.', p: 'Thousands of researchers, many rooms at once, five days.', vis: (
    <div className="flex w-full max-w-[300px] flex-col gap-[6px]">
      {[['4,000', 'people'], ['10+', 'rooms at once'], ['5', 'days']].map(([n, l]) => (
        <div key={l} className="g-in flex items-baseline gap-[12px]"><b className="text-[60px] leading-none font-extrabold tracking-[-0.04em] tabular-nums">{n}</b><span className="t-body text-v7-muted">{l}</span></div>
      ))}
      <span className="t-fine pt-[6px] text-v7-muted">Approximate, from past CHIs</span>
    </div>) },
  { h: 'Pick one talk per slot.', p: 'Many talks run at the same time. Switching rooms between talks is normal.', vis: (
    <svg viewBox="0 0 300 210" className="w-[300px] max-w-full" role="img" aria-label="One talk picked in each of four time slots">
      {Array.from({ length: 20 }, (_, i) => { const x = Math.floor(i / 5), y = i % 5, on = [[0, 2], [1, 0], [2, 3], [3, 1]].some(([a, b]) => a === x && b === y);
        return <rect key={i} x={x * 79.3} y={y * 44.5} width="62" height="32" rx="8" fill={on ? 'var(--v7-ink)' : 'var(--v7-line)'} />; })}
      <polyline className="g-path" points="31,105 110.3,16 189.6,149.5 268.9,60.5" fill="none" stroke="var(--v7-accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>) },
  { h: 'Six ways to take part.', p: 'Each format asks something different of you.', vis: (
    <div className="grid w-full max-w-[320px] grid-cols-3 gap-[10px]">
      {[['Listen', 'Paper talk'], ['Chat', 'Poster'], ['Try', 'Demo'], ['Debate', 'Panel'], ['Join', 'SIG & meetup'], ['Zoom out', 'Keynote']].map(([b, s]) => (
        <Soft key={b} className="g-in text-center"><b className="block text-[16px]">{b}</b><span className="t-fine text-v7-muted">{s}</span></Soft>
      ))}
    </div>) },
  { h: 'Sessions, decoded.', p: 'Several short talks on one theme, in one room. Questions often wait until the end.', vis: (
    <Soft className="w-full max-w-[320px] px-[18px] py-[16px]">
      <span className="t-fine font-bold text-v7-muted">Tue 11:15 · Room 118</span>
      <b className="mt-[4px] mb-[8px] block text-[18px] leading-[1.25]">Trust and Perception in AI Systems</b>
      <ol className="m-0 flex list-decimal flex-col gap-[6px] pl-[20px] t-body-small">
        <li>Hesitation and Tolerance in Recommender Systems</li>
        <li>Reporting and Reviewing LLM-Integrated Systems in HCI</li>
        <li>Human-Centered Personalization in Radiology AI</li>
      </ol>
      <span className="t-fine mt-[10px] block border-t border-dashed border-v7-line pt-[10px] font-bold">Questions at the end, or catch the author after</span>
    </Soft>) },
  { h: 'Meet in the breaks.', p: 'Leave between talks quietly. Keep questions short. Say hi at posters.', vis: (
    <svg width="260" height="140" viewBox="0 0 260 140" aria-hidden="true"><path className="g-path" d="M50 110 A80 80 0 0 1 210 110" fill="none" stroke="var(--v7-ink)" strokeWidth="3" />
      <circle cx="50" cy="110" r="26" fill="var(--v7-ink)" /><text x="50" y="119" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800">?</text>
      <circle cx="210" cy="110" r="26" fill="var(--v7-accent)" /><text x="210" y="119" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800">!</text></svg>) },
  { h: 'Ask one good question.', p: 'Say what you liked, then ask one thing. You can post it on the talk page too.', vis: (
    <p className="m-0 max-w-[320px] text-[24px] leading-[1.45] font-semibold">“I liked <u className="g-u">how you measured trust</u>. Did you see <u className="g-u">the same effect</u> when <u className="g-u">the AI was wrong</u>?”</p>) },
];

const ARC: P[] = [
  { h: 'Start with one question.', p: 'Or just a word. ARC reads every CHI talk for you.', vis: (
    <div className="w-full max-w-[320px]"><Soft className="min-h-[84px] px-[18px] py-[18px] text-[22px] leading-[1.25] font-bold">Why do people over-rely on AI recommendations?<span aria-hidden="true" className="g-caret ml-[2px] inline-block h-[1em] w-[2px] translate-y-[3px] bg-v7-accent" /></Soft>
      <p className="t-fine mt-[10px] text-center text-v7-muted">A word works, or a how or why question.</p></div>) },
  { h: 'Sorted into mixes.', p: 'By how each talk relates to your question, not by who is right. Colour only ever means one of these.', vis: (
    <div className="grid w-full max-w-[320px] grid-cols-2 gap-[10px]">
      {(['agree', 'depends', 'angle', 'wild'] as Kind[]).map(k => (
        <div key={k} className="g-in flex min-h-[110px] flex-col justify-between rounded-[18px] p-[14px] text-white" style={{ background: KIND[k].color }}>
          <Glyph kind={k} tone="white" size={22} /><span><b className="block text-[17px]">{KIND[k].name}</b><span className="text-[12px] leading-[1.3] opacity-90">{KIND[k].sub}</span></span>
        </div>
      ))}
    </div>) },
  { h: 'Every pick shows why.', p: 'A sentence copied word for word from the abstract, and a short reason.', vis: (
    <div className="w-full max-w-[320px]">
      <p className="m-0 text-[20px] leading-[1.45] font-semibold">“The results show that <mark className="g-mark bg-transparent text-inherit">functionality trust, but not human-like trust,</mark> mediates the relationship between fact-checker type and adoption.”</p>
      <p className="t-fine mt-[10px] text-v7-muted">Do AI Fact-Checkers Benefit from Providing Explanations? · CHI 2026</p>
    </div>) },
  { h: 'Plan your day.', p: 'Add the talks you’ll go to. If two overlap, keep one. The other waits in Saved.', vis: (
    <div className="w-full max-w-[320px]">
      <Row t="11:15" title="Hesitation and Tolerance in Recommender Systems" chip="✓ Added" />
      <Row t="11:15" title="AI as the Phantom Limb" chip="✓ Added" />
      <Row t="14:15" title="Do AI Fact-Checkers Benefit from Providing Explanations?" chip="+ Add" add />
      <div className="g-up mt-[12px] rounded-[14px] border-2 border-v7-accent px-[14px] py-[10px]"><b className="t-label-semibold text-v7-accent">⚠ Choose one · 11:15</b><span className="t-body-small block text-v7-muted">Keep Room 118 or Room 134.</span></div>
    </div>) },
  { h: 'Always know what’s next.', p: 'My CHI keeps your week across every question, and says how far to walk.', vis: (
    <div className="w-full max-w-[330px]">
      <div className="g-up rounded-[14px] bg-v7-ink px-[16px] py-[12px] text-v7-app"><span className="text-[12px] opacity-80">Up next · Tue 11:15 · Room 134</span><b className="t-label-semibold block">AI as the Phantom Limb: The Asymmetry of Attribution…</b></div>
      <div className="t-body-small mt-[14px] flex items-center gap-[10px] text-v7-muted"><span>You</span><span className="h-[2px] flex-1 bg-[repeating-linear-gradient(90deg,var(--v7-muted)_0_6px,transparent_6px_12px)]" /><span>3 min walk</span></div>
    </div>) },
  { h: 'Ask the authors.', p: 'Post a question before or during a talk. Tap “Me too” on the ones you want answered too.', vis: (
    <div className="grid w-full max-w-[320px] gap-[10px]">
      {[['Did trust change when the AI was wrong?', 12, true], ['Would this hold outside the lab?', 4], ['How long were the explanations?', 3]].map(([q, n, hi]) => (
        <Soft key={q as string} className="g-in flex items-center justify-between gap-[10px]"><span className="t-label-semibold">{q}</span>
          <span className={cx('shrink-0 rounded-[10px] px-[9px] py-[6px] text-[13px] font-extrabold tabular-nums', hi ? 'bg-v7-accent text-white' : 'bg-v7-app')}>Me too · {n}</span></Soft>
      ))}
    </div>) },
  { h: 'Find your people.', p: 'Your question gives you a shape. Hold it up after a talk and people asking similar questions can spot you.', vis: (
    <div className="grid w-[260px] grid-cols-4 gap-[18px]">
      {Object.values(TRIBE_ICON).map((src, i) => <span key={i} className={cx('justify-self-center', i === 5 && 'g-pulse')}><Mask src={src} size={36} color={i === 5 ? 'var(--v7-ink)' : 'var(--v7-line)'} /></span>)}
    </div>) },
  { h: 'Talk across languages.', p: 'Put the phone between you and tap to talk. Your voice goes to a translation service and isn’t saved by ARC.', vis: (
    <div className="w-full max-w-[320px] overflow-hidden rounded-[22px] bg-v7-card shadow-[0_0_0_1px_var(--v7-line)]">
      <div className="rotate-180 px-[20px] py-[18px] text-[18px] leading-[1.35]">두 번째 연구를 조금 더 설명해 주실 수 있나요?</div>
      <div className="t-fine border-y border-v7-line bg-v7-app py-[10px] text-center font-bold">English ⇄ 한국어 · Tap to talk</div>
      <div className="px-[20px] py-[18px] text-[18px] leading-[1.35]">Could you say more about the second study?</div>
    </div>) },
  { h: 'Share in a tap.', p: 'Send a question as a link. The chat shows the card, and friends can keep it, pick a few talks, or make it theirs.', vis: (
    <div className="flex w-full max-w-[320px] flex-col gap-[8px]">
      <div className="g-in self-start rounded-[18px] rounded-bl-[6px] bg-[#e9ebef] px-[14px] py-[9px] t-body-small">Any good talks on AI trust?</div>
      <div className="g-up w-[260px] self-end overflow-hidden rounded-[18px] rounded-br-[6px] bg-[#e9ebef] shadow-[0_0_0_1px_var(--v7-line)]">
        <div className="flex flex-col gap-[8px] bg-v7-card pb-[12px]">
          <div className="h-[5px] bg-v7-accent" />
          <div className="flex items-center justify-between px-[12px]"><span className="text-[13px] font-semibold tracking-[0.06em] text-v7-accent">ARC</span><span className="text-[12px] font-semibold text-v7-muted">CHI 2026</span></div>
          <b className="px-[12px] text-[17px] leading-[1.2] font-semibold tracking-[-0.01em]">Why do people over-rely on AI recommendations?</b>
          <div className="mx-[12px] flex h-[8px] gap-[3px] overflow-hidden rounded-full">{(['agree', 'depends', 'angle'] as Kind[]).map((k, j) => <span key={k} style={{ flex: [1, 2, 4][j], background: KIND[k].color }} />)}</div>
          <span className="px-[12px] text-[12px] font-semibold">1 closest · 2 in another setting · 4 other lenses</span>
        </div>
        <div className="px-[12px] py-[8px]"><span className="t-label-semibold block text-[13px] leading-[1.25]">Why do people over-rely on AI recommendations?</span><span className="text-[12px] text-v7-muted">arc2027.com</span></div>
      </div>
      <span className="self-end text-[12px] text-v7-muted">Delivered</span>
    </div>) },
  { h: 'Yours, on your phone.', p: 'No account. Here’s what stays, what’s sent, and what’s public.', vis: (
    <div className="grid w-full max-w-[320px] gap-[10px]">
      {[['Stays on this phone', 'Your questions, your day, saved and heard talks'], ['Sent, not stored', 'Questions you write (to Claude, to explain matches) and your voice in live translation'], ['Public', 'Questions you post to authors (no name, deleted on 13 June 2027) and links you share']].map(([b, s]) => (
        <Soft key={b} className="g-in"><b className="t-label-semibold block">{b}</b><span className="t-body-small text-v7-muted">{s}</span></Soft>
      ))}
    </div>) },
];
const CHAPTERS = { chi: { title: 'CHI 101', sub: 'What CHI is, a day, formats, sessions, meeting people.', pages: CHI101 }, arc: { title: 'How ARC works', sub: 'Questions, mixes, planning, asking, sharing, privacy.', pages: ARC } } as const;
type ChapterId = keyof typeof CHAPTERS;
const seen: Record<string, boolean> = {};

/** 02 Contents: two big tiles. */
export function Guide({ chapter }: { chapter?: string }) {
  if (chapter === 'chi' || chapter === 'arc') return <Chapter id={chapter} />;
  return (
    <Page label="Guides" bare className="pt-[max(var(--safe-top),14px)]">
      <div className="flex min-h-[44px] items-center justify-end"><button type="button" onClick={() => back('welcome')} className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-end t-label-semibold text-v7-accent">Done</button></div>
      <div className="rise flex flex-col gap-[8px]">
        <h1 className="m-0 text-[36px] leading-[1.06] font-extrabold tracking-[-0.025em]">Get the most out of CHI.</h1>
        <p className="t-body m-0 text-v7-muted">Two short guides. Start with either.</p>
      </div>
      {(Object.keys(CHAPTERS) as ChapterId[]).map((id, i) => {
        const c = CHAPTERS[id];
        return (
          <button key={id} type="button" onClick={() => push(`tour/${id}`)}
            className={cx('rise relative flex min-h-[188px] flex-col overflow-hidden rounded-[26px] p-[22px] text-left text-white', i === 0 ? 'bg-v7-ink' : 'bg-v7-accent')}>
            <b className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.02em]">{c.title}</b>
            <span className="mt-[6px] max-w-[66%] text-[15px] leading-[1.4] opacity-90">{c.sub}</span>
            <span className="mt-auto pt-[16px] text-[13px] font-semibold opacity-90">{c.pages.length} pages{seen[id] ? ' · ✓ Seen' : ''}</span>
            <span aria-hidden="true" className="absolute -right-[14px] -bottom-[14px] opacity-90"><Mask src={i === 0 ? TRIBE_ICON.society : TRIBE_ICON.senses} size={120} color="rgba(255,255,255,.16)" /></span>
          </button>
        );
      })}
    </Page>
  );
}

/** A chapter: pages side by side (swipe or Continue), dots, Skip back to the contents. One route for the chapter, so Back leaves it. */
function Chapter({ id }: { id: ChapterId }) {
  const c = CHAPTERS[id], n = c.pages.length;
  const [i, setI] = useState(0);
  const pager = useRef<HTMLDivElement>(null);
  // the page Continue is heading to: quick taps during the slide go on from there, not from where the slide is now
  const target = useRef(0);
  const to = (k: number) => { const el = pager.current; if (!el || k < 0 || k >= n) return; target.current = k; setI(k); el.scrollTo({ left: k * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  useEffect(() => { const el = pager.current; if (!el) return; let raf = 0;
    // a swipe sets the page once the scroll stops (mid-slide positions would undo quick Continue taps)
    const on = () => { clearTimeout(raf); raf = window.setTimeout(() => { const k = Math.round(el.scrollLeft / el.clientWidth); target.current = k; setI(k); }, 120); };
    el.addEventListener('scroll', on, { passive: true }); return () => { el.removeEventListener('scroll', on); clearTimeout(raf); }; }, []);
  useEffect(() => { if (i === n - 1) seen[id] = true; }, [i, n, id]);
  const last = i === n - 1;
  return (
    <Page label={`${c.title}, page ${i + 1} of ${n}`} bare className="h-dvh gap-0 overflow-hidden px-0 pt-[max(var(--safe-top),14px)] pb-[max(var(--safe-bottom),18px)]">
      <div className="flex min-h-[44px] items-center justify-between px-[20px]">
        <span className="t-label-semibold text-v7-muted">{c.title}</span>
        <button type="button" onClick={() => back('tour')} className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-end t-label-semibold text-v7-accent">Skip</button>
      </div>
      <div ref={pager} tabIndex={0} aria-label={`${c.title} pages`} onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); to(target.current + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); to(target.current - 1); } }}
        className="v7-guide flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
        {c.pages.map((pg, k) => (
          <section key={k} aria-roledescription="page" aria-label={`${k + 1} of ${n}`} aria-hidden={k !== i || undefined}
            className={cx('flex w-full shrink-0 snap-start flex-col overflow-y-auto px-[28px]', k === i && 'g-on')}>
            <div className="flex min-h-[200px] flex-1 items-center justify-center py-[12px]">{pg.vis}</div>
            <div className="pb-[8px]">
              <span className="t-label-semibold mb-[8px] block text-v7-accent">{c.title}</span>
              <h2 className="m-0 mb-[10px] text-[32px] leading-[1.08] font-extrabold tracking-[-0.025em] [text-wrap:balance]">{pg.h}</h2>
              <p className="t-body m-0 text-v7-muted [text-wrap:pretty]">{pg.p}</p>
            </div>
          </section>
        ))}
      </div>
      <div className="flex flex-col items-center gap-[12px] px-[20px] pt-[14px]">
        <div aria-hidden="true" className="flex gap-[7px]">{c.pages.map((_, k) => <i key={k} className={cx('h-[7px] rounded-full transition-[width,background] duration-200', k === i ? 'w-[20px] bg-v7-ink' : 'w-[7px] bg-v7-line')} />)}</div>
        <PrimaryButton onClick={() => (last ? push('ask') : to(target.current + 1))}>{last ? 'Ask your first question' : 'Continue'}</PrimaryButton>
        {last && <button type="button" onClick={() => back('tour')} className="relative inline-flex min-h-[44px] items-center t-label-semibold text-v7-accent">Back to guides</button>}
      </div>
    </Page>
  );
}
