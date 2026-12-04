// npm run qa:auto — every headless check in one command (build first). A check passes when each failure it prints is in
// tests/qa/known-failures.json; anything else fails qa:auto with the screen and value the check printed.
//   npm run qa:auto [-- --no-build] [--only two-tabs,perf] [--deploy https://…] [--legacy]   (deploy: preview-check --public --expect-upstash)
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { failuresOf } from './failures.mjs';

const args = process.argv.slice(2);
const arg = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const only = arg('--only')?.split(',');
const deploy = arg('--deploy');
const profilesNow = () => { try { return readdirSync(tmpdir()).filter(d => d.startsWith('arc-')); } catch { return []; } };
// v7 is the app (docs/decisions/008): these are its checks. The earlier screens' checks (they walk 01–25 of the A-stage UI,
// which now opens only with ?ui=v6) run with --legacy; they were not ported and fail on v7 (docs/stages/B1-v7.md ②).
const V7 = [
  ['v7', 'tests/v7/v7-check.mjs'], // 01 → 37 in Chrome: every main flow, sideways scroll, 44 px, 12 px, axe serious 0
  ['v7-motion', 'tests/v7/v7-check.mjs', '--motion'], // the same with motion on: transitions and reveals must not break a step
  ['v7-webkit', 'tests/v7/v7-webkit.mjs'], // the same flow by touch in WebKit (iPhone 14), 390/375/360 wide
  ['v7-webkit-motion', 'tests/v7/v7-webkit.mjs', '--motion'],
  ['two-tabs', 'tests/qa/two-tabs-check.mjs'],
  ['perf', 'tests/qa/perf-check.mjs'],
  ['requests', 'tests/qa/requests-check.mjs'],
  ['link', 'tests/qa/link-check.mjs'], // share link round trip on v7 20
  ['desktop', 'tests/qa/desktop-check.mjs'], // user 11/28: the phone frame at 1440×900 and 1280×720
  ['offline', 'tests/arc/offline-check.mjs'], // v7 01 → 13 → 16 with the server off
];
const LEGACY = [
  ['press', 'tests/qa/press-check.mjs'], ['orb', 'tests/qa/orb-check.mjs'], ['webkit', 'tests/qa/webkit-check.mjs'],
  ['height', 'tests/qa/height-check.mjs'], ['cards', 'tests/qa/cards-check.mjs'], ['flow', 'tests/qa/flow-check.mjs'],
  ['yours', 'tests/qa/yours-check.mjs'], ['swap', 'tests/qa/swap-check.mjs'], ['a11y', 'tests/arc/a11y-check.mjs'],
  ['create', 'tests/arc/create-check.mjs'], ['arc', 'tests/arc/arc-check.mjs'], ['share', 'tests/arc/share-check.mjs'],
];
const CHECKS = [
  ...(args.includes('--legacy') ? LEGACY : V7),
  ...(deploy ? [['deploy', 'tests/arc/preview-check.mjs', deploy, '--public', '--expect-upstash']] : []),
].filter(([n]) => !only || only.includes(n));
const known = JSON.parse(readFileSync(new URL('known-failures.json', import.meta.url), 'utf8')).known;

if (!args.includes('--no-build')) {
  console.log('build …');
  const b = spawnSync('npm', ['run', '-s', 'build'], { stdio: ['ignore', 'ignore', 'inherit'] });
  if (b.status) { console.error('build failed'); process.exit(1); }
}
const seen = new Set(), rows = [];
for (const [name, script, ...rest] of CHECKS) {
  const t = Date.now();
  const before = new Set(profilesNow());
  const r = spawnSync('node', ['--experimental-websocket', script, ...rest], { encoding: 'utf8', timeout: 15 * 60_000, maxBuffer: 64 << 20 });
  // a check killed by the timeout (or a crash) leaves its Chrome profile; this check's new ones are done with
  for (const d of profilesNow()) if (!before.has(d)) try { rmSync(join(tmpdir(), d), { recursive: true, force: true }); } catch {}
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const fails = failuresOf(out, r.status ?? 1);
  const unknown = fails.filter(l => { const k = known.find(x => x.check === name && l.includes(x.match)); if (k) seen.add(k); return !k; });
  const status = unknown.length ? 'FAIL' : fails.length ? 'PASS (known)' : 'PASS';
  rows.push({ name, status, known: fails.length - unknown.length, unknown, s: Math.round((Date.now() - t) / 1000) });
  console.log(`${status.padEnd(12)} ${name.padEnd(9)} ${String(rows.at(-1).s).padStart(4)} s${fails.length - unknown.length ? `  ${fails.length - unknown.length} known` : ''}`);
  for (const u of fails.filter(l => !unknown.includes(l))) console.log(`    known: ${u.slice(0, 300)}`); // quarantined, still reported
  for (const u of unknown) console.log(`    ${u.slice(0, 300)}`);
  if (unknown.length) console.log(out.split('\n').filter(Boolean).slice(-25).map(l => `    | ${l.slice(0, 240)}`).join('\n'));
}
const stale = known.filter(k => !k.flaky && CHECKS.some(([n]) => n === k.check) && !seen.has(k)); // a flaky one passing says nothing
for (const k of stale) console.log(`note: known failure not seen any more (fixed? remove it from tests/qa/known-failures.json): ${k.check} "${k.match}"`);
const bad = rows.filter(r => r.status === 'FAIL');
console.log(bad.length ? `qa:auto FAIL: ${bad.map(r => r.name).join(', ')}` : `qa:auto PASS: ${rows.length} checks${rows.some(r => r.known) ? `, ${rows.reduce((n, r) => n + r.known, 0)} known failures (tests/qa/known-failures.json)` : ''}`);
process.exit(bad.length ? 1 : 0);
