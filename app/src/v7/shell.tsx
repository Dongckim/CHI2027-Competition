// v7 screen frame and shared behaviour: the page (staggered rise on entry), shelves and cards, the bottom sheet and the
// full-screen overlay, the toast with Undo, count-up numbers, the open question with its mixes, and the next talk in My day.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Splash, firstDrawn, markFirstDrawn } from '../splash';
import { useArcs, saveArc } from '../arc/store';
import { engineFor, type Arc } from '../engine';
import { useNow } from '../clock.js';
import { EDITION } from '../data/load';
import { isAutoDemo, DEMO_TZ } from '../arc/demoClock';
import { venueClock } from '../time.js';
import { heardOf } from '../arc/draft.js';
import { useDevice } from '../state/useDevice';
import { useRoute } from '../router';
import { MiniPlayer, TabBar, TalkRow, PrimaryButton, SecondaryButton, Checkbox, type TabId } from './ui';
import { useV7, setWild, toggleSaved, addToDay, removeFromDay, mineOf, setCurrent, addPick, removePick } from './state';
import { clashWith } from './overlap.js';
import { useProgramme, type Programme, type Talk } from './programme';
import { mixesOf, modeOf, picksMix, type Mix } from './mixes';
import { push, tab, useV7Route } from './nav';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ── App bar: the same first line on every screen — ARC on the left and, outside CHI 2027, the demo note on the right
// (CLAUDE.md 데모 시계; 사용자 결정 「01 "CHI 2027" 유지. 데모 배너 "Running on the CHI 2026 programme" 보이는지 확인」,
// 사용자 「맨 위에 arc 그 부분도 매 페이지마다 동일하게 있어야」). One quiet line instead of a boxed banner. ──
export function AppBar({ className }: { className?: string }) {
  const now = useNow();
  const year = EDITION.replace(/\D/g, '');
  const when = isAutoDemo() ? ` · ${new Intl.DateTimeFormat('en-GB', { timeZone: DEMO_TZ, weekday: 'short' }).format(now)} ${venueClock(now, DEMO_TZ)}` : '';
  return (
    <div className={cx('flex min-h-[20px] items-center justify-between gap-[12px]', className)}>
      <span className="t-eyebrow text-v7-muted">ARC</span>
      {EDITION !== 'chi2027' && <p role="note" className="t-fine text-right text-v7-muted">Running on the CHI {year} programme{when}</p>}
    </div>
  );
}

/** The licence line the programme data needs (CLAUDE.md 출처 표기): under each tab, on 01 and on a talk. */
// the credit line, and Privacy under it on every page that has one (사용자 12/04)
export const Credit = () => <p className="t-fine mt-auto pt-[16px] text-v7-muted">Programme data © ACM CHI {EDITION.replace(/\D/g, '')}, licensed under CC BY-NC-SA 4.0. ARC is unofficial. <a href="https://github.com/Dongckim/CHI2027-Competition" target="_blank" rel="noreferrer" className="relative font-semibold text-v7-accent underline before:absolute before:-inset-y-[15px] before:-inset-x-[6px] before:content-['']">Open source</a> · <button type="button" onClick={() => push('privacy')} className="relative font-semibold text-v7-accent underline before:absolute before:-inset-y-[15px] before:-inset-x-[6px] before:content-['']">Privacy</button></p>;

