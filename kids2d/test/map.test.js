import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap, isSolidAt, lineOfSight, findPath } from '../js/map.js';

test('map rows have equal width and expected markers', () => {
  const w = MAP_ROWS[0].length;
  for (const r of MAP_ROWS) assert.equal(r.length, w);
  const m = parseMap(MAP_ROWS);
  assert.equal(m.keys.length, 3);
  assert.ok(m.hides.length >= 4);
  assert.equal(m.scares.length, 6);
  assert.ok(m.start && m.enemyStart && m.exit);
});

test('everything is reachable from start', () => {
  const m = parseMap(MAP_ROWS);
  for (const t of [...m.keys, ...m.hides, ...m.scares, m.exit, m.enemyStart]) {
    assert.ok(findPath(m, m.start, t).length > 0 || (t.x === m.start.x && t.y === m.start.y));
  }
});

test('line of sight blocked by walls, open in corridor', () => {
  const m = parseMap(MAP_ROWS);
  assert.equal(lineOfSight(m, { x: 3 * 32 + 16, y: 3 * 32 + 16 }, { x: 3 * 32 + 16, y: 11 * 32 + 16 }), false);
  assert.equal(lineOfSight(m, { x: 3 * 32 + 16, y: 11 * 32 + 16 }, { x: 20 * 32 + 16, y: 11 * 32 + 16 }), true);
});

test('out of bounds is solid', () => {
  const m = parseMap(MAP_ROWS);
  assert.equal(isSolidAt(m, -5, 10), true);
  assert.equal(isSolidAt(m, 99999, 10), true);
});
