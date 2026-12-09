import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap } from '../js/map.js';
import { createPlayer, stepPlayer } from '../js/player.js';

const map = parseMap(MAP_ROWS);

test('cannot walk into walls', () => {
  const p = createPlayer(map.start);
  for (let i = 0; i < 120; i++) stepPlayer(p, map, { dx: 0, dy: 1 }, 1 / 60);
  assert.ok(p.y < 13 * 32); // 아래 방 벽(13행)을 못 넘는다
  const q = createPlayer(map.start);
  for (let i = 0; i < 600; i++) stepPlayer(q, map, { dx: 1, dy: 0 }, 1 / 60);
  assert.ok(q.x < 29 * 32);
});

test('diagonal speed equals straight speed', () => {
  const a = createPlayer({ x: 400, y: 350 });
  const b = createPlayer({ x: 400, y: 350 });
  stepPlayer(a, map, { dx: 1, dy: 0 }, 0.1);
  stepPlayer(b, map, { dx: 1, dy: 1 }, 0.1);
  assert.ok(Math.abs(Math.hypot(b.x - 400, b.y - 350) - (a.x - 400)) < 1e-6);
});

test('hiding player does not move and makes no noise', () => {
  const p = createPlayer(map.start);
  p.hiding = true;
  const r = stepPlayer(p, map, { dx: 1, dy: 0 }, 0.1);
  assert.equal(p.x, map.start.x);
  assert.equal(r.noise, 0);
  assert.equal(r.moved, false);
});

test('idle makes no noise, moving does', () => {
  const p = createPlayer({ x: 400, y: 350 });
  assert.deepEqual(stepPlayer(p, map, { dx: 0, dy: 0 }, 0.1), { moved: false, noise: 0 });
  assert.ok(stepPlayer(p, map, { dx: 1, dy: 0 }, 0.1).noise > 0);
});
