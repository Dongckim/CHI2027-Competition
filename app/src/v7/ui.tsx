// ARC v7 parts (Figma "ARC v7 · Components" 1119:446). Screens compose these; none of them reads data or the engine.
// Sizes follow Figma; where Figma is under the 44 px touch rule only the pressable area grows (shape unchanged).
import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { back, toTop } from './nav';
import agreeSvg from './icons/glyph-agree.svg?raw';
import dependsSvg from './icons/glyph-depends.svg?raw';
import angleSvg from './icons/glyph-angle.svg?raw';
import wildSvg from './icons/glyph-wild.svg?raw';
import pickSvg from './icons/glyph-pick.svg?raw';
import themeSvg from './icons/glyph-theme.svg?raw';
import heartSvg from './icons/heart.svg?raw';
import heartFilledSvg from './icons/heart-filled.svg?raw';
import moreSvg from './icons/more.svg?raw';
import shareSvg from './icons/share.svg?raw';
import tabHomeSvg from './icons/tab-home.svg?raw';
import tabSearchSvg from './icons/tab-search.svg?raw';
import tabMyChiSvg from './icons/tab-mychi.svg?raw';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// The icons are Figma's own SVGs with their colour set to currentColor, so one file serves the coloured and white tones.
function Svg({ svg, size, className }: { svg: string; size: number; className?: string }) {
  const sized = svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);
  return <span aria-hidden="true" className={cx('v7-icon inline-flex shrink-0', className)} dangerouslySetInnerHTML={{ __html: sized }} />;
}

// ── Kinds: the four mixes and a theme. Colour + glyph + name always together (never colour alone) ──
export type Kind = 'agree' | 'depends' | 'angle' | 'wild' | 'theme' | 'pick';
export const KIND: Record<Kind, { name: string; svg: string; color: string; sub: string }> = {
  agree: { name: 'Closest', svg: agreeSvg, color: 'var(--v7-agree)', sub: 'Talks that study what you asked most directly' },
  depends: { name: 'In another setting', svg: dependsSvg, color: 'var(--v7-depends)', sub: 'The same idea under other conditions' },
  angle: { name: 'Another lens', svg: angleSvg, color: 'var(--v7-angle)', sub: 'Other people, measures or ways of looking' },
  wild: { name: 'Wildcard', svg: wildSvg, color: 'var(--v7-wild)', sub: 'Outside your question, worth a look' },
  theme: { name: 'Theme', svg: themeSvg, color: 'var(--v7-accent)', sub: '' },
  // your own folder in the question, made by the first + in Search (사용자 12/03); ink, not an angle colour
  pick: { name: 'Yours', svg: pickSvg, color: 'var(--v7-ink)', sub: 'Talks you added' }, // tag and glyph blue (Figma 1119:632); the tile cover is slate
};
const THEME_COVER = ['var(--v7-theme-1)', 'var(--v7-theme-2)', 'var(--v7-theme-3)'];

export function Glyph({ kind, tone = 'color', size = 24 }: { kind: Kind; tone?: 'color' | 'white'; size?: number }) {
  return <span className="inline-flex" style={{ color: tone === 'white' ? '#fff' : KIND[kind].color }}><Svg svg={KIND[kind].svg} size={size} /></span>;
}

export function Tag({ kind }: { kind: Kind }) {
  return (
    <span className="t-label-tag inline-flex items-center gap-[5px]" style={{ color: KIND[kind].color }}>
      <Glyph kind={kind} size={12} />{KIND[kind].name}
    </span>
  );
}

// ── Actions ──
// a link-like control drawn at its text height (Figma 25 px) and pressed over 44 px: the ::before reaches 10 px above and below
const HIT = 'relative before:absolute before:-inset-y-[10px] before:inset-x-0 before:content-[""]';
type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode };

/** Disabled: grey with grey words (5.3:1), not a faded blue that reads as broken; `why` puts the reason one line above
 *  (사용자 결정 「비활성 주 버튼: 회색 바탕 + 회색 글자, 버튼 위에 이유 한 줄」). */
