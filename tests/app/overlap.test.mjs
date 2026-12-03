import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ts from '../../app/src/v7/overlap.js';
const M = 60000, at = (h, m = 0) => Date.UTC(2026, 3, 14, h, m);
const talk = (key, h, m, len, room) => ({ key, start: at(h, m), end: at(h, m) + len * M, roomKey: room });

test('overlap: real time spans only, different rooms only', () => {
  const { clash, dayClashes, clashWith } = ts;
  // one session, talks back to back in one room: never a clash
  const a = talk('a', 14, 0, 15, 'r1'), b = talk('b', 14, 15, 15, 'r1'), c = talk('c', 14, 30, 15, 'r1');
  assert.equal(clash(a, b), false); assert.equal(clash(b, c), false);
  assert.deepEqual(dayClashes([a, b, c]), []);
  // the same times in another room do clash
  const x = talk('x', 14, 10, 15, 'r2');
  assert.equal(clash(a, x), true);
  assert.equal(clash(x, c), false, 'ends at 14:25, the other starts 14:30: no clash');
  // touching ends across rooms: no clash
  assert.equal(clash(talk('p', 9, 0, 15, 'r1'), talk('q', 9, 15, 15, 'r2')), false);
  // within 30 minutes but not overlapping: no clash (the old rule would have said yes)
  assert.equal(clash(talk('p', 9, 0, 15, 'r1'), talk('q', 9, 20, 15, 'r2')), false);
  // pairs, earliest first, and Keep settles a pair
  const day = [c, x, a, b];
  assert.deepEqual(dayClashes(day).map(([p, q]) => [p.key, q.key]), [['a', 'x'], ['x', 'b']]);
  assert.deepEqual(dayClashes(day, { 'a|x': 'a' }).map(([p, q]) => [p.key, q.key]), [['x', 'b']]);
  assert.equal(clashWith(talk('s', 14, 5, 15, 'r3'), day)?.key, 'a');
  assert.equal(clashWith(talk('s', 16, 0, 15, 'r3'), day), null);
  // no time: never a clash
  assert.equal(clash({ key: 'n', start: null, end: null, roomKey: 'r9' }, a), false);
});
