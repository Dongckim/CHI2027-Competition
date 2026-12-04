// Owner: sharing (17–22). 17 share sheet → 18 QR · 19 how the link looks in a chat; 20 a received question (#/v7/r/<payload>),
// 21 pick some for My day, 22 make it yours. The link (arc/link.js) carries the question, the neighbourhood and the talks with
// their angles, never a name. Only "Send a copy" exists: the prototype's "Follow along" (live changes) needs a server we do
// not have, so it is not offered.
import { useEffect, useMemo, useState } from 'react';
import { encode } from 'uqr';
import { encodeLink, decodeLink, receivedArc, angleCounts, dayRange, countsText, sharedTalkCount, BAR, MAX_NODES } from '../../arc/link.js';
import { TRIBE } from '../../arc/tribes.js';
import { labelOf } from '../../arc/label.js';
import { isTopic } from '../../arc/topic.js';
import { saveArc, useArcs } from '../../arc/store';
import { warm, engineReady } from '../../arc/live';
import { lockScreenPng, saveLockScreen } from '../../arc/lockscreen';
import { setOnboarded, setQuery, QUERY_MAX } from '../../arc/draft.js';
import { engine, type Arc } from '../../engine';
import { update } from '../../state/useDevice';
import { loadSchedule, loadAbstracts, loadDebut } from '../../data/load';
import { abstractFileDay } from '../../explore/format';
import { now as nowMs } from '../../clock.js';
import { PrimaryButton, SecondaryButton, GhostButton, Back, TextLink, Field } from '../ui';
import { Page, Eyebrow, Lead, Fine, Sheet, FullOverlay, toast, TalkItem } from '../shell';
import { makePath, setV7, addToDay, setWild, useV7 } from '../state';
import { push, back } from '../nav';
import { kindOfNode } from '../mixes';
import { useProgramme, shortDay, dateNum, daysOf, type Programme } from '../programme';

// the list in the order of Home's mixes: Agrees, It depends, New angle
const ORDER = { S: 0, T: 1, R: 2 } as const;
const byKind = <N extends { angle: 'S' | 'R' | 'T' }>(nodes: N[]) => [...nodes].sort((a, b) => ORDER[a.angle] - ORDER[b.angle]);

const tribeName = (t: string) => (TRIBE as Record<string, { name: string }>)[t]?.name ?? '';
type Extra = { wild?: string[]; picks?: string[] };
// The line that goes with the link in a chat (사용자 12/03 「공유할때 이게 한줄이 붙는데 … 빅테크 식으로 … 간지가 날까」): short, a
// hook rather than a summary, since the preview card under it already shows the counts and the talks
export const shareLine = (arc: Arc) => {
  const year = arc.edition.replace(/\D/g, '');
  return isTopic(arc.query) ? `CHI ${year} on “${arc.query}”` : `How CHI ${year} talks relate to “${arc.query}”`;
};
export const shareUrl = (arc: Arc, extra: Extra = {}) => `${location.origin}/s/${encodeLink(arc, extra)}`;

