// A local mirror of the deploy's model files for checks run against a deploy (--url): the first run fetches each
// /model/<file>?v=<sha> once and keeps it under the temp folder by that sha; later runs answer from disk through CDP
// Fetch, so a check does not spend a minute downloading 36 MB again (사용자 12/03 「모델을 매번 새로 받지 말고 한 번 받아
// 재사용하게 … 시간 제한 늘리는 방식 말고」). Same origin, same deploy: only the bytes come from disk. A new model has a new sha,
// so a new folder. Works on the page and on the engine's worker (auto-attached sessions).
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = join(tmpdir(), 'arc-model-mirror');
const TYPE = { '.json': 'application/json', '.npy': 'application/octet-stream' };

/**
 * send(method, params, sessionId) and on(method, f(params, sessionId)) from a CDP page connection.
 * → stats { fromDisk, fetched } (read after the run)
 */
export async function mirrorModel(send, on, { blockWhy = false } = {}) {
  const stats = { fromDisk: 0, fetched: 0 };
  // blockWhy: /api/why answers "off" in this browser only, so a check against a deploy costs no Claude calls (사용자 12/03)
  const patterns = [{ urlPattern: '*/model/*', requestStage: 'Request' }, ...(blockWhy ? [{ urlPattern: '*/api/why*', requestStage: 'Request' }] : [])];
  const enable = sessionId => send('Fetch.enable', { patterns }, sessionId);
  on('Fetch.requestPaused', async ({ requestId, request }, sessionId) => {
    const u = new URL(request.url), sha = u.searchParams.get('v');
    if (u.pathname.startsWith('/api/why')) { stats.whyBlocked = (stats.whyBlocked ?? 0) + 1; return send('Fetch.fulfillRequest', { requestId, responseCode: 503, body: Buffer.from('{"off":true}').toString('base64'), responseHeaders: [{ name: 'content-type', value: 'application/json' }] }, sessionId); }
    if (request.method !== 'GET' || !sha || !/^[0-9a-f]{8,64}$/.test(sha)) return send('Fetch.continueRequest', { requestId }, sessionId);
    const file = join(ROOT, sha, u.pathname.replace(/^\/model\//, '').replace(/\.\.+/g, '_'));
    try {
      if (existsSync(file)) stats.fromDisk++;
      else {
        const r = await fetch(request.url);
        if (!r.ok) return send('Fetch.continueRequest', { requestId }, sessionId);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, Buffer.from(await r.arrayBuffer()));
        stats.fetched++;
      }
      const ext = file.slice(file.lastIndexOf('.'));
      await send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: readFileSync(file).toString('base64'),
        responseHeaders: [{ name: 'content-type', value: TYPE[ext] ?? 'application/octet-stream' }, { name: 'access-control-allow-origin', value: '*' }] }, sessionId);
    } catch { await send('Fetch.continueRequest', { requestId }, sessionId); }
  });
  // the engine downloads in a Web Worker: attach to workers as they start and intercept there too
  on('Target.attachedToTarget', async ({ sessionId, targetInfo, waitingForDebugger }) => {
    if (targetInfo.type === 'worker' || targetInfo.type === 'service_worker') await enable(sessionId);
    if (waitingForDebugger) await send('Runtime.runIfWaitingForDebugger', {}, sessionId);
  });
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  await enable();
  return stats;
}

/** Fill the mirror for a deploy before a check starts (files already on disk are skipped). → { sha, files, fetched } */
export async function prefetchModel(base) {
  const manifest = await (await fetch(new URL('model.json', base))).json();
  const sha = manifest.sha256.slice(0, 12); // the worker asks for ?v=<first 12 of the sha> (ondevice.worker.js)
  let fetched = 0;
  const names = Object.keys(manifest.files);
  for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map(async name => {
    const file = join(ROOT, sha, name.replace(/\.\.+/g, '_'));
    if (existsSync(file)) return;
    const r = await fetch(new URL(`model/${name}?v=${sha}`, base));
    if (!r.ok) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await r.arrayBuffer())); fetched++;
  }));
  return { sha, files: names.length, fetched };
}
