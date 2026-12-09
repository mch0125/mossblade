import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, updateGame, interact, setPaused, restartAfterCaught } from '../js/game.js';

const farEnemy = (g) => { g.enemy.x = 4 * 32 + 16; g.enemy.y = 18 * 32 + 16; };
const at = (g, p) => { g.player.x = p.x; g.player.y = p.y; };
const rng = () => 0.5;

test('picking up keys, exit needs 3 keys', () => {
  const g = createGame('normal', rng);
  farEnemy(g);
  at(g, g.map.exit);
  interact(g);
  assert.equal(g.state, 'playing');
  for (const k of g.map.keys) { at(g, k); interact(g); }
  assert.equal(g.keys, 3);
  assert.ok(g.events.some((e) => e.type === 'key'));
  at(g, g.map.exit);
  interact(g);
  assert.equal(g.state, 'won');
});

test('scare fires once per point', () => {
  const g = createGame('normal', rng);
  for (let n = 0; n < 2; n++) {
    farEnemy(g);
    at(g, g.map.scares[0]);
    updateGame(g, { dx: 0, dy: 0 }, 0.016);
    at(g, { x: g.map.start.x, y: g.map.start.y });
    updateGame(g, { dx: 0, dy: 0 }, 0.016);
  }
  assert.equal(g.events.filter((e) => e.type === 'scare').length, 1);
});

test('easy has at most 3 scares, normal has 6', () => {
  for (const [d, max] of [['easy', 3], ['normal', 6]]) {
    const g = createGame(d, rng);
    for (const p of g.map.scares) { farEnemy(g); at(g, p); updateGame(g, { dx: 0, dy: 0 }, 0.016); }
    assert.equal(g.events.filter((e) => e.type === 'scare').length, max);
  }
});

test('paused game does not change', () => {
  const g = createGame('normal', rng);
  setPaused(g, true);
  const before = JSON.stringify([g.player, g.enemy, g.time]);
  updateGame(g, { dx: 1, dy: 0 }, 1);
  assert.equal(JSON.stringify([g.player, g.enemy, g.time]), before);
});

test('huge dt cannot tunnel through walls', () => {
  const g = createGame('normal', rng);
  farEnemy(g);
  updateGame(g, { dx: 0, dy: 1 }, 5);
  assert.ok(g.player.y < 13 * 32);
});

test('restart after caught is idempotent and keeps keys', () => {
  const g = createGame('normal', rng);
  g.keys = 2;
  g.state = 'caught';
  restartAfterCaught(g);
  const snap = JSON.stringify([g.player, g.state, g.keys]);
  restartAfterCaught(g);
  assert.equal(JSON.stringify([g.player, g.state, g.keys]), snap);
  assert.equal(g.state, 'playing');
  assert.equal(g.keys, 2);
});

test('hiding blocks movement until unhide', () => {
  const g = createGame('normal', rng);
  farEnemy(g);
  at(g, g.map.hides[0]);
  interact(g);
  assert.equal(g.player.hiding, true);
  const x = g.player.x;
  updateGame(g, { dx: 1, dy: 0 }, 0.1);
  assert.equal(g.player.x, x);
  interact(g);
  assert.equal(g.player.hiding, false);
});

import { attack } from '../js/game.js';

function stage(g, dx, dy) { // 플레이어를 오른쪽(facing 0)으로 보게 두고, 인형을 상대 위치에 둔다
  at(g, { x: 15 * 32 + 16, y: 11 * 32 + 16 });
  g.player.facing = 0;
  g.enemy.x = g.player.x + dx; g.enemy.y = g.player.y + dy;
}

test('attack makes a nearby enemy in front vanish', () => {
  const g = createGame('normal', rng);
  stage(g, 30, 0);
  attack(g);
  assert.equal(g.enemy.state, 'gone');
  assert.ok(g.events.some((e) => e.type === 'hit'));
});

test('attack misses behind or out of range', () => {
  for (const [dx, dy] of [[-30, 0], [90, 0]]) {
    const g = createGame('normal', rng);
    stage(g, dx, dy);
    attack(g);
    assert.notEqual(g.enemy.state, 'gone');
    assert.ok(g.events.some((e) => e.type === 'swing'));
  }
});

test('attack has a cooldown', () => {
  const g = createGame('normal', rng);
  stage(g, 200, 0);
  attack(g); attack(g);
  assert.equal(g.events.filter((e) => e.type === 'swing').length, 1);
  updateGame(g, { dx: 0, dy: 0 }, 0.05);
  for (let i = 0; i < 20; i++) updateGame(g, { dx: 0, dy: 0 }, 0.05);
  g.events.length = 0;
  attack(g);
  assert.equal(g.events.filter((e) => e.type === 'swing').length, 1);
});

test('no attack while hiding or paused', () => {
  const g = createGame('normal', rng);
  stage(g, 30, 0);
  g.player.hiding = true;
  attack(g);
  assert.notEqual(g.enemy.state, 'gone');
  g.player.hiding = false; setPaused(g, true);
  attack(g);
  assert.notEqual(g.enemy.state, 'gone');
});

test('vanished enemy returns after the respawn time, far from the player', () => {
  const g = createGame('normal', rng);
  stage(g, 30, 0);
  attack(g);
  assert.equal(g.enemy.state, 'gone');
  for (let i = 0; i < 20 * 5; i++) updateGame(g, { dx: 0, dy: 0 }, 0.05); // 5초
  assert.equal(g.enemy.state, 'gone');
  for (let i = 0; i < 20 * 10; i++) updateGame(g, { dx: 0, dy: 0 }, 0.05); // 합계 15초
  assert.notEqual(g.enemy.state, 'gone');
  assert.ok(g.events.some((e) => e.type === 'respawn'));
  assert.ok(Math.hypot(g.enemy.x - g.player.x, g.enemy.y - g.player.y) > 150);
});

test('gone enemy cannot catch the player', () => {
  const g = createGame('normal', rng);
  stage(g, 5, 0);
  g.enemy.state = 'gone'; g.enemy.respawn = 100;
  updateGame(g, { dx: 0, dy: 0 }, 0.05);
  assert.equal(g.state, 'playing');
});
