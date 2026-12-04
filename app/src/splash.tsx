// The launch screen (Figma v8 "Splash" 1292:3854): an ink arc with ARC under it on the app's light ground. The same picture is
// in index.html before any script runs, then here wherever a screen's code or the phone's data is still coming, so the first
// visit never shows an empty white page (사용자 12/04 「처음 들어감녀 갑자기 흰 화면 … 스플래시 화면으로 가려두고」).
/** The first screen is drawn: the launch screen over it (index.html) fades away. Later screens never show the splash again. */
export let firstDrawn = false;
export function markFirstDrawn() {
  if (firstDrawn) return;
  firstDrawn = true;
  // after the browser has painted the screen under it, so the fade shows the screen, not a blank
  requestAnimationFrame(() => requestAnimationFrame(() => (window as Window & { __arcReady?: () => void }).__arcReady?.()));
}
export function Splash() {
  return (
    <div role="status" aria-label="ARC is loading" style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f7f8fa', zIndex: 1 }}>
      <svg width="168" height="90" viewBox="0 0 168 90" aria-hidden="true">
        <path d="M6 84A78 78 0 0 1 162 84" fill="none" stroke="#14161b" strokeWidth="4" />
        <text x="84" y="83" textAnchor="middle" fontFamily="'Google Sans Flex', Inter, system-ui, sans-serif" fontSize="32" fontWeight="700" letterSpacing="1" fill="#5a6070">ARC</text>
      </svg>
    </div>
  );
}