// ── 17 share sheet (with 19's chat preview inside) · 18 QR ──
export function ShareSheet({ arc, open, onClose }: { arc: Arc | null; open: boolean; onClose: () => void }) {
  const v7 = useV7();
  const [view, setView] = useState<'share' | 'qr'>('share');
  // the button itself says it worked: a toast sits behind the open sheet (user 12/02 「됐는지 안됐는지 몰라」)
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (open) { setView('share'); setCopied(false); } }, [open]);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(t); }, [copied]);
  if (!arc) return null;
  const extra: Extra = { wild: v7.wild[arc.id] ?? [], picks: v7.picks[arc.id] ?? [] }; // the bar the sharer sees travels with the link
  const url = shareUrl(arc, extra);
  const q = arc.query.length > 40 ? `${arc.query.slice(0, 40)}…` : arc.query;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); return; } catch { /* no clipboard (http, old browser): the system sheet */ }
    if (navigator.share) { try { await navigator.share({ title: arc.query, url }); } catch { /* closed by the person */ } return; }
    toast(url); // neither: show it to copy by hand
  };
  // a phone: the system share sheet (Messages, KakaoTalk, Slack…) is one tap to a person; a laptop: copy the link
  const canSend = typeof navigator !== 'undefined' && typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;
  // the link alone: with text too, Messages sent two bubbles (a line and the card); the card already says it all (사용자 12/04)
  const send = async () => { try { await navigator.share({ url }); } catch { /* closed by the person */ } };
  return (
    <>
      <Sheet open={open && view === 'share'} onClose={onClose} label="Share">
        <div className="flex flex-col gap-[4px]">
          <h2 className="text-[17px] leading-[1.25] font-extrabold break-words">Share “{q}”</h2>
          <Fine>The link shows your question and talks. Nothing else.</Fine>
        </div>
        {/* what the friend gets, before sending (UX review 12/02: it was one tap deeper, behind a link) */}
        <div className="flex flex-col gap-[6px]">
          <Eyebrow>How it looks in a chat</Eyebrow>
          <ChatPreview arc={arc} compact extra={extra} />
        </div>
        <div className="flex flex-wrap gap-[8px]">
          {canSend
            ? <PrimaryButton size="small" onClick={send} data-share-url={url}>Send link</PrimaryButton>
            : <PrimaryButton size="small" onClick={copy} data-share-url={url}>{copied ? 'Copied ✓' : 'Copy link'}</PrimaryButton>}
          <GhostButton onClick={() => setView('qr')}>Show QR</GhostButton>
        </div>
        {canSend && <TextLink onClick={copy}>{copied ? 'Copied ✓' : 'Copy link'}</TextLink>}
        <span role="status" className="sr-only">{copied ? 'Link copied' : ''}</span>
      </Sheet>
      {open && view === 'qr' && <QrOverlay arc={arc} url={url} onClose={onClose} />}
    </>
  );
}

/** QR modules as squares (each pops in, nearest the centre first) and as one path (the lock-screen picture). Level Q as 17 had. */
function qrOf(url: string) {
  const q = encode(url, { ecc: 'Q', border: 0 });
  const cells: [number, number][] = [];
  q.data.forEach((row, y) => row.forEach((dark, x) => { if (dark) cells.push([x, y]); }));
  return { size: q.size, cells, d: cells.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('') };
}

function QrOverlay({ arc, url, onClose }: { arc: Arc; url: string; onClose: () => void }) {
  const qr = useMemo(() => qrOf(url), [url]);
  const [saving, setSaving] = useState(false);
  const half = qr.size / 2;
  const px = Math.max(1, Math.floor(220 / qr.size)) * qr.size; // whole pixels per module: no seams between squares
  const lockScreen = async (e: React.MouseEvent) => {
    e.stopPropagation(); // the overlay closes on any other tap
    setSaving(true);
    try { await saveLockScreen(await lockScreenPng(arc, qr), `arc-${arc.tribe}.png`); toast('Image ready to save'); }
    catch { toast("Couldn't make the image. Try again."); }
    setSaving(false);
  };
  return (
    <FullOverlay open onClose={onClose} label="QR code">
      <style>{'@media (prefers-reduced-motion: no-preference) { .v7-qrm { transform-box: fill-box; transform-origin: center; animation: v7-qr .5s cubic-bezier(.22,1,.36,1) both; } }'}</style>
      <Eyebrow>Scan to open</Eyebrow>
      <h1 className="t-title-page mb-[6px] max-w-[340px] break-words">{arc.query}</h1>
      <div className="rounded-[16px] bg-white p-[12px]">
        <svg role="img" aria-label={`QR code for the link to: ${arc.query}`} width={px} height={px} viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" fill="#111">
          {qr.cells.map(([x, y]) => <rect key={`${x}.${y}`} className="v7-qrm" x={x} y={y} width={1} height={1} style={{ animationDelay: `${Math.round(Math.hypot(x - half, y - half) / half * 520)}ms` }} />)}
        </svg>
      </div>
      <Fine className="max-w-[300px]">Put it on your lock screen. Tap anywhere to close.</Fine>
      {/* not in Figma: the old 17's lock-screen picture, so "put it on your lock screen" is one tap */}
      <GhostButton onClick={lockScreen} disabled={saving}>Save as lock screen image</GhostButton>
    </FullOverlay>
  );
}