export function PrimaryButton({ size = 'large', className, why, ...p }: Btn & { size?: 'large' | 'small'; why?: string }) {
  const button = (
    <button data-v7-button type="button" {...p} className={cx('inline-flex items-center justify-center gap-[6px] rounded-full bg-v7-accent text-v7-on-accent disabled:bg-[#e8ebf0] disabled:text-v7-muted',
      size === 'large' ? 't-label-button min-h-[46px] w-full p-[14px]' : 't-label-action min-h-[44px] px-[18px] py-[11px]', className)} />
  );
  if (!p.disabled || !why) return button;
  return <span className={cx('flex flex-col gap-[6px]', size === 'large' ? 'w-full text-center' : 'items-start')}><span className="t-fine text-v7-muted">{why}</span>{button}</span>;
}

export function SecondaryButton({ className, ...p }: Btn) {
  return <button data-v7-button type="button" {...p} className={cx('t-label-button inline-flex min-h-[46px] w-full items-center justify-center rounded-full border border-v7-line bg-v7-card p-[14px] text-v7-ink', className)} />;
}

export function GhostButton({ className, ...p }: Btn) {
  return <button data-v7-button type="button" {...p} className={cx('t-label-small inline-flex min-h-[44px] items-center justify-center rounded-full border border-v7-line bg-v7-card px-[14px] py-[10px] text-v7-ink', className)} />;
}

export function PillButton({ className, ...p }: Btn) {
  return <button data-v7-button type="button" {...p} className={cx('t-label-semibold inline-flex min-h-[44px] items-center justify-center rounded-full px-[16px] py-[10px] text-v7-muted', className)} />;
}

export function Back({ onClick, label = 'Back' }: { onClick?: () => void; label?: string }) {
  return (
    <button data-v7-button type="button" onClick={onClick ?? (() => back())} className={cx(HIT, 't-label-semibold -ml-[10px] inline-flex min-h-[25px] items-center self-start px-[10px] text-v7-accent')}>
      ‹ {label}
    </button>
  );
}

export function TextLink({ onClick, children, arrow = true }: { onClick: () => void; children: ReactNode; arrow?: boolean }) {
  return <button data-v7-button type="button" onClick={onClick} className={cx(HIT, 't-label-semibold inline-flex min-h-[25px] items-center text-left text-v7-accent')}>{children}{arrow && ' ›'}</button>;
}

// Chip (Body/Small) and Segment (Label/Semibold) look alike; Segment is one choice of a few, Chip toggles.
export function Chip({ selected, children, ...p }: Btn & { selected: boolean }) {
  return (
    <button data-v7-button type="button" aria-pressed={selected} {...p} className={cx('t-body-small relative inline-flex min-h-[35px] min-w-[44px] items-center justify-center rounded-full border px-[12px] py-[7px] before:absolute before:-inset-y-[5px] before:inset-x-0 before:content-[""]',
      // selected: ink outline + ✓, not a solid black fill (사용자 결정 「선택 칩은 검은 채움 대신 진한 테두리 + ✓」)
      selected ? 'gap-[4px] border-[1.5px] border-v7-ink bg-v7-card font-semibold text-v7-ink' : 'border-v7-line bg-v7-card text-v7-ink')}>{selected && <span aria-hidden="true">✓</span>}{children}</button>
  );
}

