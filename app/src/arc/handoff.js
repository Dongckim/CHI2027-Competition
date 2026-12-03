// Leaving an in-app browser and carrying ARC along (stage C5; 사용자 12/03 「카톡 브라우저와 safari … 메인 브라우저에 저장이 안되는
// 문제」 → 「3번(빠져나가기) + 4번(넘겨주기) 조합」). ARC keeps everything in the browser it runs in, and an app's built-in browser
// (KakaoTalk, Instagram, LINE…) has storage of its own. So: KakaoTalk is asked to open the page in the phone's browser; other
// in-app browsers get a note; and a "move" link carries this browser's ARC to another one in the address's #fragment, which
// browsers never send to a server (no account, nothing stored by us).

/** Which app's built-in browser this is, or null for a normal browser. */
export function inAppOf(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  if (/KAKAOTALK/i.test(ua)) return { id: 'kakao', name: 'KakaoTalk' };
  if (/LinkedInApp/i.test(ua)) return { id: 'linkedin', name: 'LinkedIn' };
  if (/Instagram/.test(ua)) return { id: 'instagram', name: 'Instagram' };
  if (/FBAN|FBAV|FB_IAB/.test(ua)) return { id: 'facebook', name: 'Facebook' };
  if (/\bLine\//.test(ua)) return { id: 'line', name: 'LINE' };
  if (/NAVER\(inapp|NAVER\//.test(ua)) return { id: 'naver', name: 'NAVER' };
  if (/DaumApps/.test(ua)) return { id: 'daum', name: 'Daum' };
  return null;
}
export const isAndroid = (ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) => /Android/i.test(ua);
export const phoneBrowser = ua => (isAndroid(ua) ? 'Chrome' : 'Safari');

/** KakaoTalk opens this address in the phone's own browser. */
export const kakaoExternal = url => `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
/** Android: Chrome opens this address (the #fragment rides along; Android reads the intent from the last #). */
export const chromeIntent = url => { const u = new URL(url); return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;end`; };

// ── the move link: #/v7/move/<data>, data = deflate(JSON) in base64url (plain base64url where CompressionStream is missing) ──
const b64u = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

/** What moves: the questions (whole Arcs), this phone's v7 lists (not Claude's cached answers: they are big and come back) and heard talks. */
export function bundleOf(arcs, v7, heard) {
  const { why: _why, ...lists } = v7 ?? {}; // eslint-disable-line no-unused-vars
  return { v: 1, arcs, v7: lists, heard: [...heard] };
}
export async function encodeMove(bundle) {
  const raw = new TextEncoder().encode(JSON.stringify(bundle));
  if (typeof CompressionStream === 'function') return `z${b64u(await pipe(raw, new CompressionStream('deflate-raw')))}`;
  return `j${b64u(raw)}`;
}
export async function decodeMove(data) {
  try {
    const bytes = unb64u(data.slice(1));
    const json = data[0] === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : data[0] === 'j' ? bytes : null;
    const b = json && JSON.parse(new TextDecoder().decode(json));
    return b?.v === 1 && Array.isArray(b.arcs) ? b : null;
  } catch { return null; }
}

const union = (a = [], b = []) => [...new Set([...a, ...b])];
/** This browser's lists with the moved ones added (nothing here is lost; the moved question opens). */
export function mergeV7(here, moved) {
  const out = { ...here };
  for (const k of ['saved', 'day', 'skip', 'friends', 'asked', 'hidden', 'mine']) out[k] = union(here?.[k], moved?.[k]);
  for (const k of ['choice', 'wild', 'themes', 'anyway', 'also', 'origin', 'view', 'paperOf', 'askedOn']) out[k] = { ...(moved?.[k] ?? {}), ...(here?.[k] ?? {}) };
  out.picks = { ...(here?.picks ?? {}) };
  for (const [id, keys] of Object.entries(moved?.picks ?? {})) out.picks[id] = union(here?.picks?.[id], keys);
  out.added = { ...(here?.added ?? {}) };
  for (const id of Object.keys(moved?.added ?? {})) out.added[id] = { ...moved.added[id], ...(here?.added?.[id] ?? {}) };
  // the question open here stays open: a move adds, it does not switch (사용자 12/03 「친구 내용으로 다 바뀌어버려」)
  out.current = here?.current ?? moved?.current ?? null;
  out.welcomed = true;
  return out;
}
