// The app's side of /api/why (stage C1): send one talk, hand each piece of the explanation to onDelta as it arrives, and
// resolve with the answer only if it passes the same checks against our abstract (app/src/arc/why.js). null means "keep the
// engine's": off, over a limit, offline, a failed check or the phone left the page. No retries: the engine's line is there.
import { checkWhy } from './why.js';

let off = false; // the server said off (503) or a limit (429): not again this visit

export async function streamWhy({ question, cand, abstract, token, onDelta, signal }) {
  if (off || !cand || !token) return null;
  let res;
  try {
    res = await fetch('/api/why', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-arc-device': token }, body: JSON.stringify({ question, talks: [cand] }) });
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
        else if (m.id === cand.id && typeof m.delta === 'string') onDelta?.(m.delta);
        else if (m.id === cand.id && 'ok' in m) end = m;
      }
    }
  } catch { return null; }
  if (!end?.ok) return null;
  const { id: _id, ok: _ok, ...out } = end; // eslint-disable-line @typescript-eslint/no-unused-vars
  if (!checkWhy(out, cand, abstract).ok) return null;
  return { ...out, sentence: cand.cards.find(c => c.n === out.card).sentence, model };
}