/** A segmented control: a grey track, the chosen part a white pill that slides there (사용자 12/03, screenshot of By mix | By day). */
export function Segments<T extends string>({ options, value, onChange, label }: { options: { id: T; name: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const i = Math.max(0, options.findIndex(o => o.id === value)), n = options.length;
  return (
    <div role="tablist" aria-label={label} className="relative flex rounded-[12px] bg-[#eceef2] p-[3px]">
      <span aria-hidden="true" className="absolute inset-y-[3px] left-[3px] rounded-[9px] bg-v7-card shadow-[0_1px_3px_rgba(20,25,40,.14),0_0_0_0.5px_rgba(20,25,40,.06)] transition-transform duration-[250ms] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
        style={{ width: `calc((100% - 6px) / ${n})`, transform: `translateX(${i * 100}%)` }} />
      {options.map(o => (
        <button data-v7-button data-v7-wrap key={o.id} type="button" role="tab" aria-selected={o.id === value} onClick={() => onChange(o.id)}
          className={cx('relative z-[1] inline-flex min-h-[38px] flex-1 basis-0 items-center justify-center rounded-[9px] px-[8px] text-center text-[15px] leading-[1.2] font-semibold transition-colors before:absolute before:-inset-y-[3px] before:inset-x-0 before:content-[""]',
            o.id === value ? 'text-v7-ink' : 'text-[#4d5363]')}>{o.name}</button>
      ))}
    </div>
  );
}

const ICON = { heart: heartSvg, 'heart-filled': heartFilledSvg, more: moreSvg, share: shareSvg };
/** `compact`: a top-bar icon drawn at Figma's 32 px, still pressed over 44 px (::before). Rows keep 44 px boxes side by side. */
export function IconButton({ icon, label, className, compact, ...p }: Omit<Btn, 'children'> & { icon: keyof typeof ICON; label: string; compact?: boolean }) {
  return (
    <button type="button" aria-label={label} {...p} className={cx('v7-press inline-flex shrink-0 items-center justify-center rounded-[8px]', compact ? 'size-[44px] -m-[6px]' : 'size-[44px]', icon === 'heart-filled' ? 'text-v7-accent' : 'text-v7-ink', className)}>
      <Svg svg={ICON[icon]} size={20} />
    </button>
  );
}

/** Share where the question is read (UX review 12/02: the top-bar icon alone was easy to miss). Outline, not blue: the
 *  mixes stay the first thing to tap. */
export function ShareButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button data-v7-button data-v7-wrap type="button" onClick={onClick} className="v7-press t-label-semibold inline-flex min-h-[44px] w-full items-center justify-center gap-[8px] rounded-full border-[1.5px] border-v7-ink bg-v7-card px-[16px] py-[10px] text-v7-ink">
      <Svg svg={ICON.share} size={18} />{children}
    </button>
  );
}

export function SaveButton({ saved, onToggle, title }: { saved: boolean; onToggle: () => void; title: string }) {
  return <IconButton icon={saved ? 'heart-filled' : 'heart'} label={saved ? `Saved: ${title}` : `Save ${title}`} aria-pressed={saved} onClick={onToggle} />;
}

export function Checkbox({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden="true" className={cx('inline-flex size-[20px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px]', checked ? 'border-v7-accent bg-v7-accent text-white' : 'border-v7-muted bg-v7-card')}>
      {checked && <Glyph kind="agree" tone="white" size={14} />}
    </span>
  );
}

// ── Content ──
export function LiveBadge() {
  return <span className="t-micro inline-flex items-center gap-[4px] rounded-full bg-v7-live px-[7px] py-[2px] text-white"><span className="size-[6px] rounded-full bg-white" />Live</span>;
}

export function Toast({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <div role="status" className="t-body-small flex w-full items-center gap-[10px] rounded-[12px] bg-v7-ink px-[14px] py-[2px] text-v7-app shadow-[0_12px_17px_rgba(20,25,40,0.14)]">
      <p className="min-w-0 flex-1 py-[9px]">{children}</p>
      {action && <button type="button" onClick={onAction} className="t-label-small min-h-[44px] min-w-[44px] shrink-0 text-[#aebcff]">{action}</button>}
    </div>
  );
}

// Input: Single (48 px) or Multi (88 px). Body/Input 16 px so iOS does not zoom.
export function Field({ label, multi, value, onChange, placeholder, onEnter, autoFocus, landing }: {
  label: string; multi?: boolean; value: string; onChange: (v: string) => void; placeholder?: string; onEnter?: () => void; autoFocus?: boolean;
  landing?: boolean; // the screen's focus after a move (Page), instead of its title
}) {
  const cls = 't-body-input w-full rounded-[14px] border border-v7-line bg-v7-card px-[14px] py-[12px] text-v7-ink placeholder:text-v7-muted focus:border-v7-accent';
  return multi
    ? <textarea aria-label={label} data-v7-focus={landing || undefined} value={value} placeholder={placeholder} autoFocus={autoFocus} rows={3} onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && onEnter) { e.preventDefault(); onEnter(); } }} className={cx(cls, 'min-h-[88px] resize-none')} />
    : <input aria-label={label} data-v7-focus={landing || undefined} value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && onEnter) onEnter(); }} className={cx(cls, 'h-[48px]')} />;
}

