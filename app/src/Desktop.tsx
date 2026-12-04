// Desktop (user 11/28 「데스크톱 폰 틀」): on a wide screen with a mouse, ARC in a 390×844 phone frame in the middle, scaled down
// when the window is short, and beside it what ARC is and a QR code to open this same page on a phone.
// The frame is an iframe of this same page (the fallback the user allowed): inside it the app sees a 390×844 phone viewport,
// so its sheets, popups and keyboard code (innerWidth, innerHeight, visualViewport, position: fixed) work unchanged.
// The address follows the frame (hash kept in sync both ways); the QR is drawn here, nothing is fetched.
import { useEffect, useMemo, useRef, useState } from 'react';
import { markFirstDrawn } from './splash';
import { qrPath } from './screens/arc/Share';

// v7 (the default) is light: the drawn status bar and home indicator are ink; the earlier screens (?ui=v6) were dark
const LEGACY = (() => { try { return new URLSearchParams(location.search).get('ui') === 'v6' || sessionStorage.getItem('arc.ui') === 'v6'; } catch { return false; } })();
const INK = LEGACY ? 'text-white' : 'text-[#14161b]', INK_BG = LEGACY ? 'bg-white' : 'bg-[#14161b]';

const W = 390, H = 844, GAP = 48, SIDE = 300;

/** The address a phone should open: a received Arc's short share link, else this page as it is. */
export const phoneUrl = (href: string) => {
  const u = new URL(href), r = u.hash.match(/^#\/r\/([A-Za-z0-9_.-]+)/);
  return r ? `${u.origin}/s/${r[1]}` : `${u.origin}/${u.search}${u.hash}`;
};

export function Desktop() {
  useEffect(() => { markFirstDrawn(); }, []);
  const frame = useRef<HTMLIFrameElement>(null);
  const [href, setHref] = useState(location.href);
  const [box, setBox] = useState({ w: innerWidth, h: innerHeight });
  useEffect(() => { const on = () => setBox({ w: innerWidth, h: innerHeight }); addEventListener('resize', on); return () => removeEventListener('resize', on); }, []);
  const s = Math.min(1, (box.h - GAP) / H, (box.w - GAP) / W), side = box.w >= W * s + SIDE + GAP * 3;
  // the address bar follows the frame; Back or a typed address moves the frame
  useEffect(() => {
    const f = frame.current; if (!f) return;
    let win: Window | null = null, loaded = false;
    const fromFrame = () => { const h = win?.location.hash ?? ''; if (h !== location.hash) history.replaceState(null, '', h || location.pathname + location.search); setHref(location.href); };
    // on load the page's address wins (it may have moved while the frame was loading); after that the frame leads
    const load = () => { loaded = true; try { win = f.contentWindow; win?.addEventListener('hashchange', fromFrame); if (win && win.location.hash !== location.hash) win.location.hash = location.hash; } catch { /* other origin */ } };
    const toFrame = () => {
      if (!loaded) f.src = location.pathname + location.search + location.hash; // not in yet: load the new place instead
      else try { const w = f.contentWindow; if (w && w.location.hash !== location.hash) w.location.hash = location.hash; } catch { /* gone */ }
      setHref(location.href);
    };
    f.addEventListener('load', load); addEventListener('hashchange', toFrame);
    return () => { f.removeEventListener('load', load); removeEventListener('hashchange', toFrame); try { win?.removeEventListener('hashchange', fromFrame); } catch { /* gone */ } };
  }, []);
  // the status bar's clock: this computer's time, as a phone would show
  const [clock, setClock] = useState(() => new Date().toTimeString().slice(0, 5));
  useEffect(() => { const t = setInterval(() => setClock(new Date().toTimeString().slice(0, 5)), 15000); return () => clearInterval(t); }, []);
  const url = phoneUrl(href);
  const qr = useMemo(() => qrPath(url), [url]);
  return (
    <main className="fixed inset-0 flex items-center justify-center bg-arc-bg font-sans text-arc-text" style={{ gap: GAP }}>
      <div data-phone-frame="" className="shrink-0" style={{ width: W * s, height: H * s }}>
        <div className="relative overflow-hidden rounded-[48px] shadow-[0_0_0_10px_#000,0_0_0_11px_rgba(255,255,255,0.12),0_30px_80px_rgba(0,0,0,0.6)]"
          style={{ width: W, height: H, transform: `scale(${s})`, transformOrigin: '0 0' }}>
          <iframe ref={frame} src={location.pathname + location.search + location.hash} title="ARC on a phone" allow="microphone; clipboard-write" className="block border-0" style={{ width: W, height: H }} />
          {/* user 11/28 「아이폰 노치랑 하단 메뉴 영역까지」: the status bar with the Dynamic Island (54 high) and the home indicator
              (34) drawn over the frame; the app inside leaves exactly that room (:root[data-framed] in tokens.css) */}
          <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 flex h-[54px] items-center justify-between px-[34px] pt-[3px] text-[17px] font-semibold ${INK}`}>
            <span className="w-[54px] text-center">{clock}</span>
            <span className="absolute top-[11px] left-1/2 h-[37px] w-[126px] -translate-x-1/2 rounded-full bg-black" />
            <svg width="78" height="13" viewBox="0 0 78 13" fill="currentColor">
              <rect x="0" y="8" width="3.2" height="4.5" rx="1" /><rect x="5" y="5.5" width="3.2" height="7" rx="1" /><rect x="10" y="3" width="3.2" height="9.5" rx="1" /><rect x="15" y="0.5" width="3.2" height="12" rx="1" />
              <path d="M30.5 3.2a9.6 9.6 0 0 1 12.9 0l-1.3 1.4a7.7 7.7 0 0 0-10.3 0zM33 6a5.9 5.9 0 0 1 7.9 0l-1.3 1.4a4 4 0 0 0-5.3 0zM35.5 8.8a2.2 2.2 0 0 1 2.9 0L37 10.3z" />
              <rect x="51.5" y="0.5" width="23" height="12" rx="3.6" fill="none" stroke="currentColor" strokeOpacity=".4" /><rect x="53.5" y="2.5" width="16" height="8" rx="2" /><path d="M76 4.5v4a2 2 0 0 0 0-4z" fillOpacity=".4" />
            </svg>
          </div>
          <span aria-hidden="true" className={`pointer-events-none absolute bottom-[8px] left-1/2 h-[5px] w-[134px] -translate-x-1/2 rounded-full ${INK_BG}`} />
        </div>
      </div>
      {side && (
        <aside className="flex flex-col gap-5" style={{ width: SIDE }}>
          <p className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">ARC finds the CHI talks closest to your question, the ones that see it through another lens, and a few wildcards.</p>
          <p className="text-[15px] leading-[22px] text-arc-text-2">It is made for your phone at the conference. This is the same app, framed.</p>
          <div className="flex items-center gap-4">
            <svg role="img" aria-label="QR code: open this page on your phone" viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} width={132} height={132} className="shrink-0 rounded-xl bg-white" shapeRendering="crispEdges">
              <path d={qr.d} fill="#000" />
            </svg>
            <p className="text-[15px] font-semibold">Open on your phone<span className="mt-1 block text-[13px] font-medium text-arc-text-3">Point the camera here.</span></p>
          </div>
        </aside>
      )}
    </main>
  );
}
