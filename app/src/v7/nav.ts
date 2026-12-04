// v7 navigation: hash routes under #/v7/…, so reload, share and the phone's back gesture all work. Each change runs inside
// a View Transition when the browser has one: push slides in from the right, back slides out, a mix tile grows into its
// cover (shared `view-transition-name`). Reduced motion or no API: the screen just changes.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

type Dir = 'push' | 'pop' | 'fade' | 'tab';
// an in-app browser keeps this browser's ARC after the route as ~arc=<data> (v7/handoff.tsx); it is not part of the route
const read = () => location.hash.replace(/^#\/?v7\/?/, '').split('~arc=')[0];
let route = read();
let depth = (history.state as { v7?: number } | null)?.v7 ?? 0;
const listeners = new Set<() => void>();
// Back returns to where the person was on that screen (prototype saveY). The browser's own restore runs before a lazily
// loaded screen has its height, so positions are kept per depth and set again once the page is tall enough (≤ 1 s).
history.scrollRestoration = 'manual';
const scrolls = new Map<number, number>();
// each tab's own screen keeps where it was, as in an iOS tab bar: Search → My CHI → Search is back at the same result
const ROOTS = new Set(['home', 'search', 'mychi']);
const tabScroll = new Map<string, number>();
const keepTab = () => { if (ROOTS.has(route)) tabScroll.set(route, window.scrollY); };
// Kept trying until the page is tall enough (a list that loads, results that come back) or the person scrolls themselves,
// not for a fixed second: on a phone a screen can take longer than that to grow (사용자 12/03 「다시 백하면 스크롤이 초기화」).
let stopRestore: (() => void) | null = null;
function restore(y: number) {
  stopRestore?.();
  const t0 = performance.now(), EVENTS = ['wheel', 'touchstart', 'keydown'] as const;
  let raf = 0, done = false;
  const stop = () => { done = true; cancelAnimationFrame(raf); EVENTS.forEach(e => removeEventListener(e, stop, true)); if (stopRestore === stop) stopRestore = null; };
  EVENTS.forEach(e => addEventListener(e, stop, { capture: true, passive: true }));
  const step = () => {
    if (done) return;
    window.scrollTo(0, y);
    if (Math.abs(window.scrollY - y) > 2 && performance.now() - t0 < 5000) raf = requestAnimationFrame(step); else stop();
  };
  stopRestore = stop;
  step();
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// The phone's own back gesture (iOS edge swipe, Android predictive back) already animates the page away. Running our slide
// on top of it made the screen jump back and slide again (the "bounce"). The browser says so on popstate
// (hasUAVisualTransition, Safari 18 / Chrome 123); older ones: a touch that began at a screen edge just before the history move.
let uaMoved = false, edgeTouchAt = 0;
addEventListener('touchstart', e => { const x = e.touches[0]?.clientX ?? 99; if (x < 28 || x > innerWidth - 28) edgeTouchAt = performance.now(); }, { passive: true, capture: true });
addEventListener('popstate', e => { uaMoved = (e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true || performance.now() - edgeTouchAt < 1200; });

type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void>; skipTransition?: () => void };
let running: VT | null = null, lastTab = 0; // the tab change still fading; when the last tab change began
function apply(next: string, dir: Dir) {
  // the new screen starts at its top; scrolling inside the swap keeps the old screen where it was in the snapshot (a push
  // from far down a list no longer shows the old screen jumping up first). Back keeps the browser's own scroll restore.
  const swap = () => { route = next; listeners.forEach(l => l()); if (dir === 'pop') restore(scrolls.get(depth) ?? 0); else if (dir === 'tab' && tabScroll.has(next)) restore(tabScroll.get(next)!); else { stopRestore?.(); window.scrollTo(0, 0); } };

  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  const byGesture = uaMoved; uaMoved = false;
  // a tab tapped while the last tab change is still fading: finish that one and change at once, so quick taps on the tab
  // bar never stack transitions (the tab bar and Up next flickered; 사용자 12/04 「3개의 버튼을 연달아 누르면 … 버벅」)
  const quick = dir === 'tab' && (running || performance.now() - lastTab < 350);
  if (dir === 'tab') lastTab = performance.now();
  if (quick) { running?.skipTransition?.(); running = null; swap(); return; }
  if (!doc.startViewTransition || reduced() || next === route || byGesture) { if (byGesture) document.documentElement.dataset.nav = 'pop'; swap(); return; }
  // going back, a mix cover slides away with its page: it does not fly to a tile that is not there any more
  if (dir === 'pop') document.querySelectorAll<HTMLElement>('[style*="mix-cover"]').forEach(el => { el.style.viewTransitionName = ''; });
  document.documentElement.dataset.nav = dir;
  const t = doc.startViewTransition(() => flushSync(swap));
  if (dir === 'tab') { running = t; t.finished.then(() => { if (running === t) running = null; }, () => { if (running === t) running = null; }); }
  // a quick second tap skips the first transition: its promises reject, which is expected, not an error
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {});
}

addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/v7')) return;
  const st = (history.state as { v7?: number } | null)?.v7;
  const d = st ?? 0; // a plain link (tab bar, share link) carries no depth: a fresh stack
  // …and gets one now, so coming Back to it is a Back (scroll restored), not another tab switch to the top (Search → talk →
  // Back started at the top; 사용자 12/03)
  if (st === undefined) history.replaceState({ ...(history.state ?? {}), v7: 0 }, '');
  const dir: Dir = pendingDir ?? (st === undefined ? 'tab' : d < depth ? 'pop' : 'push');
  keepTab();
  pendingDir = null;
  depth = d;
  apply(read(), dir);
});
let pendingDir: Dir | null = null;

export const useV7Route = () => useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => route);
export const v7href = (path: string) => `#/v7/${path}`;
/** The current tab tapped again: to the top. A Back/tab scroll restore still running would pull the page back down mid-way, so it
 *  stops first (사용자 12/04 「네브바 두번 터치하면 페이지 중간으로 가는 버그」). */
export function toTop() { stopRestore?.(); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); }

/** Open a screen on top (Back returns here). */
export function push(path: string) {
  scrolls.set(depth, window.scrollY);
  pendingDir = 'push';
  history.pushState({ v7: depth + 1 }, '', v7href(path));
  dispatchEvent(new HashChangeEvent('hashchange'));
}
/** Replace this screen (no way back to it): steps that should not be repeated, like building. */
export function replace(path: string, dir: Dir = 'fade') {
  pendingDir = dir;
  history.replaceState({ v7: depth }, '', v7href(path));
  dispatchEvent(new HashChangeEvent('hashchange'));
}
/** Back, or to `fallback` when this screen was opened directly (a link, a reload). */
export function back(fallback = 'home') {
  if (depth > 0) history.back(); else replace(fallback, 'pop');
}
/** A tab: a fresh stack. */
export const tab = (path: string) => replace(path, 'tab');
