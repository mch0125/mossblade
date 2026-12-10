// "그것": 빛이 닿으면 멈추고, 어둠 속에서만 움직인다. (순수 로직)
import { worldToCell, cellToWorld, findPath, charAt } from './map.js';

export const CATCH_DIST = 1.15;

export class Entity {
  constructor(map) {
    this.map = map;
    const s = cellToWorld(map.entityStart.cx, map.entityStart.cy);
    this.pos = { x: s.x, z: s.z };
    this.active = false;
    this.speed = 2.0;
    this.path = [];
    this.repath = 0;
    this.doorWait = 0;
    this.frozen = false;
    this.moving = false;
  }

  // ctx: { player:{x,z}, lit:boolean, blackout:boolean }
  // 반환: { caught, doorOpened, moved }
  update(dt, ctx) {
    const out = { caught: false, doorOpened: null, moved: false };
    if (!this.active) return out;
    const m = this.map;
    const dist = Math.hypot(ctx.player.x - this.pos.x, ctx.player.z - this.pos.z);
    this.frozen = !!ctx.lit;
    this.moving = false;
    if (dist < CATCH_DIST && !(ctx.blackout && dist > 0)) { /* 아래에서 판정 */ }
    if (dist < CATCH_DIST) { out.caught = true; return out; }
    if (ctx.lit) return out;                       // 빛을 받으면 정지
    if (ctx.blackout && dist < 3.2) return out;    // 정전 중에는 코앞까지 오지 않는다
    if (this.doorWait > 0) { this.doorWait -= dt; return out; }

    this.repath -= dt;
    if (this.repath <= 0 || this.path.length === 0) {
      this.repath = 0.4;
      const p = findPath(m, worldToCell(this.pos.x, this.pos.z), worldToCell(ctx.player.x, ctx.player.z), { ignoreDoors: true });
      this.path = p || [];
    }
    let step = this.speed * dt;
    while (step > 0 && this.path.length) {
      const next = this.path[0];
      if (charAt(m, next.cx, next.cy) === 'D') {
        const d = m.doorAt.get(next.cy * m.w + next.cx);
        if (!d.open) { d.open = true; out.doorOpened = d; this.doorWait = 0.8; return out; }
      }
      const t = cellToWorld(next.cx, next.cy);
      const dx = t.x - this.pos.x, dz = t.z - this.pos.z;
      const dd = Math.hypot(dx, dz);
      if (dd <= step) { this.pos.x = t.x; this.pos.z = t.z; step -= dd; this.path.shift(); }
      else { this.pos.x += dx / dd * step; this.pos.z += dz / dd * step; step = 0; }
      out.moved = true; this.moving = true;
    }
    const d2 = Math.hypot(ctx.player.x - this.pos.x, ctx.player.z - this.pos.z);
    if (d2 < CATCH_DIST) out.caught = true;
    return out;
  }
}

// 손전등 빛이 대상에 닿는가 (순수 함수)
export function isLit({ map, from, yaw, pitch = 0, target, lightOn, range = 20, halfAngle = 0.5 }) {
  if (!lightOn) return false;
  const dx = target.x - from.x, dz = target.z - from.z;
  const dist = Math.hypot(dx, dz);
  if (dist > range) return false;
  if (dist < 0.01) return true;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const cos = (dx * fx + dz * fz) / dist;
  if (Math.acos(Math.min(1, Math.max(-1, cos))) > halfAngle) return false;
  return lineOfSightFn(map, from, target);
}
import { lineOfSight as lineOfSightFn } from './map.js';