/** What /s/<payload> (functions/share.mjs) and /api/og (functions/og.mjs) really show, from this phone's programme. */
function chatText(arc: Arc, p: Programme | null, extra: Extra = {}) {
  const n = arc.nodes.slice(0, MAX_NODES);
  const d = decodeLink(encodeLink(arc, extra)); // counted from the link itself, as the share page and the picture count it
  const c = d.ok ? angleCounts(d.link.n) : angleCounts(n.map(x => [x.key, x.angle]));
  const all = d.ok ? d.link.n.map(x => `${arc.edition}:${x[0]}`) : n.map(x => x.key); // the Arc, its wildcards and picks, as the receiver gets them
  const seen = sharedTalkCount(all.map(k => [k]), (k: string) => !p || !!p.talk(k));
  const talks = p ? [...new Set(all)].map(k => p.talk(k)).filter(t => t?.day) : [];
  const first = dayRange(talks.map(t => (t!.day ? `${shortDay(t!.day)} ${dateNum(t!.day)}` : null))); // the days' span, as the og picture
  const rooms = new Set(talks.filter(t => t!.kind !== 'Interactive Demos').map(t => t!.roomKey)).size, demos = talks.some(t => t!.kind === 'Interactive Demos');
  return {
    seen,
    desc: [isTopic(arc.query) ? `${seen} CHI talk${seen === 1 ? '' : 's'} on this topic`
      : `How CHI talks relate to this question · ${countsText(c)}`, first].filter(Boolean).join(' · '),
    counts: isTopic(arc.query) ? null : c,
    line: [`${seen} talk${seen === 1 ? "" : "s"}`, p ? `${rooms} room${rooms === 1 ? "" : "s"}${demos ? ' + demos' : ''}` : null, first, `CHI ${arc.edition.replace(/\D/g, '')}`].filter(Boolean).join(' · '),
  };
}
// the picture's own fixed colours (functions/og.mjs COLOR): it is the same in dark mode
const PIC: Record<string, string> = { S: '#1c7454', T: '#9a5b00', R: '#4652b8', W: '#a23472', P: '#14161b' };
export function AnswerBar({ c, height = 6 }: { c: Record<string, number>; height?: number }) {
  return (
    <div aria-hidden="true" className="v7-dist flex gap-[2px] overflow-hidden rounded-full bg-[#dde1e8]" style={{ height }}>
      {BAR.map(k => <span key={k} data-bar={k} className="min-w-0 basis-0" style={{ flexGrow: c[k] ?? 0, background: PIC[k] }} />)}
    </div>
  );
}
function ChatPreview({ arc, compact, extra }: { arc: Arc; compact?: boolean; extra?: Extra }) {
  const p = useProgramme();
  const t = chatText(arc, p, extra);
  return (
    <div className="flex flex-col overflow-hidden rounded-[16px] border border-v7-line bg-v7-card">
      {/* the og:image (functions/og.mjs), drawn small in its own fixed colours (it is a picture, the same in dark mode): white card, accent strip, the question, the angle bar and counts */}
      <div className={`flex ${compact ? 'min-h-[150px] gap-[8px] p-[14px]' : 'min-h-[196px] gap-[10px] p-[18px]'} flex-col border-t-[4px] border-[#2c47c9] bg-white text-[#14161b]`}>
        <span className="t-micro flex items-center gap-[6px]"><b>ARC</b><span className="text-[#5a6070]">· {tribeName(arc.tribe)}</span></span>
        <span className="t-micro text-[#5a6070]">{t.counts ? 'Question' : 'Topic'}</span>
        <span className="line-clamp-3 text-[19px] leading-[1.25] font-bold break-words">{arc.query}</span>
        {t.counts && (
          <AnswerBar c={t.counts} />
        )}
        <span className="t-fine">{t.counts ? countsText(t.counts) : `${chatText(arc, p).seen} CHI talks on this topic`}</span>
        <span className="t-fine text-[#5a6070]">{t.line}</span>
      </div>
      <div className="flex flex-col gap-[2px] px-[12px] py-[10px]">
        <span className="t-label-small">arc2027.com</span>
        <span className="t-fine line-clamp-2 break-words text-v7-ink">{arc.query}</span>
        <span className="t-fine text-v7-muted">{t.desc}</span>
      </div>
    </div>
  );
}

