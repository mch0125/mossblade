import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMap, cellToWorld } from '../js/map.js';
import { Entity, isLit, CATCH_DIST } from '../js/entity.js';

const setup = () => {
  const m = parseMap();
  const e = new Entity(m); e.active = true;
  const player = cellToWorld(m.start.cx, m.start.cy);
  return { m, e, player };
};

test('inactive entity never moves', () => {
  const { e, player } = setup(); e.active = false;
  const p0 = { ...e.pos };
  for (let i = 0; i < 100; i++) e.update(0.1, { player, lit: false });
  assert.deepEqual(e.pos, p0);
});

test('lit entity freezes', () => {
  const { e, player } = setup();
  const p0 = { ...e.pos };
  for (let i = 0; i < 100; i++) e.update(0.1, { player, lit: true });
  assert.deepEqual(e.pos, p0);
});

test('unlit entity reaches and catches the player, opening doors', () => {
  const { m, e, player } = setup();
  let caught = false, opened = 0;
  for (let i = 0; i < 4000 && !caught; i++) {
    const r = e.update(0.05, { player, lit: false });
    if (r.doorOpened) opened++;
    caught = r.caught;
  }
  assert.ok(caught);
  assert.ok(opened > 0);
  assert.ok(Math.hypot(player.x - e.pos.x, player.z - e.pos.z) <= CATCH_DIST + 0.01);
});

test('blackout keeps entity from touching the player', () => {
  const { e, player } = setup();
  for (let i = 0; i < 4000; i++) { const r = e.update(0.05, { player, lit: false, blackout: true }); assert.equal(r.caught, false); }
  assert.ok(Math.hypot(player.x - e.pos.x, player.z - e.pos.z) >= 3.0);
});

test('isLit respects cone, range, light switch and walls', () => {
  const m = parseMap();
  const from = cellToWorld(2, 7);
  const target = { x: from.x + 8, z: from.z };
  const yawEast = -Math.PI / 2; // forward = (-sin, -cos) = (1,0)
  assert.equal(isLit({ map: m, from, yaw: yawEast, target, lightOn: true }), true);
  assert.equal(isLit({ map: m, from, yaw: yawEast, target, lightOn: false }), false);
  assert.equal(isLit({ map: m, from, yaw: yawEast + 1.5, target, lightOn: true }), false);
  assert.equal(isLit({ map: m, from, yaw: yawEast, target: { x: from.x + 40, z: from.z }, lightOn: true }), false);
  const behindWall = cellToWorld(4, 3); // 방 안, 닫힌 문 너머
  assert.equal(isLit({ map: m, from: cellToWorld(4, 7), yaw: Math.PI, target: behindWall, lightOn: true }), false);
});
