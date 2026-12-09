import { MAP_ROWS, parseMap } from './map.js';
import { createPlayer, stepPlayer } from './player.js';
import { createEnemy, stepEnemy } from './enemy.js';

const MAX_DT = 0.05;
const SCARE_RADIUS = 40;
const REACH = 30;
const EXIT_REACH = 48;
export const KEYS_NEEDED = 3;
const EASY_SCARES = [0, 2, 4];
const ATTACK_COOLDOWN = 0.6;
const ATTACK_REACH = 46;
const ATTACK_ARC = 1.3; // 앞쪽 ±75도 정도
const SWING_TIME = 0.25;
const RESPAWN = { easy: 20, normal: 12 };

const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createGame(difficulty = 'normal', rng = Math.random) {
  const map = parseMap(MAP_ROWS);
  const easy = difficulty === 'easy';
  return {
    map, rng, difficulty,
    player: createPlayer(map.start),
    enemy: createEnemy(map.enemyStart, easy ? 0.8 : 1),
    keys: 0,
    keyTaken: map.keys.map(() => false),
    activeScares: easy ? EASY_SCARES : map.scares.map((_, i) => i),
    fired: new Set(),
    events: [],
    state: 'playing',
    paused: false,
    time: 0,
    noise: 0,
    attackCd: 0,
    swing: 0,
  };
}

export function setPaused(game, paused) {
  game.paused = paused;
}

export function updateGame(game, input, dt) {
  if (game.paused || game.state !== 'playing') return;
  dt = Math.min(dt, MAX_DT);
  game.time += dt;
  game.attackCd = Math.max(0, game.attackCd - dt);
  game.swing = Math.max(0, game.swing - dt);
  const { noise } = stepPlayer(game.player, game.map, input, dt);
  game.noise = noise;
  if (game.enemy.state === 'gone') {
    game.enemy.respawn -= dt;
    if (game.enemy.respawn <= 0) respawnEnemy(game);
  }
  const r = game.enemy.state === 'gone' ? { caught: false } : stepEnemy(game.enemy, game.map, game.player, noise, dt, game.rng);
  if (r.caught) {
    game.state = 'caught';
    game.events.push({ type: 'caught' });
    return;
  }
  game.map.scares.forEach((p, i) => {
    if (game.fired.has(i) || !game.activeScares.includes(i)) return;
    if (d2(game.player, p) < SCARE_RADIUS) {
      game.fired.add(i);
      game.events.push({ type: 'scare', index: i, x: p.x, y: p.y });
    }
  });
}

function respawnEnemy(game) {
  const pl = game.player;
  const spots = [game.map.enemyStart, ...game.map.hides];
  const far = spots.reduce((a, b) => (d2(pl, a) >= d2(pl, b) ? a : b));
  game.enemy = createEnemy(far, game.enemy.speedScale);
  game.events.push({ type: 'respawn' });
}

// 야구방망이 휘두르기: 앞쪽 가까이에 있는 인형은 연기처럼 사라졌다가 잠시 뒤 돌아온다.
export function attack(game) {
  if (game.paused || game.state !== 'playing' || game.player.hiding || game.attackCd > 0) return;
  game.attackCd = ATTACK_COOLDOWN;
  game.swing = SWING_TIME;
  game.events.push({ type: 'swing' });
  const e = game.enemy, pl = game.player;
  if (e.state === 'gone' || d2(pl, e) > ATTACK_REACH) return;
  let da = Math.atan2(e.y - pl.y, e.x - pl.x) - pl.facing;
  da = Math.atan2(Math.sin(da), Math.cos(da));
  if (Math.abs(da) > ATTACK_ARC) return;
  e.state = 'gone';
  e.respawn = RESPAWN[game.difficulty] ?? 12;
  game.events.push({ type: 'hit', x: e.x, y: e.y });
}

export function interact(game) {
  if (game.paused || game.state !== 'playing') return;
  const pl = game.player;
  if (pl.hiding) {
    pl.hiding = false;
    game.events.push({ type: 'unhide' });
    return;
  }
  const ki = game.map.keys.findIndex((k, i) => !game.keyTaken[i] && d2(pl, k) < REACH);
  if (ki >= 0) {
    game.keyTaken[ki] = true;
    game.keys += 1;
    game.events.push({ type: 'key', count: game.keys });
    return;
  }
  const h = game.map.hides.find((p) => d2(pl, p) < REACH);
  if (h) {
    pl.hiding = true;
    pl.x = h.x; pl.y = h.y;
    game.events.push({ type: 'hide' });
    return;
  }
  if (game.keys >= KEYS_NEEDED && d2(pl, game.map.exit) < EXIT_REACH) {
    game.state = 'won';
    game.events.push({ type: 'win' });
  }
}

export function restartAfterCaught(game) {
  if (game.state !== 'caught') return;
  const pl = game.player;
  const spot = game.map.hides.reduce((a, b) => (d2(pl, a) <= d2(pl, b) ? a : b));
  pl.x = spot.x; pl.y = spot.y; pl.hiding = false;
  game.enemy = createEnemy(game.map.enemyStart, game.enemy.speedScale);
  game.state = 'playing';
}