// ── 20–22: a link someone sent ──
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
type Built = { arc: Arc; missing: number; fill?: Promise<void>; wild: string[]; picks: string[]; counts: Record<string, number> } | { error: string };
// One received Arc per link while 20 ⇄ 21 ⇄ 22 are open (abstracts checked, id made once).
const built = new Map<string, Promise<Built>>();
const fills = new Map<string, Promise<void>>(); // Arc id → its quotes being found again
function build(payload: string): Promise<Built> {
  if (!built.has(payload)) built.set(payload, (async (): Promise<Built> => {
    const d = decodeLink(payload);
    if (!d.ok) return { error: d.why };
    const [schedule, debut] = await Promise.all([loadSchedule(), loadDebut()]);
    if (d.link.e !== schedule.meta.edition) return { error: `made for another CHI (${d.link.e})` };
    type Paper = { title: string; authors: string[]; slots: never };
    const paper = (k: string) => schedule.index.papers.get(k) as Paper | undefined;
    const days = [...new Set(d.link.n.map(([id]) => paper(`${d.link.e}:${id}`)).filter(Boolean).map(p => abstractFileDay(p!.slots, schedule.meta.timeZone)))];
    const abstracts: Record<string, string> = Object.assign({}, ...(await Promise.all(days.map(day => loadAbstracts(day)))));
    const debutSet = new Set(debut);
    const r = receivedArc(d.link, { edition: schedule.meta.edition, title: k => paper(k)?.title, abstract: k => abstracts[k], label: labelOf,
      firstAuthorNew: k => !!paper(k) && debutSet.has(paper(k)!.authors[0]), id: newId(), createdAt: nowMs() });
    const arc = r.arc as Arc;
    // v2 links carry no quote places: this phone's engine finds each talk's sentence again (as the old 18). Not waited
    // for: on a first visit the model (29 MB) takes longer than anyone should stare at "Opening…" (12/02: 6–8 s), so
    // the talks show at once and their quotes appear when the engine is ready.
    const bare = arc.nodes.filter(n => !n.evidence);
    // only with the engine already in: opening a link no longer downloads it (V13 PR B); Make it yours does, at Building
    const fill = bare.length && engineReady() ? warm().then(() => engine.judge(arc.query, bare.map(n => n.key))).then(l => l.forEach((j, i) => { if (j?.evidence) bare[i].evidence = j.evidence; }), () => {}) : undefined;
    if (fill) fills.set(arc.id, fill);
    return { arc, missing: r.missing, fill, wild: r.wild, picks: r.picks, counts: angleCounts(d.link.n) };
  })().catch(() => { built.delete(payload); return { error: 'could not load the programme' }; }));
  return built.get(payload)!;
}
function useReceived(payload: string) {
  const [r, setR] = useState<Built | null>(null);
  useEffect(() => {
    let live = true; setR(null);
    build(payload).then(x => { if (!live) return; setR(x); if ('fill' in x) x.fill?.then(() => live && setR({ ...x })); });
    return () => { live = false; };
  }, [payload]);
  return r;
}

