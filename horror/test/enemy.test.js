import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ROWS, parseMap, cellToWorld } from '../js/map.js';
import { Enemy, STATE } from '../js/enemy.js';
import { moveNoiseRadius, NOISE } from '../js/noise.js';

const mk = (cell = { cx: 6, cy: 8 }) => {
  const m = parseMap(MAP_ROWS);
  const e = new Enemy(m, cell, () => 0.5);
  return { m, e };
};
const run = (e, p, sec) => { for (let t = 0; t < sec; t += 0.05) e.update(0.05, p); };
const far = { pos: cellToWorld(1, 1), hidden: false, crouch: false };

test('noise radius ordering: idle < crouch < walk < run', () => {
  assert.equal(moveNoiseRadius({ moving: false }), 0);
  const c = moveNoiseRadius({ moving: true, crouch: true });
  const w = moveNoiseRadius({ moving: true });
  const r = moveNoiseRadius({ moving: true, run: true });
  assert.ok(0 < c && c < w && w < r);
  assert.equal(r, NOISE.run);
});

test('hearing: inside radius investigates, outside ignores', () => {
  const { e } = mk();
  e.hear(cellToWorld(14, 8), 3);
  assert.notEqual(e.state, STATE.INVESTIGATE);
  e.hear(cellToWorld(14, 8), 40);
  assert.equal(e.state, STATE.INVESTIGATE);
});

test('investigating walks to the noise then searches', () => {
  const { e } = mk();
  const target = cellToWorld(12, 8);
  e.hear(target, 40);
  run(e, far, 12);
  assert.ok(Math.hypot(e.pos.x - target.x, e.pos.z - target.z) < 6);
  assert.ok([STATE.SEARCH, STATE.PATROL].includes(e.state) || e.state === STATE.INVESTIGATE);
});

test('sees player in open line of sight, not through walls', () => {
  const { e } = mk({ cx: 6, cy: 5 });
  e.update(0.05, { pos: cellToWorld(9, 5), hidden: false });
  assert.equal(e.state, STATE.CHASE);
  const { e: e2 } = mk({ cx: 6, cy: 5 });
  e2.update(0.05, { pos: cellToWorld(6, 1), hidden: false }); // wall row 4 between
  assert.notEqual(e2.state, STATE.CHASE);
});

test('hidden player is not seen even when close', () => {
  const { e } = mk({ cx: 4, cy: 5 });
  const p = { pos: cellToWorld(2, 6), hidden: true };
  e.update(0.05, p);
  assert.notEqual(e.state, STATE.CHASE);
  assert.equal(e.caught, false);
});

test('hidden player is found only after lingering nearby', () => {
  const { e } = mk({ cx: 3, cy: 5 });
  const p = { pos: cellToWorld(2, 6), hidden: true };
  e.state = STATE.SEARCH; e.searchCenter = { ...p.pos }; e.searchTime = 30; e.wait = 100;
  run(e, p, 2);
  assert.equal(e.caught, false);
  e.pos = { ...cellToWorld(3, 6) };
  run(e, p, 9);
  assert.equal(e.caught, true);
});

test('chase catches an exposed player within reach', () => {
  const { e } = mk({ cx: 6, cy: 5 });
  const p = { pos: cellToWorld(8, 5), hidden: false };
  run(e, p, 3);
  assert.equal(e.caught, true);
});

test('enemy opens doors on its path and reports them', () => {
  const { m, e } = mk({ cx: 3, cy: 5 });
  const opened = [];
  e.onDoor = (d) => opened.push(d);
  e.hear(cellToWorld(3, 2), 80); // room A via door at (3,4)
  run(e, far, 8);
  assert.ok(opened.length >= 1);
  assert.equal(m.doorAt.get(4 * m.w + 3).open, true);
});

test('single step never exceeds max speed * dt', () => {
  const { e } = mk();
  const before = { ...e.pos };
  e.update(0.05, { pos: cellToWorld(9, 8), hidden: false });
  assert.ok(Math.hypot(e.pos.x - before.x, e.pos.z - before.z) <= 4.2 * 0.05 + 1e-6);
});