// ── Lists ──
export function Option({ title, sub, selected, onClick }: { title: string; sub?: string; selected?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={cx('flex w-full flex-col gap-[4px] rounded-[12px] bg-v7-card px-[14px] py-[12px] text-left', selected ? 'border-2 border-v7-accent' : 'border border-v7-line')}>
      <span className="t-body text-v7-ink">{title}</span>
      {sub && <span className="t-fine text-v7-muted">{sub}</span>}
    </button>
  );
}

export function Avatars({ initials, onCover = true }: { initials: string[]; onCover?: boolean }) {
  return (
    <span aria-hidden="true" className="flex">
      {initials.slice(0, 3).map((t, i) => (
        <span key={i} className={cx('-mr-[3px] inline-flex size-[26px] items-center justify-center rounded-full border-[1.5px] text-[12px] leading-none font-bold tracking-[-0.02em] last:mr-0',
          onCover ? 'border-[var(--v7-white-55)] bg-[rgba(0,0,0,0.28)] text-white' : 'border-v7-card bg-v7-line text-v7-ink')}>{t}</span>
      ))}
    </span>
  );
}

// Mix tile (172 × 196 at 390 wide): coloured cover, glyph, kind, title, line, avatars and when. Pending = grey placeholder.
// Opening it names this tile `mix-cover` for the View Transition, so it grows into the mix's cover (15).
export function MixTile({ kind, title, sub, initials, when, onOpen, themeIndex = 0, className }: {
  kind: Kind; title: string; sub?: string; initials: string[]; when: string; onOpen: () => void; themeIndex?: number; className?: string;
}) {
  const cover = kind === 'theme' ? THEME_COVER[themeIndex % 3] : KIND[kind].color;
  return (
    <button type="button" onClick={e => { (e.currentTarget as HTMLElement).style.viewTransitionName = 'mix-cover'; onOpen(); }}
      className={cx('v7-press flex min-h-[196px] flex-col justify-between rounded-[16px] p-[12px] text-left text-white', className)} style={{ background: cover }}>
      <span className="flex flex-col gap-[4px]">
        <span className="mb-[4px] inline-flex size-[34px] items-center justify-center rounded-[10px] bg-[var(--v7-white-18)]"><Glyph kind={kind} tone="white" size={20} /></span>
        {/* the kind's name only where the title does not already say it (V12 P1-10: IN ANOTHER SETTING / In another setting) */}
        {(kind === 'theme' || kind === 'pick') && <span className="t-micro">{KIND[kind].name}</span>}
        <span className="t-title-tile">{title}</span>
        {(sub ?? KIND[kind].sub) && <span className="t-fine line-clamp-3">{sub ?? KIND[kind].sub}</span>}
      </span>
      {/* avatars over the count: side by side they wrapped "4 talks · Mon, / Tue" unevenly in a half-width tile */}
      <span className="mt-[10px] flex flex-col items-start gap-[6px]">
        <Avatars initials={initials} />
        <span className="t-label-meta">{when}</span>
      </span>
    </button>
  );
}

export function PendingTile() {
  return <div aria-hidden="true" className="min-h-[196px] rounded-[16px] bg-v7-line" />;
}

// Talk row: tag, title (Title/Row), when · room · walk, one line why. Trailing: save, save + more, or a checkbox (21 Pick).
export type RowAction = { label: string; run: () => void };
/** A talk row as big apps do it (사용자 12/03 「B로 가자」, designer.md §47): tap = open, one trailing ＋/✓, swipe → = ♡ Save,
 *  swipe ← = Remove / Not relevant, hold = the menu. A visually hidden "More for …" button (shown on focus) is the same menu
 *  for a keyboard or a screen reader. Swipes that start at a screen edge are left to the phone's back gesture (nav.ts). */