const brokenText = (why: string) => why === 'not a share link' ? 'Part of the link is missing or changed (a chat may have cut it short). Ask for the link again.'
  : why === 'made by another version of ARC' ? 'It was made by another version of ARC. Ask for a new link.'
  : why.startsWith('made for another CHI') ? `It was ${why}.`
  : why === 'could not load the programme' ? "The CHI programme couldn't load. Check your connection and open the link again."
  : 'Something in the link is broken. Ask for the link again.';

/** Loading and broken states shared by 20–22; renders `ok` with the Arc otherwise. */
type Side = { wild: string[]; picks: string[]; counts: Record<string, number> };
function WithReceived({ payload, label, children }: { payload: string; label: string; children: (arc: Arc, missing: number, side: Side) => React.ReactNode }) {
  const r = useReceived(payload);
  if (!r) return <Page label={label}><p role="status" className="t-body pt-[40px] text-v7-muted">Opening the shared question…</p></Page>;
  if ('error' in r) {
    return (
      <Page label={label}>
        <h1 className="rise t-title-page pt-[40px]">This link can't be opened</h1>
        <Lead className="rise">{brokenText(r.error)}</Lead>
        <div className="rise"><PrimaryButton onClick={() => { update(s => setQuery(s, '')); push('ask'); }}>Make your own</PrimaryButton></div>
      </Page>
    );
  }
  return <>{children(r.arc, r.missing, { wild: r.wild, picks: r.picks, counts: r.counts })}</>;
}

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
// The same link opened again: say so at once in a sheet, as a store says "You already own this" (사용자 12/03 「already have
// it도 이미 있으면 팝업으로 뜨게」), with the way to where it is; the screen stays under it for a second look.
function AlreadyHave({ arc }: { arc: Arc }) {
  const [open, setOpen] = useState(true);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} label="Already in your questions">
      <h2 className="text-[17px] leading-[1.25] font-extrabold">Already in your questions</h2>
      <p className="t-body text-v7-muted break-words">&ldquo;{arc.query}&rdquo; is already in your questions (Home and My CHI → After CHI), with the same talks.</p>
      <div className="flex flex-wrap gap-[8px] pt-[4px]">
        <PrimaryButton size="small" onClick={() => { setOpen(false); landInMyChi([arc.id], 'Already in your questions'); }}>Open in My CHI</PrimaryButton>
        <GhostButton onClick={() => setOpen(false)}>Look again</GhostButton>
      </div>
    </Sheet>
  );
}

/** Which CHI days a question's talks are on, as a row of day chips (사용자 12/03 「링크 받을떄 이게 어느 날짜에 해당되는 ARC인지까지
 *  From Friend 등등 다 보이게」): the date first, as an invite or a trip card shows it (Google Calendar, Airbnb). */
export function DayStrip({ keys, compact }: { keys: string[]; compact?: boolean }) {
  const p = useProgramme();
  const d = daysOf(p, keys);
  if (!d.length) return null;
  return (
    <div role="list" aria-label="Days at CHI" className="flex flex-wrap gap-[6px]">
      {d.map(x => (
        <span role="listitem" key={x.day} className={cx('inline-flex items-center gap-[4px] rounded-full border border-v7-line bg-v7-card', compact ? 'h-[26px] px-[9px] t-fine' : 'h-[30px] px-[11px] t-body-small')}>
          <b className="font-semibold">{x.label}</b><span className="text-v7-muted">· {x.n} talk{x.n === 1 ? '' : 's'}</span>
        </span>
      ))}
    </div>
  );
}
/** Land on My CHI with what just arrived marked (Spotify, Apple Wallet: after you add, you see it where it now lives). */
export const landInMyChi = (ids: string[], note: string) => {
  try { sessionStorage.setItem('arc.justAdded', JSON.stringify({ ids, note, at: Date.now() })); } catch { /* no storage */ }
  push('mychi');
};