// ── Page ──
// Screens opened from a tab keep the tab bar and the mini player under them (prototype inApp); the tab they came from stays lit.
// Find each other and live translation are full-screen moments, so they have none.
const IN_APP = /^(q|mix|r|person|org|session)\/|^talk\/[^/]+(\/ask)?$/; // person, org, session: from Search, keep the tab bar
let lastTab: TabId = 'home';
/** A screen. Children marked `rise` come in one after another (prototype .rise, 45 ms apart; still with reduced motion). */
export function Page({ children, className, label, tabs, bg, bare }: { children: ReactNode; className?: string; label: string; tabs?: TabId; bg?: string; bare?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { ref.current?.querySelectorAll<HTMLElement>('.rise').forEach((el, i) => el.style.setProperty('--i', String(Math.min(i, 8)))); });
  useEffect(() => { markFirstDrawn(); }, []);
  // the very first screen comes in as one piece after the splash, not part by part (사용자 12/04 「component 별로 뚝뚝 끊겨서」)
  const [first] = useState(() => !firstDrawn);
  const route = useV7Route(), head = route.split('/')[0];
  // after a move, focus goes to the new screen's title (or its field), so a screen reader says where you are; focus had
  // stayed on <body> (V13 fresh judge). Not on the first screen, and never by scrolling: Back keeps its place.
  useEffect(() => {
    const main = ref.current;
    if (first || !main || main.contains(document.activeElement)) return;
    const to = main.querySelector<HTMLElement>('[data-v7-focus]') ?? main.querySelector<HTMLElement>('h1') ?? main;
    if (!to.matches('input, textarea, button, a, [tabindex]')) to.setAttribute('tabindex', '-1');
    to.focus({ preventScroll: true });
  }, [route]); // eslint-disable-line react-hooks/exhaustive-deps
  if (tabs) lastTab = tabs;
  const inApp = tabs ?? (IN_APP.test(route) || head === 'present' ? lastTab : null);
  // one <main>, with its ref (the staggered entry reads it): the app bar on top (not on a full-screen moment), the credit under a tab
  const main = (
    <main ref={ref} aria-label={label} className={cx('v7-page flex flex-1 flex-col gap-[12px] px-[18px] pt-[max(var(--safe-top),14px)] pb-[28px]', first && 'v7-first', className)} style={bg ? { background: bg } : undefined}>
      {!bare && <AppBar className={tabs ? '-mb-[10px]' : undefined} />}
      {/* under a tab the content takes at least the screen, so the credit starts below it: a page that loads or fills in (Home
          after Loading…, search results) no longer pushes the credit down in view (CLS 0.16 / 0.05 → 0; 사용자 12/03 「자리 미리 확보」) */}
      {tabs ? <div className="flex min-h-[100dvh] flex-col gap-[12px]">{children}</div> : children}
      {tabs && <Credit />}
    </main>
  );
  if (!inApp) return <div className="flex min-h-dvh flex-col">{main}</div>;
  return <InAppCtx.Provider value><div className="flex min-h-dvh flex-col">{main}<TabChrome active={inApp} /></div></InAppCtx.Provider>;
}

/** While a screen's code is still coming, a tab screen keeps its tab bar and Up next: they used to vanish for a frame or more on
 *  quick tab taps (사용자 12/04 「3개의 버튼을 연달아 누르면 하단에 Up next부분이랑 nav bar가 버벅」). */
export function PageFallback() {
  const route = useV7Route(), head = route.split('/')[0];
  const tab = (['home', 'search', 'mychi'] as TabId[]).find(t => t === head) ?? (IN_APP.test(route) ? lastTab : null);
  if (!tab) return firstDrawn ? <div className="min-h-dvh" /> : <Splash />; // only the very first screen waits on the launch screen; later moves never flash it
  return <div className="flex min-h-dvh flex-col"><div className="flex-1" />{tab && <TabChrome active={tab} />}</div>;
}

// ── Bottom action (사용자 결정 「시작 단계 주 버튼 모두 화면 맨 아래 고정. 키보드 열리면 키보드 바로 위」) ──
// Sticky at the end of the page: at the bottom of the screen while the content is short or scrolls under it, and lifted
// over the on-screen keyboard (visualViewport: the keyboard shrinks the visual viewport, not the layout one, on iOS).
function useKeyboardInset() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const f = () => setH(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener('resize', f); vv.addEventListener('scroll', f); f();
    return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); };
  }, []);
  return h;
}
const InAppCtx = createContext(false);
/** The screen's main button(s), pinned to the bottom: over the keyboard when it is open, else on top of the tab bar and
 *  mini player on a screen that has them (16), else over the safe area. The page passes `className="pb-0"` to Page.
 *  Its height is --v7-action, so a toast sits above it. */
