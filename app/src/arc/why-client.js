// The app's side of /api/why (stage C1·C2): send one talk (or one person with their talks), hand each piece of the
// explanation to onDelta as it arrives, and resolve with the answer only if it passes the same checks against our abstracts
// (app/src/arc/why.js). null means "keep what the app had": off, over a limit, offline, a failed check or the phone left.
// No retries: the page works without it.
import { checkWhy, checkPerson } from './why.js';

let off = false; // the server said off (503) or a limit (429): not again this visit

async function stream({ body, id, token, onDelta, signal }) {
  if (off || !token) return null;
  let res;
  try {
    res = await fetch('/api/why', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-arc-device': token }, body: JSON.stringify(body) });
  } catch { return null; }
  if (res.status === 503 || res.status === 429) { off = true; return null; }
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = '', model = '', end = null;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
        if (!line.trim()) continue;
        const m = JSON.parse(line);
        if (m.meta) model = m.meta.model;
        else if (m.id === id && typeof m.delta === 'string') onDelta?.(m.delta);
        else if (m.id === id && 'ok' in m) end = m;
      }
    }
  } catch { return null; }
  if (!end?.ok) return null;
  const { id: _id, ok: _ok, ...out } = end; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { out, model };
}

/** One talk of the question. */
export async function streamWhy({ question, cand, abstract, token, onDelta, signal }) {
  if (!cand) return null;
  const r = await stream({ body: { question, talks: [cand] }, id: cand.id, token, onDelta, signal });
  if (!r || !checkWhy(r.out, cand, abstract).ok) return null;
  return { ...r.out, sentence: cand.cards.find(c => c.n === r.out.card).sentence, model: r.model };
}

/** One person and their talks (≤ 6). abstracts: talk id → our abstract. */
export async function streamPerson({ question, person, cands, abstracts, token, onDelta, signal }) {
  if (!cands?.length) return null;
  const r = await stream({ body: { question, person, talks: cands }, id: 'person', token, onDelta, signal });
  if (!r || !checkPerson(r.out, cands, c => abstracts[c.id] ?? '').ok) return null;
  const talk = cands.find(c => c.id === r.out.talk);
  return { ...r.out, sentence: talk.cards.find(c => c.n === r.out.card).sentence, model: r.model };
}
