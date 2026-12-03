// Leaving an in-app browser, and bringing ARC along (stage C5; app/src/arc/handoff.js has the rules). Three pieces:
// - KakaoTalk: once per visit, ask KakaoTalk to open this page in the phone's browser, carrying this ARC in a move link
// - other in-app browsers: a note at the top with the one step that works there (Chrome on Android; ⋯ → Safari on iPhone)
// - #/v7/move/<data>: the phone's browser shows what came and adds it, after asking
import { useEffect, useState } from 'react';
import { inAppOf, isAndroid, phoneBrowser, kakaoExternal, chromeIntent, bundleOf, encodeMove, decodeMove, mergeV7 } from '../arc/handoff.js';
import { loadArcs, saveArc, useArcs } from '../arc/store';
import { heardOf, toggleHeard } from '../arc/draft.js';
import { update, useDevice, currentState } from '../state/useDevice';
import { useV7, setV7, v7Of, type V7 } from './state';
import type { Arc } from '../engine';
import { replace } from './nav';
import { Page, Eyebrow, Lead, Fine, Card, toast } from './shell';
import { PrimaryButton, GhostButton } from './ui';

/** The move link for what this browser holds now (questions, lists, heard talks). */
export async function moveLink(): Promise<string> {
  const state = currentState();
  const arcs = (await loadArcs()).filter(a => a.source === 'mine' || a.source === 'received');
  const v7 = v7Of(state), heard = heardOf(state) as Set<string>;
  const nothing = !arcs.length && !v7.saved.length && !v7.day.length;
  return `${location.origin}/${nothing ? '#/v7/home' : `#/v7/move/${await encodeMove(bundleOf(arcs, v7, heard))}`}`;
}

/** KakaoTalk only, once per visit: hand this same page to the phone's browser. It carries the address as it is (a friend's
 * shared question stays that question); it never packs up what KakaoTalk's browser holds — that is the person's own choice,
 * from the note or My CHI (사용자 12/03 「메인 브라우저에 from friends 에만 추가되는게 아니라 그 친구 내용으로 다 바뀌어버려」). */
