// v7 navigation: hash routes under #/v7/…, so reload, share and the phone's back gesture all work. Each change runs inside
// a View Transition when the browser has one: push slides in from the right, back slides out, a mix tile grows into its
// cover (shared `view-transition-name`). Reduced motion or no API: the screen just changes.
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

type Dir = 'push' | 'pop' | 'fade';
const read = () => location.hash.replace(/^#\/?v7\/?/, '');
let route = read();
let depth = (history.state as { v7?: number } | null)?.v7 ?? 0;
const listeners = new Set<() => void>();
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function apply(next: string, dir: Dir) {
  const swap = () => { route = next; listeners.forEach(l => l()); };
  type VT = { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void> };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (!doc.startViewTransition || reduced() || next === route) { swap(); return; }
  document.documentElement.dataset.nav = dir;
  const t = doc.startViewTransition(() => flushSync(swap));
  // a quick second tap skips the first transition: its promises reject, which is expected, not an error
  for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {});
}

addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/v7')) return;
  const st = (history.state as { v7?: number } | null)?.v7;
  const d = st ?? 0; // a plain link (tab bar, share link) carries no depth: a fresh stack
  const dir: Dir = pendingDir ?? (st === undefined ? 'fade' : d < depth ? 'pop' : 'push');
  pendingDir = null;
  depth = d;
  apply(read(), dir);
  if (dir !== 'pop') window.scrollTo(0, 0);
});
let pendingDir: Dir | null = null;

export const useV7Route = () => useSyncExternalStore(cb => { listeners.add(cb); return () => listeners.delete(cb); }, () => route);
export const v7href = (path: string) => `#/v7/${path}`;

/** Open a screen on top (Back returns here). */
export function push(path: string) {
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
export const tab = (path: string) => replace(path, 'fade');
