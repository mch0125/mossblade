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