export function useEscapeKakao(route: string) {
  useEffect(() => {
    if (inAppOf()?.id !== 'kakao' || route.startsWith('move')) return;
    try { if (sessionStorage.getItem('arc.escaped')) return; sessionStorage.setItem('arc.escaped', '1'); } catch { return; }
    location.href = kakaoExternal(location.href);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
/** A shared question (#/v7/r/…) travels as itself; anything else as this browser's ARC. */
const sharedRoute = () => /^#\/(v7\/)?r\//.test(location.hash);

/**
 * Inside an app's browser the address itself carries this ARC: #/v7/<route>~arc=<data>, kept up to date a moment after each
 * change. So the app's own ⋯ → "Open in browser" brings it along, not only our button (사용자 12/03 「링크드인이랑 인스타그램은
 * 바로 이동이 안된다. Open external browser 하면 … 아예 새로 시작되는 느낌」). A shared question's address is left as it is.
 */
export function useCarryInAddress(route: string) {
  const dev = useDevice(), arcs = useArcs();
  useEffect(() => {
    if (!inAppOf() || sharedRoute() || route.startsWith('move')) return;
    const t = setTimeout(() => {
      void moveLink().then(url => {
        const data = url.split('#/v7/move/')[1];
        if (!data || sharedRoute()) return;
        const base = location.hash.split('~arc=')[0] || '#/v7/home';
        history.replaceState(history.state, '', `${location.pathname}${location.search}${base}~arc=${data}`);
      });
    }, 800);
    return () => clearTimeout(t);
  }, [route, dev, arcs]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** In the phone's browser: an address that came with ~arc= opens "Bring your ARC here?". */
export function useCarriedIn() {
  useEffect(() => {
    if (inAppOf()) return;
    const data = location.hash.split('~arc=')[1];
    if (data) { history.replaceState(history.state, '', `${location.pathname}${location.search}${location.hash.split('~arc=')[0]}`); replace(`move/${data}`); }
  }, []);
}

// ARC tabs of this browser talk on one channel: the phone's browser opens a move in a NEW tab (Instagram, LinkedIn…), so
// that tab adds to the same storage, tells the ARC tab already open, and says it can be closed — it read as a second,
// separate ARC (사용자 12/03 「기존 메인탭에서 열리지 않고 새로운탭에서 열리니까 … 새로운 arc를 만드는 느낌」).
const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('arc-tabs') : null;
const me = Math.random().toString(36).slice(2);
if (tabs) tabs.addEventListener('message', e => {
  const m = e.data as { t: string; from: string; what?: string };
  if (m.from === me) return;
  if (m.t === 'ping') tabs.postMessage({ t: 'pong', from: me });
  if (m.t === 'moved') toast(`Added from your other browser · ${m.what}`);
});
/** Is another ARC tab open in this browser? (asks, waits a moment) */
function otherTab(): Promise<boolean> {
  if (!tabs) return Promise.resolve(false);
  return new Promise(res => {
    const on = (e: MessageEvent) => { if ((e.data as { t: string; from: string }).t === 'pong' && e.data.from !== me) { tabs.removeEventListener('message', on); res(true); } };
    tabs.addEventListener('message', on);
    tabs.postMessage({ t: 'ping', from: me });
    setTimeout(() => { tabs.removeEventListener('message', on); res(false); }, 450);
  });
}

/** The note at the top inside an app's browser. */
export function InAppBar() {
  const app = inAppOf();
  const [gone, setGone] = useState(() => { try { return sessionStorage.getItem('arc.inappBar') === 'off'; } catch { return false; } });
  const [steps, setSteps] = useState(false);
  if (!app || gone) return null;
  const browser = phoneBrowser();
  const go = async () => {
    const url = sharedRoute() ? location.href : await moveLink();
    if (app.id === 'kakao') { location.href = kakaoExternal(url); return; }
    if (isAndroid()) { location.href = chromeIntent(url); return; }
    // iPhone: no app can be made to open Safari; the address becomes the move link, so "Open in Safari" carries it
    if (url !== location.href) history.replaceState(history.state, '', url);
    setSteps(true);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(sharedRoute() ? location.href : await moveLink()); toast(`Link copied. In ${browser}, open ARC → My CHI → Paste a link.`); } catch { toast(`Couldn't copy here. Use ⋯ → Open in ${browser}.`); } };
  return (
    <div role="region" aria-label={`Open ARC in ${browser}`} className="mx-auto max-w-[430px] px-[18px] pt-[calc(env(safe-area-inset-top)+8px)]">
      <div className="flex flex-col gap-[8px] rounded-[14px] border border-v7-line bg-v7-card px-[14px] py-[12px]" style={{ boxShadow: '0 6px 18px rgba(20,22,27,0.10)' }}>
        <div className="flex items-start justify-between gap-[10px]">
          <span className="t-label-semibold">Open ARC in {browser}</span>
          <button type="button" aria-label="Close" onClick={() => { setGone(true); try { sessionStorage.setItem('arc.inappBar', 'off'); } catch { /* no storage */ } }} className="relative -m-[6px] grid size-[32px] place-items-center text-v7-muted before:absolute before:-inset-[6px] before:content-['']">✕</button>
        </div>
        <span className="t-body-small text-v7-muted">{app.name}&rsquo;s browser keeps its own storage. In {browser}, your questions and saved talks stay on this phone.</span>
        {steps
          ? <span className="t-body-small font-semibold">Now tap ⋯ at the top right, then &ldquo;Open in {browser}&rdquo; (or &ldquo;Open in external browser&rdquo;). Your ARC comes along.</span>
          : <div className="flex flex-wrap gap-[8px]"><PrimaryButton size="small" onClick={() => void go()}>Open in {browser}</PrimaryButton><GhostButton onClick={() => void copy()}>Copy link</GhostButton></div>}
      </div>
    </div>
  );
}

type Bundle = { v: 1; arcs: Arc[]; v7: Partial<V7>; heard: string[] };
/** #/v7/move/<data>: what came from the other browser, added after a yes. */
export function MoveIn({ data }: { data: string }) {
  const v = useV7(), dev = useDevice();
  const [b, setB] = useState<Bundle | 'bad' | null>(null);
  const [doneElsewhere, setDoneElsewhere] = useState<string | null>(null);
  useEffect(() => { void decodeMove(data).then(x => setB((x as Bundle | null) ?? 'bad')); }, [data]);
  if (b === null) return <Page label="Bring your ARC"><p role="status" className="t-body text-v7-muted">Reading…</p></Page>;
  if (b === 'bad') return <Page label="Bring your ARC"><Eyebrow>Bring your ARC</Eyebrow><Lead>This link is incomplete. Copy it again from the other browser.</Lead><PrimaryButton onClick={() => replace('home')}>Go to Home</PrimaryButton></Page>;
  const questions = b.arcs.filter(a => a.source === 'mine').length;
  const what = [questions && `${questions} question${questions === 1 ? '' : 's'}`, b.v7.saved?.length && `${b.v7.saved.length} saved`, b.v7.day?.length && `${b.v7.day.length} in your day`].filter(Boolean).join(' · ');
  const bring = async () => {
    for (const a of b.arcs) await saveArc(a);
    setV7(here => mergeV7(here, b.v7) as Partial<V7>);
    const have = heardOf(dev) as Set<string>;
    update(s => b.heard.filter(k => !have.has(k)).reduce((st, k) => toggleHeard(st, k) as typeof s, s));
    try { sessionStorage.setItem('arc.escaped', '1'); } catch { /* no storage */ }
    if (await otherTab()) { tabs?.postMessage({ t: 'moved', from: me, what: what || 'your ARC' }); setDoneElsewhere(what || 'Your ARC'); return; }
    // land where it now lives, marked (사용자 12/03 「정상 bring되면 MY CHI 에 추가된거 보이는거로 페이지 보이게」)
    try { sessionStorage.setItem('arc.justAdded', JSON.stringify({ ids: b.arcs.map(a => a.id), note: `Brought from your other browser · ${what || 'your ARC'}`, at: Date.now() })); } catch { /* no storage */ }
    replace('mychi');
  };
  void v;
  if (doneElsewhere) return (
    <Page label="Added to your ARC">
      <div className="flex flex-col gap-[10px] pt-[24px]">
        <Eyebrow>Added</Eyebrow>
        <h1 className="t-title-page">It&rsquo;s in your ARC</h1>
        <Lead>{doneElsewhere} joined the ARC you already had. Your other ARC tab shows it now, so you can close this one.</Lead>
      </div>
      <GhostButton onClick={() => replace('home')}>Stay in this tab</GhostButton>
    </Page>
  );
  return (
    <Page label="Bring your ARC">
      <div className="flex flex-col gap-[10px] pt-[24px]">
        <Eyebrow>From your other browser</Eyebrow>
        <h1 className="t-title-page">Bring your ARC here?</h1>
        <Lead>{what || 'Your ARC'} will be added to this browser. Nothing you have here is removed.</Lead>
      </div>
      <Card>
        {b.arcs.filter(a => a.source === 'mine').slice(0, 4).map(a => <span key={a.id} className="t-label-semibold">{a.query}</span>)}
        <Fine>It came in the link itself: no account, nothing stored on a server.</Fine>
      </Card>
      <div className="flex flex-col gap-[8px]">
        <PrimaryButton onClick={() => void bring()}>Bring it here</PrimaryButton>
        <GhostButton onClick={() => replace('home')}>Not now</GhostButton>
      </div>
    </Page>
  );
}