// 20
export function Received({ payload }: { payload: string }) {
  const mine = useArcs();
  return (
    <WithReceived payload={payload} label="Shared question">{(arc, missing, side) => {
      // the same link opened again: it is already in the library (same question and talks)
      const keys = arc.nodes.map(n => n.key).sort().join();
      const kept = mine?.find(a => a.query === arc.query && a.nodes.map(n => n.key).sort().join() === keys);
      const add = async () => {
        // quotes still coming (the engine was getting ready): wait for them as long as the screen used to (4 s), and
        // save once more when they land, so the library copy keeps its quotes either way
        const fill = fills.get(arc.id);
        if (fill) { await Promise.race([fill, new Promise(res => setTimeout(res, 4000))]); void fill.then(() => saveArc(arc)); }
        await saveArc(arc);
        update(setOnboarded);
        setV7(v => ({ friends: v.friends.includes(arc.id) ? v.friends : [...v.friends, arc.id], ...(side.picks.length ? { picks: { ...v.picks, [arc.id]: side.picks } } : {}) }));
        if (side.wild.length) setWild(arc.id, side.wild); // the friend's wildcards and picks come with it, as their bar showed
        landInMyChi([arc.id], 'Added to your questions · it’s on Home too');
      };
      const none = !arc.nodes.length;
      // the count and the list are the same talks, counted by the one function the card uses (V12 P0-2)
      const allKeys = [...new Set([...arc.nodes.map(x => x.key), ...side.wild, ...side.picks])], seen = sharedTalkCount(allKeys.map(k => [k]));
      const nodeKeys = new Set(arc.nodes.map(x => x.key));
      const extras = [...new Set([...side.wild, ...side.picks])].filter(k => !nodeKeys.has(k));
      const c = !isTopic(arc.query) && !none ? side.counts : null;
      return (
        <Page label="Shared question">
          {kept && <AlreadyHave arc={kept} />}
          <div className="rise flex flex-col gap-[4px] pt-[6px]">
            <Eyebrow>A friend shared a question</Eyebrow>
            <h1 className="t-title-page break-words">{arc.query}</h1>
            <Fine>{[`${seen} talk${seen === 1 ? '' : 's'}`, tribeName(arc.tribe)].filter(Boolean).join(' · ')}</Fine>
            <div className="pt-[4px]"><DayStrip keys={allKeys} /></div>
            {/* the same counts the chat preview promised (UX review 12/02: the page dropped them) */}
            {c && <div className="flex flex-col gap-[6px] pt-[4px]"><AnswerBar c={c} height={8} /><p className="t-body-small">{countsText(c)}</p></div>}
            {missing > 0 && <Fine>{missing} {missing === 1 ? 'talk is' : 'talks are'} not in this programme and were left out.</Fine>}
          </div>
          {/* one big button (take them all); the other two ways are small words under it (designer v8 54: 「큰 버튼은 '전부 담기'
              하나만, 나머지 둘은 그 아래 작은 글자로」). Done reads as done (ink outline, ✓) */}
          <div className="rise flex flex-col items-stretch gap-[6px]">
            {kept
              ? <GhostButton aria-disabled="true" className="w-full border-v7-ink">✓ In your questions</GhostButton>
              : <PrimaryButton onClick={add} disabled={none} why="None of these talks is in this programme">Add to my questions</PrimaryButton>}
            <div className="flex flex-wrap gap-x-[20px]">
              {!none && <TextLink onClick={() => push(`r/${payload}/pick`)}>Pick some</TextLink>}
              <TextLink onClick={() => push(`r/${payload}/yours`)}>Make it yours</TextLink>
            </div>
            {/* three ways in, told apart in one line (review 12/02: "no explanation of the difference") */}
            <Fine>Add keeps all {seen} talks. Pick some keeps the ones you choose. Make it yours lets you change the question and builds your own mixes.</Fine>
          </div>
          {/* what ARC is, for a friend who has never seen it: under the shared question, not above it (UX review 12/02: the
              first thing on the screen was the explainer, not what was sent) */}
          <div className="rise t-body-small flex flex-col gap-[4px] rounded-[14px] border border-v7-line bg-v7-card px-[14px] py-[12px]">
            <span><b>New to ARC?</b> It finds the CHI talks that relate to a question: the closest ones, ones in another setting, and another lens.</span>
            <div><TextLink onClick={() => { update(s => setQuery(s, '')); push('ask'); }}>Make your own</TextLink></div>
          </div>
          <div className="flex flex-col">
            {byKind(arc.nodes).map(n => <TalkItem key={n.key} k={n.key} kind={kindOfNode(n)} />)}
            {extras.map(k => <TalkItem key={k} k={k} kind={side.wild.includes(k) ? 'wild' : 'pick'} />)}
          </div>
        </Page>
      );
    }}</WithReceived>
  );
}

