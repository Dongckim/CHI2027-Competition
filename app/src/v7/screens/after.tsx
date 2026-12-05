// My CHI → After CHI (stage D1, 사용자 결정 7 「After CHI 순서와 이름」): numbers (0s hidden), What you explored, Heard, Saved,
// Asked at talks. Each list by date; Heard and Saved rows have no + Add (the day is over by then).
import { useEffect, useState } from 'react';
import { useArcs } from '../../arc/store';
import { heardOf } from '../../arc/draft.js';
import { readingTxt } from '../../arc/afterChi.js';
import { useDevice } from '../../state/useDevice';
import { loadPeople } from '../../data/load';
import { Empty, Fine, Shelf, TalkItem, toast } from '../shell';
import { GhostButton } from '../ui';
import { useV7, setCurrent, otherPapersOf } from '../state';
import { listQuestions, useQaToken } from '../../arc/qa';
import { useProgramme, plain, type Programme } from '../programme';
import { push } from '../nav';
import { PasteLink } from './talk';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const byDate = (p: Programme, keys: string[]) => [...keys].sort((a, b) => (p.talk(a)?.start ?? Infinity) - (p.talk(b)?.start ?? Infinity));

export function AfterChi({ just, now }: { just: string[]; now: number }) {
  const p = useProgramme(), v = useV7(), arcs = useArcs(), dev = useDevice();
  const heard = [...(heardOf(dev) as Set<string>)];
  const qs = (arcs ?? []).filter(a => a.source === 'mine' || (a.source === 'received' && v.friends.includes(a.id)));
  const asked = Object.entries(v.askedOn).sort(([, a], [, b]) => (p?.talk(a.talk)?.start ?? a.at) - (p?.talk(b.talk)?.start ?? b.at));
  const nAsked = Math.max(v.asked.length, asked.length);
  // authors loaded up front: Safari refuses a clipboard write that follows an awaited fetch
  const [people, setPeople] = useState<Record<string, { name: string }> | null>(null);
  useEffect(() => { loadPeople().then(setPeople, () => setPeople({})); }, []);
  // ▲ votes from the Q&A store, per talk asked at (offline or no store: no number)
  const token = useQaToken();
  const [votes, setVotes] = useState<Record<string, number>>({});
  const talksAsked = [...new Set(Object.values(v.askedOn).map(x => x.talk))].join('|');
  useEffect(() => {
    if (!token || !talksAsked) return;
    let live = true;
    for (const k of talksAsked.split('|')) listQuestions(token, k).then(l => { if (live) setVotes(o => ({ ...o, ...Object.fromEntries(l.map(x => [x.id, x.votes])) })); }, () => {});
    return () => { live = false; };
  }, [token, talksAsked]);
  const others = otherPapersOf(v);
  const [paste, setPaste] = useState(false);
  if (!p) return null;
  const copy = async () => {
    try {
      if (!people) throw new Error('not yet');
      const items = byDate(p, v.saved).map(k => {
        const raw = p.schedule.index.papers.get(k) as { title: string; authors?: string[]; doi: string | null } | undefined;
        return { key: k, title: raw?.title ? plain(raw.title) : k, authors: (raw?.authors ?? []).map(a => people[a]?.name).filter((x): x is string => !!x), doi: raw?.doi ?? null };
      });
      await navigator.clipboard.writeText(readingTxt(items));
      toast(`Reading list copied with DOI links (${plural(items.length, 'talk')})`);
    } catch { toast("Couldn't copy here. Try again in the browser."); }
  };
  // all four boxes, 0s too: one box alone looked odd (사용자 12/03 「아직 뭐가 없어도 explored box 옆에 다 넣어줘」)
  const numbers = [[qs.length, 'explored'], [heard.length, 'heard'], [v.saved.length, 'saved'], [nAsked, 'asked at talks']] as const;
  const keysOf = (id: string, nodes: { key: string }[]) => new Set([...nodes.map(n => n.key), ...(v.picks[id] ?? []), ...(v.wild[id] ?? [])]);
  return (
    <>
      {(
        <div className="grid grid-cols-2 gap-[8px]">
          {numbers.map(([n, l]) => (
            <div key={l} className="rise flex flex-col items-center gap-[2px] rounded-[14px] border border-v7-line bg-v7-card px-[6px] py-[12px] text-center">
              <b className="text-[28px] leading-[1.1] font-extrabold tabular-nums">{n}</b><span className="t-fine text-v7-muted">{l}</span>
            </div>
          ))}
        </div>
      )}
      <Shelf title="What you explored" />
      {qs.length ? (
        <div>
          {qs.map(a => {
            const ks = keysOf(a.id, a.nodes);
            const mineQ = (k: string) => ks.has(k) || v.origin[k] === a.id; // its talks, and those added while it was open
            const h = heard.filter(mineQ).length, s = v.saved.filter(mineQ).length;
            return (
              <button key={a.id} type="button" onClick={() => { setCurrent(a.id); push('home'); }}
                className="rise flex min-h-[56px] w-full flex-col gap-[2px] border-b border-v7-line py-[10px] text-left">
                {just.includes(a.id) && <span className="t-eyebrow text-v7-accent">Just added</span>}
                <span className="t-label-semibold break-words">{a.query}</span>
                <span className="t-fine text-v7-muted">{[`${h} heard`, `${s} saved`, a.source === 'received' && 'From a friend'].filter(Boolean).join(' · ')}</span>
              </button>
            );
          })}
        </div>
      ) : <Empty>Questions and words you bring to ARC show here.</Empty>}
      {/* a friend's link opens from here too (사용자 12/03 「what you explored 섹션에 다른사람 공유 링크 paste 하는거 하나 더」) */}
      <button type="button" aria-expanded={paste} onClick={() => setPaste(x => !x)} className="flex min-h-[52px] w-full items-center justify-between gap-[8px] border-b border-v7-line py-[10px] text-left">
        <span className="flex flex-col gap-[2px]"><span className="t-label-semibold text-v7-accent">+ Open a link someone sent</span><span className="t-fine text-v7-muted">A friend&rsquo;s shared ARC joins this list</span></span>
      </button>
      {paste && <PasteLink />}
      <Shelf title="Heard" />
      {heard.length ? <div>{byDate(p, heard).map(k => <TalkItem key={k} k={k} noAdd />)}</div>
        : <Empty>Talks you mark “I heard it” show here.</Empty>}
      <Shelf title="Saved" id="saved" action={v.saved.length ? <GhostButton onClick={() => void copy()}>Copy reading list</GhostButton> : undefined} />
      {v.saved.length ? <div>{byDate(p, v.saved).map(k => <TalkItem key={k} k={k} noAdd />)}</div>
        : <Empty>Swipe a talk right to save it without a time.</Empty>}
      <Shelf title="Asked at talks" />
      {asked.length ? (
        <div>
          {asked.map(([id, x]) => {
            const t = p.talk(x.talk);
            // facts only: ARC cannot tell whether it was answered (사용자 12/03 「"✓ Answered" 추정 제거」)
            const ended = !!t?.end && t.end <= now, n = votes[id];
            return (
              <button key={id} type="button" onClick={() => push(`talk/${encodeURIComponent(x.talk)}`)}
                className="rise flex min-h-[56px] w-full flex-col gap-[2px] border-b border-v7-line py-[10px] text-left">
                <span className="t-label-semibold break-words">“{x.text}”</span>
                <span className="t-fine text-v7-muted">{[t?.title && (t.title.length > 48 ? `${t.title.slice(0, 47)}…` : t.title), t?.when].filter(Boolean).join(' · ')}</span>
                <span className="t-label-small text-v7-muted">{[ended ? 'Talk ended' : 'Waiting', n != null && `Me too · ${n}`].filter(Boolean).join(' · ')}</span>
              </button>
            );
          })}
        </div>
      ) : nAsked ? <Fine>{plural(nAsked, 'question')} asked before this list kept the talk.</Fine> : <Empty>Questions you ask the authors show here.</Empty>}
      {others.length > 0 && <>
        <Shelf title={`Your other papers (${others.length})`} id="papers" />
        <div>{byDate(p, others).map(k => <TalkItem key={k} k={k} />)}</div>
      </>}
    </>
  );
}