export function BottomAction({ children, row }: { children: ReactNode; row?: boolean }) {
  const kb = useKeyboardInset(), inApp = useContext(InAppCtx);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const set = () => document.documentElement.style.setProperty('--v7-action', `${el.offsetHeight}px`);
    set(); const ro = new ResizeObserver(set); ro.observe(el);
    return () => { ro.disconnect(); document.documentElement.style.setProperty('--v7-action', '0px'); };
  }, []);
  return (
    <div ref={ref} className={cx('sticky z-10 mt-auto -mx-[18px] flex gap-[10px] bg-v7-app px-[18px] pt-[12px] before:pointer-events-none before:absolute before:inset-x-0 before:-top-[20px] before:h-[20px] before:bg-[linear-gradient(to_top,var(--v7-app),transparent)] before:content-[""]',
      row ? 'flex-row flex-wrap items-center' : 'flex-col items-center')}
      style={{ bottom: kb || (inApp ? 'var(--v7-chrome, 0px)' : 0), paddingBottom: kb || inApp ? 12 : 'max(var(--safe-bottom), 16px)' }}>
      {children}
    </div>
  );
}

export const Eyebrow = ({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) =>
  <span className={cx('t-eyebrow text-v7-muted', className)} style={style}>{children}</span>;
export const Lead = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cx('t-body text-v7-muted', className)}>{children}</p>;
export const Fine = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cx('t-fine text-v7-muted', className)}>{children}</p>;