// 21
export function Pick({ payload }: { payload: string }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <WithReceived payload={payload} label="Pick some">{arc => {
      const keep = () => {
        addToDay(picked);
        back(`r/${payload}`);
        toast(`Kept ${picked.length} talk${picked.length === 1 ? '' : 's'} in your day`);
      };
      return (
        <Page label="Pick some">
          <div className="rise"><Back onClick={() => back(`r/${payload}`)} /></div>
          <div className="rise flex flex-col gap-[8px] pt-[8px]">
            <h1 className="t-title-page">Pick what to keep</h1>
            <Lead>Only the talks you tick go to your day.</Lead>
          </div>
          <div className="flex flex-col">
            {byKind(arc.nodes).map(n => <TalkItem key={n.key} k={n.key} kind={kindOfNode(n)}
              check={{ on: picked.includes(n.key), toggle: () => setPicked(l => (l.includes(n.key) ? l.filter(k => k !== n.key) : [...l, n.key])) }} />)}
          </div>
          <div className="rise"><PrimaryButton onClick={keep} disabled={!picked.length} why="Pick at least one talk to keep">Keep {picked.length || ''} talk{picked.length === 1 ? '' : 's'}</PrimaryButton></div>
        </Page>
      );
    }}</WithReceived>
  );
}

// 22
export function Yours({ payload }: { payload: string }) {
  const [text, setText] = useState<string | null>(null);
  const [going, setGoing] = useState(false); // one press moves on once (V12 P2-23)
  return (
    <WithReceived payload={payload} label="Make it yours">{arc => {
      const q = text ?? arc.query;
      const go = () => { const t = q.trim().slice(0, QUERY_MAX); if (!t || going) return; setGoing(true); update(s => setQuery(s, t)); push(makePath()); };
      return (
        <Page label="Make it yours">
          <div className="rise"><Back onClick={() => back(`r/${payload}`)} /></div>
          <div className="rise flex flex-col gap-[8px] pt-[8px]">
            <h1 className="t-title-page">Make it yours</h1>
            <Lead>Change the question a little and ARC rebuilds the mixes for you. Their version stays as it was.</Lead>
          </div>
          <div className="rise flex flex-col gap-[6px]">
            <Eyebrow>Your version</Eyebrow>
            <Field label="Your version" multi value={q} onChange={x => setText(x.slice(0, QUERY_MAX))} onEnter={go} />
            {q.length >= QUERY_MAX && <p role="status" className="t-fine text-v7-muted">Keep it under 200 characters for the AI note.</p>}
          </div>
          <div className="rise"><PrimaryButton onClick={go} disabled={!q.trim() || going} why={going ? undefined : 'Type a question to continue'}>Make my mixes</PrimaryButton></div>
        </Page>
      );
    }}</WithReceived>
  );
}
