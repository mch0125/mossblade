import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap, isSolidAt, lineOfSight, findPath, CELL, worldToCell, cellToWorld } from '../js/map.js';

test('map rows have equal width and expected markers', () => {
  const w = MAP_ROWS[0].length;
  for (const r of MAP_ROWS) assert.equal(r.length, w);
  const m = parseMap(MAP_ROWS);
  assert.equal(m.keys.length, 3);
  assert.equal(m.hides.length >= 3, true);
  assert.ok(m.start && m.enemyStart && m.exit);
});

test('every key and exit reachable from start', () => {
  const m = parseMap(MAP_ROWS);
  for (const t of [...m.keys, m.exit]) {
    const p = findPath(m, m.start, t, { ignoreDoors: true });
    assert.ok(p && p.length > 0, `unreachable ${t.cx},${t.cy}`);
  }
});

test('walls and closed doors are solid, open doors are not', () => {
  const m = parseMap(MAP_ROWS);
  assert.equal(isSolidAt(m, 0, 0), true);
  const d = m.doors[0];
  const pos = cellToWorld(d.cx, d.cy);
  assert.equal(isSolidAt(m, pos.x, pos.z), true);
  d.open = true;
  assert.equal(isSolidAt(m, pos.x, pos.z), false);
});

test('line of sight blocked by walls, clear in open floor', () => {
  const m = parseMap(MAP_ROWS);
  const a = cellToWorld(1, 5), b = cellToWorld(10, 5);
  assert.equal(lineOfSight(m, a, b), true);
  const c = cellToWorld(1, 1), e = cellToWorld(1, 5);
  assert.equal(lineOfSight(m, c, e), false); // wall row 4 between
});

test('worldToCell round trips', () => {
  const p = cellToWorld(3, 2);
  assert.deepEqual(worldToCell(p.x, p.z), { cx: 3, cy: 2 });
  assert.equal(CELL, 2);
});
