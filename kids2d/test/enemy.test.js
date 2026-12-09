import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap } from '../js/map.js';
import { createEnemy, stepEnemy } from '../js/enemy.js';

const map = parseMap(MAP_ROWS);
const rng = () => 0.5;
const P = (c, r) => ({ x: c * 32 + 16, y: r * 32 + 16, r: 9, hiding: false });

test('chases when player is close with line of sight', () => {
  const e = createEnemy({ x: 10 * 32 + 16, y: 11 * 32 + 16 }, 1);
  stepEnemy(e, map, P(14, 11), 0, 1 / 60, rng);
  assert.equal(e.state, 'chase');
});

test('stays wandering when player is behind walls and far', () => {
  const e = createEnemy({ x: 4 * 32 + 16, y: 18 * 32 + 16 }, 1);
  stepEnemy(e, map, P(25, 3), 0, 1 / 60, rng);
  assert.equal(e.state, 'wander');
});

test('hidden player is never caught, enemy checks then leaves', () => {
  const e = createEnemy({ x: 12 * 32 + 16, y: 9 * 32 + 16 }, 1);
  const pl = P(14, 9);
  pl.hiding = true;
  let caught = false, sawCheck = false;
  for (let i = 0; i < 60 * 2; i++) {
    const r = stepEnemy(e, map, pl, 0, 1 / 60, rng);
    caught ||= r.caught;
    sawCheck ||= e.state === 'check_hide';
  }
  assert.equal(caught, false);
  assert.equal(sawCheck, true);
  for (let i = 0; i < 60 * 6; i++) stepEnemy(e, map, pl, 0, 1 / 60, rng);
  assert.notEqual(e.state, 'check_hide');
});

test('caught when touching a visible player', () => {
  const e = createEnemy({ x: 10 * 32 + 16, y: 11 * 32 + 16 }, 1);
  const r = stepEnemy(e, map, P(10, 11), 0, 1 / 60, rng);
  assert.equal(r.caught, true);
});

test('noise sends enemy to search', () => {
  const e = createEnemy({ x: 4 * 32 + 16, y: 11 * 32 + 16 }, 1);
  stepEnemy(e, map, P(20, 11), 600, 1 / 60, rng);
  // 시야 140 밖이지만 소음 반경 안
  assert.equal(e.state, 'search');
});

test('speedScale scales chase speed', () => {
  const run = (s) => {
    const e = createEnemy({ x: 10 * 32 + 16, y: 11 * 32 + 16 }, s);
    const x0 = e.x;
    for (let i = 0; i < 30; i++) stepEnemy(e, map, P(14, 11), 0, 1 / 60, rng);
    return Math.abs(e.x - x0);
  };
  assert.ok(Math.abs(run(0.8) / run(1) - 0.8) < 0.05);
});
