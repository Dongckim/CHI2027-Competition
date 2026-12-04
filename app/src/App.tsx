import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Splash } from './splash';
import { useRoute, go } from './router';
import { useDevice } from './state/useDevice';
import { arcOf } from './arc/draft.js';

// Arc screens (decision 006). 01–06 load with the app (the first screen); every other screen is its own chunk, so the
// first download does not grow with the app. The planner screens (Legacy) load only when their address is opened.
// a screen's file from an older deploy is gone after a new one (audit 11/27): reload once to get the new version
const fresh = <T,>(load: () => Promise<T>) => () => load().catch(e => {
  try { if (navigator.onLine && !sessionStorage.getItem('arc.reloaded')) { sessionStorage.setItem('arc.reloaded', '1'); location.reload(); return new Promise<T>(() => {}); } } catch { /* storage blocked */ }
  throw e;
});
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType<any>>>, name: K) => lazy(() => fresh(load)().then(m => { try { sessionStorage.removeItem('arc.reloaded'); } catch { /* blocked */ } return { default: m[name] }; })); // eslint-disable-line @typescript-eslint/no-explicit-any
const Ask = named(() => import('./screens/arc/Ask'), 'Ask');
const FindPaper = named(() => import('./screens/arc/Paper'), 'FindPaper');
const ConfirmPaper = named(() => import('./screens/arc/Paper'), 'ConfirmPaper');
const Angles = named(() => import('./screens/arc/Angles'), 'Angles');
const When = named(() => import('./screens/arc/When'), 'When');
const Building = named(() => import('./screens/arc/Building'), 'Building');
const Hood = named(() => import('./screens/arc/Hood'), 'Hood');
const Home = named(() => import('./screens/arc/Home'), 'Home');
const ArcMap = named(() => import('./screens/arc/ArcMap'), 'ArcMap');
const TalkDetail = named(() => import('./screens/arc/TalkDetail'), 'TalkDetail');
const ArcList = named(() => import('./screens/arc/ArcList'), 'ArcList');
const Edit = named(() => import('./screens/arc/Edit'), 'Edit');
const Share = named(() => import('./screens/arc/Share'), 'Share');
const Qr = named(() => import('./screens/arc/Share'), 'Qr');
const Received = named(() => import('./screens/arc/Received'), 'Received');
const JustRead = named(() => import('./screens/arc/Received'), 'JustRead');
const Pick = named(() => import('./screens/arc/Received'), 'Pick');
const Yours = named(() => import('./screens/arc/Received'), 'Yours');
const AfterChi = named(() => import('./screens/arc/AfterChi'), 'AfterChi');
const Legacy = named(() => import('./legacy/Legacy'), 'Legacy');
const Start = named(() => import('./screens/arc/Start'), 'Start'); // the earlier 01–06: no longer the first screen (v7 is), so its own chunk
const START_PAGES = ['1', '2', '3', '4', '5', '6', '6b', '6c']; // screens/arc/Start.tsx START_PAGES
const V7App = named(() => import('./v7/V7App'), 'V7App'); // ARC v7 redesign beside this UI until the switch (docs/stages/B1-v7-plan.md)

const TITLES: Record<string, string> = { start: 'Welcome', ask: 'Ask', paper: 'Your paper', angles: 'Choose your angles', when: 'When and what', building: 'Building your Arc',
  hood: 'Your neighborhood', home: 'My Arcs', arc: 'My Arc', talk: 'Talk', share: 'Share', qr: 'QR code', r: 'Shared Arc', after: 'Your CHI' };

// A screen's code that could not be fetched (offline before that screen was ever saved, or a deploy replaced it): say so
// and offer a way on, instead of a blank page (persona review 11/25, WebKit offline)
class ScreenGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    // offline: the screen was never saved here; online: something broke, a reload fixes most (audit 11/27: it always said
    // "connect" even when the phone was online)
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return (
      <main className="flex min-h-dvh flex-col justify-center gap-4 bg-arc-bg px-6 text-arc-text" role="alert">
        <h1 className="text-[22px] leading-7 font-semibold">{offline ? "This screen isn't on your phone yet" : 'Something went wrong on this screen'}</h1>
        <p className="text-[16px] text-arc-text-2">{offline ? 'Connect to the internet once and try again.' : 'Try again. If it keeps happening, go to My Arcs.'} Your Arcs are safe on this phone.</p>
        <button type="button" onClick={() => location.reload()} className="h-[54px] rounded-full bg-arc-primary text-[16px] font-semibold text-arc-on-primary">Try again</button>
        <a href="#/home" className="flex h-[54px] items-center justify-center rounded-full border border-arc-line text-[16px] font-semibold">My Arcs</a>
      </main>
    );
  }
}

