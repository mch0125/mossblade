import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap, findPath } from '../js/map.js';

test('map rows have equal width and expected markers', () => {
  const w = MAP_ROWS[0].length;
  for (const r of MAP_ROWS) assert.equal(r.length, w);
  const m = parseMap();
  assert.equal(m.fuses.length, 3);
  assert.equal(m.batteries.length, 3);
  assert.equal(m.notes.length, 4);
  assert.ok(m.start && m.entityStart && m.exit && m.breaker);
});

test('everything reachable from start', () => {
  const m = parseMap();
  const targets = [...m.fuses, ...m.batteries, ...m.notes, m.breaker, m.exit, m.entityStart];
  for (const t of targets) {
    const p = findPath(m, m.start, t, { ignoreDoors: true });
    assert.ok(p, `unreachable ${t.cx},${t.cy}`);
  }
});