export function TalkRow({ kind, title, meta, why, onOpen, saved, onSave, added, onAdd, addTo, addIcon, onMore, swipeLeft, checked, onCheck, live, note, mark }: {
  kind?: Kind; title: string; meta: string; why?: string; onOpen?: () => void; live?: boolean; addTo?: string; addIcon?: 'add' | 'pick';
  saved?: boolean; onSave?: () => void; added?: boolean; onAdd?: () => void; onMore?: () => void; swipeLeft?: RowAction; checked?: boolean; onCheck?: () => void;
  note?: ReactNode; mark?: ReactNode;
}) {
  const right: RowAction | undefined = onSave ? { label: saved ? 'Unsave' : 'Save', run: onSave } : undefined;
  // the drag moves the row by style, not React state: no re-render per finger move (사용자 12/03 「슬라이드를 좀 자연스럽게 … 살짝 버벅이는」)
  const rowEl = useRef<HTMLDivElement>(null), leftEl = useRef<HTMLDivElement>(null), rightEl = useRef<HTMLDivElement>(null);
  const g = useRef<{ x: number; y: number; mode: 'wait' | 'swipe' | 'menu' | 'none'; id: number; timer: number; dx: number; lx: number; lt: number; v: number; raf: number } | null>(null);
  const swallow = useRef(false), menuAt = useRef(0);
  const COMMIT = 84, EASE = 'cubic-bezier(.2,.8,.2,1)';
  const menu = () => { if (!onMore || performance.now() - menuAt.current < 800) return; menuAt.current = performance.now(); navigator.vibrate?.(8); onMore(); };
  const paint = (dx: number, ms = 0) => {
    const row = rowEl.current; if (!row) return;
    const tr = ms ? `transform ${ms}ms ${EASE}` : 'none', wr = ms ? `width ${ms}ms ${EASE}` : 'none';
    row.style.transition = tr; row.style.transform = dx ? `translate3d(${dx}px,0,0)` : '';
    row.style.background = dx || ms ? 'var(--v7-app)' : '';
    // the moving row keeps an edge, so its words never run into the action behind it (사용자 12/04 「Remove 영역이랑 체크 표시
    // 부분이랑 너무 붙어있고 … Saved도 … 글자랑 너무 붙어있」)
    row.style.boxShadow = dx ? (dx > 0 ? '-1px 0 0 var(--v7-line), -8px 0 16px -6px rgba(20,25,40,.18)' : '1px 0 0 var(--v7-line), 8px 0 16px -6px rgba(20,25,40,.18)') : '';
    for (const [el, w, on] of [[rightEl.current, Math.max(dx, 0), dx >= COMMIT], [leftEl.current, Math.max(-dx, 0), dx <= -COMMIT]] as const) {
      if (!el) continue; el.style.transition = wr; el.style.width = `${w}px`; el.style.visibility = w ? 'visible' : 'hidden';
      // the word sits in the middle of the open space and only shows once there is room around it
      const label = el.firstChild as HTMLElement | null;
      label?.style.setProperty('opacity', String(on ? 1 : Math.max(0, Math.min(0.75, (w - label.offsetWidth - 24) / 40))));
    }
  };
  const settle = (to: number, then?: () => void, ms = 260) => { paint(to, ms); window.setTimeout(() => { if (to === 0) paint(0); then?.(); }, ms); };
  const body = (
    <>
      {(kind || live) && <span className="flex items-center gap-[6px]">{live && <LiveBadge />}{kind && <Tag kind={kind} />}</span>}
      <span className="t-title-row text-v7-ink">{title}</span>
      <span className="t-fine text-v7-muted">{meta}{saved ? <> · <span className="text-v7-ink">♥ Saved</span></> : null}</span>
      {why && <span className="t-fine line-clamp-2 text-v7-ink">{why}</span>}
      {note && <span className="t-fine text-v7-muted">{note}</span>}
    </>
  );
  if (onCheck) {
    return (
      <button type="button" role="checkbox" aria-checked={!!checked} onClick={onCheck} className="flex w-full items-start gap-[10px] border-b border-v7-line py-[12px] text-left">
        <span className="pt-[2px]"><Checkbox checked={!!checked} /></span>
        <span className="flex min-w-0 flex-1 flex-col gap-[4px]">{body}</span>
      </button>
    );
  }
  const down = (e: React.PointerEvent) => {
    if (e.pointerType !== 'touch' || e.clientX < 28 || e.clientX > innerWidth - 28) return;
    const timer = window.setTimeout(() => { if (g.current?.mode === 'wait') { g.current.mode = 'menu'; swallow.current = true; menu(); } }, 480);
    g.current = { x: e.clientX, y: e.clientY, mode: 'wait', id: e.pointerId, timer, dx: 0, lx: e.clientX, lt: e.timeStamp, v: 0, raf: 0 };
  };
  const move = (e: React.PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return;
    const ddx = e.clientX - s.x, ddy = e.clientY - s.y;
    if (s.mode === 'wait') {
      if (Math.abs(ddx) > 8 && Math.abs(ddx) > Math.abs(ddy) * 1.2 && (ddx > 0 ? right : swipeLeft)) { s.mode = 'swipe'; s.x += Math.sign(ddx) * 8; clearTimeout(s.timer); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }
      else if (Math.abs(ddx) > 8 || Math.abs(ddy) > 8) { s.mode = 'none'; clearTimeout(s.timer); }
    }
    if (s.mode !== 'swipe') return;
    const raw = e.clientX - s.x, has = raw > 0 ? right : swipeLeft, d = has ? raw : raw * 0.15; // the side with nothing to do only gives a little
    s.dx = Math.abs(d) > COMMIT ? Math.sign(d) * (COMMIT + (Math.abs(d) - COMMIT) * 0.4) : d; // past the line it pulls, like iOS Mail
    const dt = e.timeStamp - s.lt; if (dt > 0) s.v = 0.8 * ((e.clientX - s.lx) / dt) + 0.2 * s.v; s.lx = e.clientX; s.lt = e.timeStamp;
    if (!s.raf) s.raf = requestAnimationFrame(() => { s.raf = 0; paint(s.dx); });
  };
  const up = () => {
    const s = g.current; g.current = null; if (!s) return;
    clearTimeout(s.timer); cancelAnimationFrame(s.raf);
    if (s.mode !== 'swipe') return;
    swallow.current = true;
    // a quick flick counts too: past 40 px moving faster than 0.5 px/ms in the same direction
    const go = (dir: number) => Math.sign(s.dx) === dir && (Math.abs(s.dx) >= COMMIT || (Math.abs(s.dx) > 40 && s.v * dir > 0.5));
    if (go(1) && right) settle(0, right.run, 300); // a save keeps the row: it springs back, the toast says Saved
    else if (go(-1) && swipeLeft) { const w = rowEl.current?.offsetWidth ?? 390; settle(-w, () => { swipeLeft.run(); paint(0); }, 220); } // a remove slides away first
    else settle(0);
  };
  const cancel = () => { const s = g.current; g.current = null; if (!s) return; clearTimeout(s.timer); cancelAnimationFrame(s.raf); if (s.mode === 'swipe') settle(0); };
  return (
    <div className="relative overflow-hidden border-b border-v7-line">
      {right && <div ref={rightEl} aria-hidden="true" className="invisible absolute inset-y-0 left-0 flex w-0 items-center justify-center overflow-hidden bg-v7-ink t-label-semibold whitespace-nowrap text-white"><span className="opacity-0">♥ {right.label}</span></div>}
      {swipeLeft && <div ref={leftEl} aria-hidden="true" className="invisible absolute inset-y-0 right-0 flex w-0 items-center justify-center overflow-hidden bg-v7-live t-label-semibold whitespace-nowrap text-white"><span className="opacity-0">{swipeLeft.label}</span></div>}
      <div ref={rowEl} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
        onClickCapture={e => { if (swallow.current) { swallow.current = false; e.preventDefault(); e.stopPropagation(); } }}
        onContextMenu={e => { if (!onMore) return; e.preventDefault(); swallow.current = g.current != null; if (g.current) { clearTimeout(g.current.timer); g.current.mode = 'menu'; } menu(); }}
        className="relative flex items-start gap-[4px] py-[12px] select-none [-webkit-touch-callout:none] [touch-action:pan-y] will-change-transform">
        {mark}
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col gap-[4px] text-left">{body}</button>
        {onAdd && <AddButton added={!!added} onToggle={onAdd} title={title} to={addTo} icon={addIcon} />}
        {onMore && <button type="button" aria-label={`More for ${title}`} onClick={onMore} className="sr-only focus:not-sr-only focus:inline-flex focus:size-[44px] focus:shrink-0 focus:items-center focus:justify-center"><Svg svg={ICON.more} size={20} /></button>}
      </div>
    </div>
  );
}