const legacyUi = (() => {
  try {
    if (new URLSearchParams(location.search).get('ui') === 'v6') sessionStorage.setItem('arc.ui', 'v6');
    return sessionStorage.getItem('arc.ui') === 'v6';
  } catch { return false; }
})();

// v7's own error screen (light, its words, a way Home): the same reasons as ScreenGuard
class V7Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return (
      <main className="flex min-h-dvh flex-col justify-center gap-4 bg-[#f7f8fa] px-6 text-[#14161b]" role="alert">
        <h1 className="text-[25px] leading-[1.15] font-bold">{offline ? "This screen isn't on your phone yet" : 'Something went wrong on this screen'}</h1>
        <p className="text-[16px] text-[#5a6070]">{offline ? 'Connect to the internet once and try again.' : 'Try again. If it keeps happening, go Home.'} Your questions and saves are safe on this phone.</p>
        <button type="button" onClick={() => location.reload()} className="min-h-[46px] rounded-full bg-[#2c47c9] text-[15px] font-bold text-white">Try again</button>
        <a href="#/v7/home" onClick={() => setTimeout(() => location.reload(), 0)} className="flex min-h-[46px] items-center justify-center rounded-full border border-[#dde1e8] bg-white text-[15px] font-bold">Home</a>
      </main>
    );
  }
}

export function App() {
  const route = useRoute();
  const state = useDevice();
  const [head, step, sub] = route.split('/');
  const { onboarded } = arcOf(state);
  // Opening the app goes to ARC v7 (docs/stages/B1-v7-plan.md); a shared link #/r/<payload> opens in v7 too. The earlier
  // UI stays at its own addresses and is the default only with ?ui=v6 (its headless checks; kept for this tab).
  // Without ?ui=v6 every address that is not v7's goes to v7: an old v6 link or a typo opened the retired screens (V12 P1-2).
  // An empty route and a shared link keep their path; an old talk link opens the same talk; anything else goes Home.
  useEffect(() => {
    if (legacyUi) { if (!route) go(onboarded ? 'home' : 'start/1', { replace: true }); return; }
    if (head === 'v7') return;
    const to = !route || route.startsWith('r/') ? route : head === 'talk' && step ? `talk/${step}` : 'home';
    location.replace(`#/v7/${to}`);
  }, [route, onboarded, head, step]);
  useEffect(() => { if (TITLES[head]) { document.title = `${TITLES[head]} · ARC`; window.scrollTo(0, 0); } }, [route, head]);
  if (legacyUi ? !route : head !== 'v7') return null;

  const screen = (() => {
    switch (head) {
      case 'start': return <Start page={START_PAGES.includes(step) ? step : '1'} />;
      case 'ask': return <Ask />;
      case 'paper': return step ? <ConfirmPaper person={step} /> : <FindPaper />; // 07r / 07p (Figma 11/25)
      case 'angles': return <Angles />;
      case 'when': return <When />;
      case 'building': return <Building />;
      case 'hood': return step ? <Hood id={step} /> : <Home />;
      case 'home': return <Home />;
      case 'arc': return !step ? <Home /> : sub === 'list' ? <ArcList id={step} /> : sub === 'edit' ? <Edit id={step} /> : <ArcMap id={step} focus={sub === 'S' || sub === 'R' || sub === 'T' ? sub : null} />; // 24b #/arc/<id>/S|R|T
      case 'talk': return step ? <TalkDetail paperKey={step} shape={sub === 'shape'} interpret={sub === 'interpret'} /> : <Home />; // 14 (the planner's 06 is replaced), 14f #/talk/<key>/shape
      case 'share': return step ? <Share id={step} /> : <Home />;
      case 'qr': return step ? <Qr id={step} /> : <Home />;
      case 'after': return <AfterChi />; // 20b
      case 'v7': return <V7App />;
      case 'r': return sub === 'pick' ? <Pick payload={step ?? ''} /> : sub === 'yours' ? <Yours payload={step ?? ''} /> : sub === 'read' ? <JustRead payload={step ?? ''} /> : <Received payload={step ?? ''} />; // a share link (18, 19)
      default: return <Legacy />;
    }
  })();
  // 12 ↔ 24b is one screen: the map slides toward an angle and back (prototype, 900 ms). Keyed by the whole address it was
  // thrown away and built again, replaying its first bloom (user 11/28 「영역 열어볼때 애니메이션이 끊기는 문제」)
  if (head === 'v7') return <V7Guard><Suspense fallback={<Splash />}>{screen}</Suspense></V7Guard>; // the launch screen, not a blank page
  return <ScreenGuard key={route.replace(/^(arc\/[^/]+)\/[SRT]$/, '$1')}><Suspense fallback={<div className="min-h-dvh bg-arc-bg" />}>{screen}</Suspense></ScreenGuard>;
}
