import { lineOfSight, findPath, worldToCell, cellToWorld } from './map.js';

export const WANDER_SPEED = 60;
export const CHASE_SPEED = 95;
const SIGHT = 140;
const CATCH = 14;
const SEARCH_TIME = 4;
const CHECK_TIME = 2.5;

export function createEnemy(start, speedScale = 1) {
  return {
    x: start.x, y: start.y, state: 'wander', speedScale,
    target: null, path: [], repath: 0, timer: 0, cooldown: 0, heading: 0,
  };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function goTo(e, map, target, speed, dt) {
  e.repath -= dt;
  if (e.repath <= 0 || !e.path.length) {
    e.path = findPath(map, e, target);
    e.repath = 0.5;
  }
  let remain = speed * dt;
  while (remain > 0 && e.path.length) {
    const n = e.path[0];
    const d = dist(e, n);
    if (d <= remain) { e.x = n.x; e.y = n.y; e.path.shift(); remain -= d; }
    else {
      e.x += ((n.x - e.x) / d) * remain; e.y += ((n.y - e.y) / d) * remain;
      e.heading = Math.atan2(n.y - e.y, n.x - e.x);
      remain = 0;
    }
  }
  return !e.path.length && dist(e, target) < 20;
}

function pickWander(e, map, rng) {
  for (let i = 0; i < 20; i++) {
    const c = 1 + Math.floor(rng() * (map.w - 2));
    const r = 1 + Math.floor(rng() * (map.h - 2));
    if (map.solid[r][c] === false) return { x: cellToWorld(c), y: cellToWorld(r) };
    rng = ((o) => () => (o() + 0.37) % 1)(rng);
  }
  return { x: e.x, y: e.y };
}

export function stepEnemy(e, map, player, noise, dt, rng) {
  const d = dist(e, player);
  const sees = !player.hiding && d < SIGHT && lineOfSight(map, e, player);
  if (sees && e.state !== 'chase') { e.state = 'chase'; e.path = []; }
  if (e.state === 'chase' && !sees) {
    e.state = 'search'; e.timer = SEARCH_TIME; e.target = { x: player.x, y: player.y }; e.path = [];
  }
  if (!sees && noise > 0 && d < noise && e.state !== 'check_hide') {
    e.state = 'search'; e.timer = SEARCH_TIME; e.target = { x: player.x, y: player.y }; e.path = [];
  }
  e.cooldown = Math.max(0, e.cooldown - dt);
  if (player.hiding && d < 24 && e.state !== 'check_hide' && e.cooldown <= 0) {
    e.state = 'check_hide'; e.timer = CHECK_TIME;
  }

  switch (e.state) {
    case 'chase':
      goTo(e, map, player, CHASE_SPEED * e.speedScale, dt);
      break;
    case 'search': {
      const arrived = goTo(e, map, e.target, WANDER_SPEED, dt);
      if (arrived) e.timer -= dt;
      if (e.timer <= 0) { e.state = 'wander'; e.target = null; }
      break;
    }
    case 'check_hide':
      e.timer -= dt;
      if (e.timer <= 0) { e.state = 'wander'; e.target = pickWander(e, map, rng); e.cooldown = 6; }
      break;
    default:
      if (!e.target || goTo(e, map, e.target, WANDER_SPEED, dt)) {
        e.target = pickWander(e, map, rng); e.path = [];
      }
  }
  const caught = !player.hiding && d < CATCH;
  return { caught, sawPlayer: sees };
}