/** + Add / ✓ Added: the one way a suggestion becomes your day (사용자 결정 4). Done reads as done: ink outline and ✓, not a fill. */
// a folder with ＋: into a question's My picks (Search only), not your day (사용자 12/04 (B))
const FOLDER_PLUS = <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M12 10.5v5M9.5 13h5" /></svg>;
export function AddButton({ added, onToggle, title, to = 'your day', icon = 'add' }: { added: boolean; onToggle: () => void; title: string; to?: string; icon?: 'add' | 'pick' }) {
  // one round ＋ / ✓ at the end of the row (사용자 12/03 B): 36 px drawn, 44 px to press; done reads as done (ink, ✓)
  return (
    // the button itself is 44 × 44 (a 36 px circle drawn inside; the negative margin keeps the row's layout as it was)
    <button type="button" aria-pressed={added} onClick={onToggle} className="v7-press -m-[4px] mt-[-2px] inline-grid size-[44px] shrink-0 place-items-center">
      <span aria-hidden="true" className={`grid size-[36px] place-items-center rounded-full text-[20px] leading-none font-semibold ${added ? 'bg-v7-ink text-white' : 'border border-v7-line bg-v7-card text-v7-accent'}`}>{added ? '✓' : icon === 'pick' ? FOLDER_PLUS : '+'}</span>
      {/* the name says what it does and to which talk */}
      <span className="sr-only">{added ? `Added, in ${to}: ${title}` : `Add to ${to}: ${title}`}</span>
    </button>
  );
}

