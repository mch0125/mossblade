import { isSolidAt } from './map.js';

export const PLAYER_SPEED = 110;
export const PLAYER_NOISE = 90; // 걸을 때 소리 반경(px)

export function createPlayer(start) {
  return { x: start.x, y: start.y, r: 9, hiding: false, facing: 0 };
}

function blocked(map, x, y, r) {
  return isSolidAt(map, x - r, y - r) || isSolidAt(map, x + r, y - r) ||
    isSolidAt(map, x - r, y + r) || isSolidAt(map, x + r, y + r);
}

export function stepPlayer(player, map, input, dt) {
  const len = Math.hypot(input.dx, input.dy);
  if (player.hiding || len === 0) return { moved: false, noise: 0 };
  const vx = (input.dx / len) * PLAYER_SPEED * dt;
  const vy = (input.dy / len) * PLAYER_SPEED * dt;
  const ox = player.x, oy = player.y;
  if (!blocked(map, player.x + vx, player.y, player.r)) player.x += vx;
  if (!blocked(map, player.x, player.y + vy, player.r)) player.y += vy;
  player.facing = Math.atan2(input.dy, input.dx);
  const moved = player.x !== ox || player.y !== oy;
  return { moved, noise: moved ? PLAYER_NOISE : 0 };
}