export function Shelf({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return <div className="rise flex items-center justify-between gap-[8px] pt-[12px]"><h2 id={id} className="text-[17px] leading-[1.25] font-extrabold">{title}</h2>{action}</div>;
}
export function Card({ children, className, onClick, label }: { children: ReactNode; className?: string; onClick?: () => void; label?: string }) {
  const cls = cx('rise flex w-full flex-col gap-[6px] rounded-[16px] border border-v7-line bg-v7-card p-[14px] text-left text-v7-ink', className);
  return onClick ? <button type="button" aria-label={label} onClick={onClick} className={cls}>{children}</button> : <div className={cls}>{children}</div>;
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="rise t-body py-[8px] text-v7-muted">{children}</p>;

// ── Overlays ──
/** Bottom sheet: scrim, grab bar, Escape and the scrim close it; focus moves in and back. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // closing slides the sheet down and fades the scrim (260 ms) before it leaves the page; it used to vanish at once
  const [shown, setShown] = useState(open);
  const kids = useRef(children);
  if (open) kids.current = children; // what was on the sheet stays on it while it slides away
  if (open && !shown) setShown(true);
  useEffect(() => {
    if (open || !shown) return;
    const t = setTimeout(() => setShown(false), reducedMotion() ? 0 : 260);
    return () => clearTimeout(t);
  }, [open, shown]);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    const root = document.getElementById('root'); root?.setAttribute('inert', ''); // Tab stays in the sheet (aria-modal alone does not)
    // the status bar / notch strip is painted by Safari from the page colour, not by our scrim: dim it the same while the
    // sheet is up (사용자 12/04 「팝업창 뜨면 노치부분이 저런식으로 오류처럼 보여서」). #949599 = #f7f8fa under the scrim's 42 % ink
    const html = document.documentElement, meta = document.querySelector('meta[name="theme-color"]'), tint = meta?.getAttribute('content');
    html.style.backgroundColor = '#949599'; meta?.setAttribute('content', '#949599');
    return () => { removeEventListener('keydown', key); document.body.style.overflow = ''; root?.removeAttribute('inert'); before?.focus?.();
      html.style.backgroundColor = ''; if (tint) meta?.setAttribute('content', tint); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown) return null;
  return createPortal(
    // .v7 paints the app colour (v7.css); the sheet's wrapper must not, or the page behind the scrim disappears
    <div className={cx('v7 fixed inset-0 z-50', !open && 'v7-closing pointer-events-none')} style={{ background: 'transparent' }} inert={!open || undefined}>
      <button type="button" aria-label="Close" className="v7-scrim absolute inset-0 bg-[rgba(10,12,18,.42)]" onClick={onClose} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}
        className="v7-sheet absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-[480px] flex-col gap-[10px] overflow-auto rounded-t-[22px] bg-v7-card px-[18px] pt-[16px] pb-[max(var(--safe-bottom),24px)] outline-none">
        <span aria-hidden="true" className="mx-auto mb-[2px] h-[4px] w-[40px] shrink-0 rounded-full bg-v7-line" />
        {open ? children : kids.current}
      </div>
    </div>, document.body);
}
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Full-screen white overlay (18 QR): a tap anywhere or Escape closes. */
export function FullOverlay({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="v7 v7-full fixed inset-0 z-50 flex flex-col items-center justify-center gap-[10px] bg-v7-card px-[24px] text-center" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      {children}
      <button type="button" className="t-label-small mt-[8px] min-h-[44px] px-[16px] text-v7-accent" onClick={onClose}>Close</button>
    </div>, document.body);
}

// ── Toast ──
type ToastItem = { id: number; text: string; undo?: () => void; view?: () => void; at: number };
let toastNow: ToastItem | null = null, toastId = 0, toastTimer = 0;
const toastListeners = new Set<() => void>();
const emitToast = () => toastListeners.forEach(l => l());
// Undo brings a row back with a motion instead of a pop (사용자 12/03 「Undo 를 직접 하면 해당 항목 애니메이션도 버그없이 튕김 없이」):
// a row that mounts soon after Undo slides in; it also opens from 0 height unless it took the place of a row that just left
let undoAt = -1e9, goneAt = -1e9;
export function useUndoArrive<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current, now = performance.now();
    if (el && now - undoAt < 800 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const slide = [{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none' }];
      el.animate(now - goneAt < 50 ? slide : [{ ...slide[0], height: '0px', overflow: 'hidden' }, { ...slide[1], height: `${el.offsetHeight}px`, overflow: 'hidden' }],
        { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    return () => { goneAt = performance.now(); };
  }, []);
  return ref;
}
/** A short note at the bottom for 4.2 s; with `undo`, an Undo button that reverses the change. */
/** `view`: a View button that opens where the thing went (사용자 12/03 「MYPicks가 어디에 추가 되는지 모르겠어」). */
export function toast(text: string, undo?: () => void, view?: () => void) {
  toastNow = { id: ++toastId, text, undo, view, at: Date.now() };
  emitToast();
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toastNow = null; emitToast(); }, 4200);
}
export function Toaster() {
  const t = useSyncExternalStore(cb => { toastListeners.add(cb); return () => toastListeners.delete(cb); }, () => toastNow);
  // a note about the screen just left goes with it; one raised with the move itself (Posted → back to the talk) stays
  const route = useV7Route();
  useEffect(() => { if (toastNow && Date.now() - toastNow.at > 800) { toastNow = null; emitToast(); } }, [route]);
  // a toast fades down when it goes (180 ms) instead of blinking out
  const last = useRef<ToastItem | null>(null);
  const [leaving, setLeaving] = useState<ToastItem | null>(null);
  useEffect(() => {
    if (!t && last.current) { const gone = last.current; setLeaving(gone); const id = setTimeout(() => setLeaving(l => (l === gone ? null : l)), 180); last.current = null; return () => clearTimeout(id); }
    if (t) { last.current = t; setLeaving(null); }
  }, [t]);
  const shown = t ?? leaving;
  return (
    // above the tab bar or the safe area (not both: the tab bar already pads it) and above a pinned action bar
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 z-[60] mx-auto max-w-[480px] px-[8px]" style={{ bottom: 'calc(max(var(--v7-chrome, 0px), var(--safe-bottom)) + var(--v7-action, 0px) + 10px)' }}>
      {shown && (
        <div key={shown.id} role="status" className={cx('v7-toast t-body-small flex items-center gap-[10px] rounded-[12px] bg-v7-ink px-[14px] text-v7-app shadow-[0_12px_34px_rgba(20,25,40,.14)]', t ? 'pointer-events-auto' : 'v7-toast-out')}>
          <span className="min-w-0 flex-1 py-[11px]">{shown.text}</span>
          {shown.view && <button type="button" className="t-label-small min-h-[44px] min-w-[44px] shrink-0 text-[#aebcff]" onClick={() => { const go = shown.view!; toastNow = null; emitToast(); go(); }}>View</button>}
          {shown.undo && <button type="button" className="t-label-small min-h-[44px] min-w-[44px] shrink-0 text-[#aebcff]" onFocus={() => clearTimeout(toastTimer)} onBlur={() => { clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastNow = null; emitToast(); }, 4200); }} onClick={() => { undoAt = performance.now(); shown.undo!(); toastNow = null; emitToast(); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}

// ── Count-up (prototype data-count): 0 → n over 0.95 s, ease-out; reduced motion shows n at once ──
export function CountUp({ value, delay = 180 }: { value: number; delay?: number }) {
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0));
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(value); return; }
    let raf = 0; const t0 = performance.now() + delay;
    const tick = (t: number) => { const p = Math.min(1, Math.max(0, (t - t0) / 950)); setN(Math.round(value * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, delay]);
  return <span aria-label={String(value)}>{n.toLocaleString('en-US')}</span>;
}

// ── The open question ──
export type Question = { arc: Arc; mixes: Mix[]; wild: string[]; mode: 'question' | 'topic'; keys: string[]; save: (a: Arc) => Promise<void> };
/** An Arc by id (or the current one) with its mixes. Wildcards are asked of the Arc's own engine once and kept here. */
export function useQuestion(id?: string | null): Question | null | undefined {
  const arcs = useArcs(), v = useV7(), p = useProgramme();
  const arc = arcs ? arcs.find(a => a.id === (id ?? v.current)) ?? (id ? null : arcs.find(a => a.source === 'mine') ?? arcs.find(a => v.friends.includes(a.id)) ?? null) : undefined;
  const wild = arc ? v.wild[arc.id] : undefined;
  useEffect(() => {
    if (!arc || wild || arc.source !== 'mine') return;
    let live = true;
    // the engine's wildcards ignore the days you picked: with days, ask for more and keep 3 on those days (or with no time yet)
    const days = arc.filters?.days ?? [];
    const onDay = (k: string) => { const d = p?.talk(k)?.day; return !days.length || !p || !d || days.includes(d); };
    engineFor(arc.engine).wildcard(arc.query, arc.nodes.map(n => n.key), days.length ? 12 : 3, arc.filters)
      .then(list => { if (live) setWild(arc.id, list.map(n => n.key).filter(onDay).slice(0, 3)); }, () => { if (live) setWild(arc.id, []); });
    return () => { live = false; };
  }, [arc?.id, !!wild]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => {
    if (arc === undefined) return undefined;
    if (!arc) return null;
    const w = wild ?? [];
    const engineMixes = mixesOf(arc, w, p, v.themes[arc.id]);
    const mixes = [...picksMix(v.picks[arc.id], arc.source === 'received' ? 'Their picks' : 'My picks'), ...engineMixes]; // your picks lead, the question's counts stay the engine's
    const keys = [...new Set(engineMixes.flatMap(m => m.keys))];
    return { arc, mixes, wild: w, mode: modeOf(arc), keys, save: (a: Arc) => saveArc(a) };
  }, [arc, wild, p, v.themes[arc?.id ?? ''], v.picks[arc?.id ?? '']]); // eslint-disable-line react-hooks/exhaustive-deps
}

// ── My day and the clock ──
export const isLive = (t: Talk | null, now: number) => !!t && t.start != null && t.end != null && t.start <= now && now < t.end;
/** My day in time order, the talk on now or next, and the walk to it from the talk before it that day. */
export function useMyDay(p: Programme | null) {
  const v = useV7(), now = useNow(), heard = heardOf(useDevice()) as Set<string>;
  return useMemo(() => {
    if (!p) return { list: [] as Talk[], next: null as Talk | null, live: false, walkTo: (_t: Talk) => null as number | null, now };
    const list = v.day.map(k => p.talk(k)).filter((t): t is Talk => !!t && t.start != null).sort((a, b) => a.start! - b.start!);
    const next = list.find(t => t.end! > now && !heard.has(t.key)) ?? null;
    const walkTo = (t: Talk) => {
      const before = list.filter(x => x.day === t.day && x.start! < t.start! && x.key !== t.key).pop();
      return before ? p.walk(before.roomKey, t.roomKey) : null;
    };
    return { list, next, live: isLive(next, now), walkTo, now };
  }, [p, v.day, now, heard]);
}
/** "Room 116 · 3 min walk" when there is a talk before it that day; the room alone otherwise. */
export const placeLine = (t: Talk, walk: number | null) => [t.when, t.room, walk != null ? `${walk} min walk` : null].filter(Boolean).join(' · ');

// ── Tab chrome: mini player (the next talk in My day) and the tab bar ──
const ChromeCtx = createContext<{ skip: () => void } | null>(null);
export const ChromeProvider = ChromeCtx.Provider;
/** The person's text size against the default: iOS Dynamic Type through -apple-system-body (17 px at 100%), elsewhere the
 *  root font size the browser setting gives (16 px at 100%). */
function textScale() {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
  if (!CSS.supports('font', '-apple-system-body')) return root;
  const el = document.createElement('span'); el.style.font = '-apple-system-body'; el.style.position = 'absolute'; el.style.visibility = 'hidden';
  document.body.appendChild(el); const apple = parseFloat(getComputedStyle(el).fontSize) / 17; el.remove();
  return Math.max(root, apple);
}
const useBigText = () => { const [big, setBig] = useState(() => textScale() >= 1.5); useEffect(() => { const f = () => setBig(textScale() >= 1.5); addEventListener('resize', f); addEventListener('focus', f); return () => { removeEventListener('resize', f); removeEventListener('focus', f); }; }, []); return big; };
function TabChrome({ active }: { active: TabId }) {
  const p = useProgramme(), { next, live, walkTo } = useMyDay(p), ctx = useContext(ChromeCtx), own = mineOf(useV7());
  // at 150% text or more the mini player goes, the tab bar stays: it took a third of the screen (사용자 12/03 「글자 150% 이상이면 미니 플레이어 숨김」)
  const big = useBigText();
  // not on the talk it points at: it read as a link to the page you are on (V12 P1-9)
  const route = useRoute(), here = !!next && (route === `v7/talk/${encodeURIComponent(next.key)}` || route.startsWith(`v7/talk/${encodeURIComponent(next.key)}/`));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const set = () => document.documentElement.style.setProperty('--v7-chrome', `${ref.current?.offsetHeight ?? 0}px`);
    set();
    return () => document.documentElement.style.setProperty('--v7-chrome', '0px');
  });
  return (
    <div ref={ref} className="v7-chrome sticky bottom-0 z-30">
      {next && !big && !here && (
        <MiniPlayer live={live} title={next.title}
          line={live ? `LIVE NOW · ${next.room}` : `Up next · ${placeLine(next, walkTo(next))}`}
          onOpen={() => push(`talk/${encodeURIComponent(next.key)}`)}
          action={live ? 'Ask' : own.includes(next.key) ? '' : 'Skip this talk'}
          onAction={() => (live ? push(`talk/${encodeURIComponent(next.key)}/ask`) : ctx?.skip())} />
      )}
      <TabBar active={active} />
    </div>
  );
}

// ── One talk in a list: tag, title, when · room, the abstract's own sentence, + Add and ⋯ (사용자 결정 4 「발표 줄에는 + Add와 ⋯만.
// ⋯ 시트: Save for later / Open talk / Not relevant(Home 질문에서만)」). `more` adds the screen's own lines to the sheet; `noAdd`
// for lists of what is already past (Heard, Saved). `from` is the question the talk is added from (My CHI names it on the row).
export type MoreItem = { label: string; sub?: string; danger?: boolean; run: () => void };
const slotOf = (t: Talk) => ({ key: t.key, start: t.start, end: t.end, roomKey: t.roomKey });
export function TalkItem({ k, kind, why, more, check, from, noAdd, note, pick }: { k: string; kind?: import('./ui').Kind; why?: string | null; more?: MoreItem[];
  check?: { on: boolean; toggle: () => void }; from?: string | null; noAdd?: boolean; note?: ReactNode; pick?: boolean }) {
  const p = useProgramme(), v = useV7(), now = useNow();
  const [open, setOpen] = useState(false), [choosing, setChoosing] = useState(false);
  const arrive = useUndoArrive<HTMLDivElement>();
  const arcs = useArcs();
  const mine = (arcs ?? []).filter(a => a.source === 'mine');
  const t = p?.talk(k);
  if (!t || !p) return null;
  const saved = v.saved.includes(k), added = v.day.includes(k), own = mineOf(v).includes(k);
  const meta = [t.when, t.room].filter(Boolean).join(' · ');
  const add = () => {
    if (added) { removeFromDay([k]); toast('Removed from My CHI', () => addToDay([k], from ?? v.current)); return; }
    addToDay([k], from ?? v.current);
    const day = v.day.map(x => p.talk(x)).filter((x): x is Talk => !!x).map(slotOf);
    const c = clashWith(slotOf(t), day), ct = c && p.talk(c.key);
    if (t.end != null && t.end <= now) { toast('Added to My CHI. This talk has already ended', () => removeFromDay([k])); return; }
    // says where it went: Add to My CHI (the menu, or ＋ before any question) puts it in your day (사용자 12/03 「ADD하면 어디 … 어디에 저장되었다 뜨게」)
    toast(ct ? `Added to My CHI. It overlaps ${ct.title.length > 40 ? `${ct.title.slice(0, 39)}…` : ct.title} (${ct.when?.split(' ').pop()})` : `Added to My CHI${t.when ? ` · ${t.when}` : ""}`, () => removeFromDay([k]), location.hash.startsWith('#/v7/mychi') ? undefined : () => tab('mychi'));
  };
  const close = (run: () => void) => () => { setOpen(false); run(); };
  const save = () => { toggleSaved(k); toast(saved ? 'Removed from Saved' : 'Saved for later', () => toggleSaved(k), saved ? undefined : openSaved); };
  // the row (사용자 12/03 B, designer.md §47): tap opens, ＋ is the one button, → saves, ← removes, hold = the menu.
  // ＋ asks which question's My picks it goes into, as All questions in My CHI (사용자 12/03 「add도 어느 arc에 들어갈꺼인지 정하는거로」);
  // with no ARC yet it is your day, as before. Your day is in the menu (and on the talk page).
  const picked = mine.some(a => (v.picks[a.id] ?? []).includes(k));
  // ＋ is your day (My CHI) everywhere; only in Search (pick) it is a question's My picks, with its own folder icon
  // (사용자 12/04 「+ 하면 당연히 MYCHI로 … 통합검색에서 +만 My Picks로」, (B) 폴더 아이콘). Your own talk: none (V12 P2-25)
  const toPicks = !!pick && mine.length > 0;
  const plus = own ? undefined : toPicks ? () => setChoosing(true) : noAdd ? undefined : add;
  const left = more?.[0] ? { label: more[0].label.replace(/ from .*$/, ''), run: more[0].run } : added && !noAdd ? { label: 'Remove', run: add } : undefined;
  return (
    <div ref={arrive} className="rise">
      {check
        ? <TalkRow kind={kind} title={t.title} meta={meta} checked={check.on} onCheck={check.toggle} />
        : <TalkRow kind={kind} title={t.title} meta={meta} why={why ?? undefined} live={isLive(t, now)} note={note ?? (own ? 'Your talk' : toPicks && added ? '✓ In My CHI' : undefined)}
            onOpen={() => push(`talk/${encodeURIComponent(k)}`)} added={toPicks ? picked : added} onAdd={plus} addTo={toPicks ? 'a question’s My picks' : 'My CHI'} addIcon={toPicks ? 'pick' : 'add'} saved={saved} onSave={save}
            swipeLeft={left} onMore={() => setOpen(true)} />}
      <PickSheet k={k} open={choosing} onClose={() => setChoosing(false)} />
      <Sheet open={open} onClose={() => setOpen(false)} label="Talk options">
        <h2 className="text-[17px] leading-[1.25] font-extrabold break-words">{t.title}</h2>
        <div className="flex flex-col">
          <SheetLine onClick={close(save)} label={saved ? '♥ Saved' : '♡ Save for later'} sub={saved ? 'Tap to take it out of Saved' : 'Find saved talks in My CHI → This week'} />
          {!noAdd && <SheetLine onClick={close(add)} label={added ? 'Remove from My CHI' : 'Add to My CHI'} sub={added ? undefined : t.when ?? undefined} />}
          {mine.length > 0 && <SheetLine onClick={close(() => setChoosing(true))} label="Add to a question’s My picks" sub={picked ? 'In My picks · change' : 'Choose the question'} />}
          {more?.map(m => <SheetLine key={m.label} onClick={close(m.run)} label={m.label} sub={m.sub} danger={m.danger} />)}
        </div>
        <Fine>On the list: swipe right to save, swipe left to {left ? left.label.toLowerCase() : 'remove'}, hold for this menu.</Fine>
      </Sheet>
    </div>
  );
}
function SheetLine({ label, sub, danger, onClick }: { label: string; sub?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-[52px] flex-col justify-center border-b border-v7-line py-[8px] text-left last:border-b-0">
      <span className={danger ? 't-label-semibold text-v7-live' : 't-label-semibold'}>{label}</span>
      {sub && <span className="t-fine text-v7-muted">{sub}</span>}
    </button>
  );
}

/** Saved talks live in My CHI → This week, under the day (designer v8 46: 「저장한 발표를 This week 화면에 바로 보여주고, 저장할 때
 *  '저장됨 · 보기' 안내」): the toast's View opens them there. */
export const openSaved = () => { try { sessionStorage.setItem('v7.jump', 'saved-week'); } catch { /* no storage */ } tab('mychi'); };
/** Your ARC with these words, if there is one: one ARC per question (사용자 12/03 「같은 키워드면 … 팝업으로 denied 된게 보이면」). */
export const sameArc = (arcs: Arc[] | null | undefined, words: string) => {
  const w = words.trim().toLowerCase().replace(/\s+/g, ' ');
  return (arcs ?? []).find(a => a.source === 'mine' && a.query.trim().toLowerCase().replace(/\s+/g, ' ') === w) ?? null;
};
/** The "not added" sheet: you already have this question; open it, or `other` (change the words, keep looking). */
export function AlreadyHave({ arc, onClose, other = 'Close' }: { arc: Arc | null; onClose: () => void; other?: string }) {
  return (
    <Sheet open={!!arc} onClose={onClose} label="You already have this question">
      <h2 className="text-[17px] leading-[1.25] font-extrabold">You already have this question</h2>
      {arc && <p className="t-body m-0 font-semibold">“{arc.query}”</p>}
      <Fine>ARC keeps each question once, so it wasn’t added again.</Fine>
      <PrimaryButton onClick={() => { const id = arc!.id; onClose(); setCurrent(id); try { sessionStorage.setItem('v7.reveal', id); } catch { /* no storage */ } tab('home'); }}>Open it</PrimaryButton>
      <SecondaryButton onClick={onClose}>{other}</SecondaryButton>
    </Sheet>
  );
}

/** ＋ on a talk: which question's My picks it goes into, a checkbox each, as the All questions sheet in My CHI (사용자 12/03). */
export function PickSheet({ k, open, onClose }: { k: string; open: boolean; onClose: () => void }) {
  const v = useV7(), arcs = useArcs();
  const mine = (arcs ?? []).filter(a => a.source === 'mine').sort((a, b) => Number(b.id === v.current) - Number(a.id === v.current));
  const short = (q: string) => (q.length > 34 ? `${q.slice(0, 33)}…` : q);
  const toggle = (id: string, query: string) => {
    if ((v.picks[id] ?? []).includes(k)) { removePick(id, k); toast(`Removed from My picks in “${short(query)}”`, () => addPick(id, k)); }
    else { addPick(id, k); toast(`Added to My picks in “${short(query)}”`, () => removePick(id, k), () => { setCurrent(id); push(`mix/${id}/P`); }); }
  };
  return (
    <Sheet open={open} onClose={onClose} label="Add to My picks">
      <h2 className="text-[17px] leading-[1.25] font-extrabold">Add to My picks</h2>
      <Fine>Pick the questions it belongs to. Each question keeps its own My picks, first on its Home.</Fine>
      <div className="flex flex-col">
        {mine.map(a => (
          <label key={a.id} className="relative flex min-h-[52px] items-center gap-[12px] border-b border-v7-line py-[8px] last:border-b-0">
            {/* the whole row is the checkbox (44 px+): the real input covers it, the drawn box is the app's */}
            <input type="checkbox" checked={(v.picks[a.id] ?? []).includes(k)} onChange={() => toggle(a.id, a.query)} className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0" />
            <span aria-hidden="true" className="rounded-[6px] peer-focus-visible:outline-2 peer-focus-visible:outline-v7-accent"><Checkbox checked={(v.picks[a.id] ?? []).includes(k)} /></span>
            <span className="flex min-w-0 flex-col"><span className="t-label-semibold break-words">{a.query}</span>
              <span className="t-fine text-v7-muted">{[a.id === v.current ? 'Open on Home' : null, v.picks[a.id]?.length ? `${v.picks[a.id].length} in My picks` : null].filter(Boolean).join(' · ') || 'No picks yet'}</span></span>
          </label>
        ))}
      </div>
      <PrimaryButton onClick={onClose}>Done</PrimaryButton>
    </Sheet>
  );
}