// ── Chrome ──
export type TabId = 'home' | 'search' | 'mychi';
const TABS: { id: TabId; name: string; svg: string; href: string }[] = [
  { id: 'home', name: 'Home', svg: tabHomeSvg, href: '#/v7/home' },
  { id: 'search', name: 'Search', svg: tabSearchSvg, href: '#/v7/search' },
  { id: 'mychi', name: 'My CHI', svg: tabMyChiSvg, href: '#/v7/mychi' },
];

export function TabBar({ active }: { active: TabId }) {
  return (
    <nav aria-label="Main" className="border-t border-v7-line bg-v7-card pb-[var(--safe-bottom)]">
      <ul className="flex">
        {TABS.map(t => (
          <li key={t.id} className="flex-1">
            <a href={t.href} aria-current={t.id === active ? 'page' : undefined}
              // the tab you are on, tapped again: back to its top (iOS), not a second copy of the same screen
              onClick={e => { if (t.id === active && location.hash.split('~arc=')[0] === t.href) { e.preventDefault(); toTop(); } }}
              className={cx('flex min-h-[54px] flex-col items-center gap-[3px] pt-[9px] pb-[11px]', t.id === active ? 'text-v7-ink' : 'text-v7-muted')}>
              <Svg svg={t.svg} size={22} />
              <span className={cx('t-label-tab', t.id === active && 'font-bold')}>{t.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Mini player above the tab bar: the next talk in My day, or the one on now (red, Ask).
export function MiniPlayer({ live, line, title, onOpen, action, onAction }: { live?: boolean; line: string; title: string; onOpen: () => void; action: string; onAction: () => void }) {
  return (
    <div className="px-[8px] pb-[8px]">
      <div className={cx('v7-mini flex items-center gap-[10px] rounded-[12px] px-[10px] py-[3px]', live ? 'bg-v7-live text-white' : 'bg-v7-ink text-v7-app')}>
        <button type="button" onClick={onOpen} className="flex min-h-[44px] min-w-0 flex-1 flex-col justify-center gap-px overflow-hidden py-[6px] text-left leading-[1.2]">{/* WebKit: a button does not shrink below its text unless it clips */}
          <span className="flex items-center gap-[6px] text-[12px]">{live && <span aria-hidden="true" className="v7-pulse size-[6px] rounded-full bg-white" />}{line}</span>
          <span className="t-label-semibold block w-full truncate">{title}</span>
        </button>
        {action && <button type="button" onClick={onAction} className="relative shrink-0 rounded-full border border-current px-[10px] py-[5px] text-[12px] leading-[1.2] before:absolute before:-inset-x-[8px] before:-inset-y-[10px] before:content-['']">{action}</button>}
      </div>
    </div>
  );
}
