// 추격자 AI (순수 로직). 상태: 배회 → 조사 → 수색 → 추격
import { worldToCell, cellToWorld, lineOfSight, findPath, charAt } from './map.js';

export const STATE = { PATROL: 'patrol', INVESTIGATE: 'investigate', SEARCH: 'search', CHASE: 'chase' };
export const SPEED = { patrol: 1.7, investigate: 2.7, search: 1.9, chase: 4.0 };
const SIGHT = 7;          // 시야 거리(m)
const CATCH = 1.15;       // 잡는 거리
const SEARCH_TIME = 11;   // 수색 지속(s)
const FIND_HIDDEN = 5;    // 숨은 곳 근처 머문 누적 시간(s)
const FIND_HIDDEN_SUSPECT = 2.2; // 숨는 걸 봤을 때

export class Enemy {
  constructor(map, startCell, rng = Math.random) {
    this.m = map; this.rng = rng;
    this.pos = cellToWorld(startCell.cx, startCell.cy);
    this.state = STATE.PATROL;
    this.path = []; this.target = null;
    this.wait = 1; this.searchTime = 0; this.searchCenter = null;
    this.nearHide = 0; this.suspectHide = false;
    this.lastSeen = null; this.lostTimer = 0; this.repath = 0;
    this.caught = false; this.moving = false; this.facing = 0;
    this.onDoor = null;
    this.floor = [];
    for (let cy = 0; cy < map.h; cy++) for (let cx = 0; cx < map.w; cx++) if (charAt(map, cx, cy) === '.') this.floor.push({ cx, cy });
  }

  cell() { return worldToCell(this.pos.x, this.pos.z); }

  goTo(world) {
    const p = findPath(this.m, this.cell(), worldToCell(world.x, world.z));
    this.path = p || [];
    this.target = world;
    return !!p;
  }

  randomFloor() { return this.floor[Math.floor(this.rng() * this.floor.length) % this.floor.length]; }

  hear(pos, radius) {
    if (this.state === STATE.CHASE) return;
    const d = Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z);
    if (d > radius) return;
    this.state = STATE.INVESTIGATE;
    this.suspectHide = false;
    this.goTo(pos);
  }

  reset(startCell) {
    this.pos = cellToWorld(startCell.cx, startCell.cy);
    this.state = STATE.PATROL; this.path = []; this.target = null; this.wait = 2;
    this.caught = false; this.nearHide = 0; this.lastSeen = null; this.suspectHide = false;
  }

  startSearch(center, suspect = false) {
    this.state = STATE.SEARCH; this.searchCenter = { ...center };
    this.searchTime = SEARCH_TIME; this.suspectHide = suspect; this.nearHide = 0;
    this.goTo(center);
  }

  update(dt, player) {
    if (this.caught) return;
    const px = player.pos.x - this.pos.x, pz = player.pos.z - this.pos.z;
    const dist = Math.hypot(px, pz);
    const sees = !player.hidden && dist <= SIGHT && lineOfSight(this.m, this.pos, player.pos);

    // 상태 전이
    if (sees) {
      if (this.state !== STATE.CHASE) { this.state = STATE.CHASE; this.repath = 0; }
      this.lastSeen = { ...player.pos }; this.lostTimer = 0;
    } else if (this.state === STATE.CHASE) {
      if (player.hidden && dist < 10) { this.startSearch(this.lastSeen || player.pos, true); }
      else {
        this.lostTimer += dt;
        if (this.lostTimer > 3.5) this.startSearch(this.lastSeen || this.pos);
      }
    }

    if (!player.hidden && dist < CATCH && (this.state === STATE.CHASE || sees)) { this.caught = true; this.moving = false; return; }

    // 숨은 플레이어 발각 판정: 수색 중 가까이 오래 머물면 발각
    if (player.hidden && (this.state === STATE.SEARCH || this.state === STATE.INVESTIGATE)) {
      if (dist < 2.6) {
        this.nearHide += dt;
        if (this.nearHide >= (this.suspectHide ? FIND_HIDDEN_SUSPECT : FIND_HIDDEN)) { this.caught = true; this.moving = false; return; }
      } else this.nearHide = Math.max(0, this.nearHide - dt * 0.5);
    } else if (!player.hidden) this.nearHide = 0;

    // 행동
    let speed = 0;
    switch (this.state) {
      case STATE.CHASE: {
        this.repath -= dt;
        if (this.repath <= 0) { this.repath = 0.3; const t = sees ? player.pos : (this.lastSeen || player.pos); this.goTo(t); }
        speed = SPEED.chase; break;
      }
      case STATE.INVESTIGATE: {
        speed = SPEED.investigate;
        if (this.path.length === 0) this.startSearch(this.target || this.pos);
        break;
      }
      case STATE.SEARCH: {
        speed = SPEED.search;
        this.searchTime -= dt;
        if (this.searchTime <= 0) { this.state = STATE.PATROL; this.path = []; this.wait = 1; break; }
        if (this.path.length === 0) {
          this.wait -= dt;
          if (this.wait <= 0) {
            const c = worldToCell(this.searchCenter.x, this.searchCenter.z);
            const cands = this.floor.filter((f) => Math.abs(f.cx - c.cx) + Math.abs(f.cy - c.cy) <= 4);
            const pick = cands.length ? cands[Math.floor(this.rng() * cands.length) % cands.length] : this.randomFloor();
            this.goTo(cellToWorld(pick.cx, pick.cy)); this.wait = 0.8 + this.rng();
          }
        }
        break;
      }
      default: { // PATROL
        speed = SPEED.patrol;
        if (this.path.length === 0) {
          this.wait -= dt;
          if (this.wait <= 0) { const f = this.randomFloor(); this.goTo(cellToWorld(f.cx, f.cy)); this.wait = 1 + this.rng() * 2; }
        }
      }
    }
    this.follow(dt, speed);
  }

  follow(dt, speed) {
    this.moving = false;
    let budget = speed * dt;
    while (budget > 1e-6 && this.path.length) {
      const next = this.path[0];
      const door = this.m.doorAt.get(next.cy * this.m.w + next.cx);
      if (door && !door.open) { door.open = true; if (this.onDoor) this.onDoor(door); }
      const t = cellToWorld(next.cx, next.cy);
      const dx = t.x - this.pos.x, dz = t.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d <= budget) { this.pos.x = t.x; this.pos.z = t.z; budget -= d; this.path.shift(); this.moving = true; }
      else { this.pos.x += (dx / d) * budget; this.pos.z += (dz / d) * budget; this.facing = Math.atan2(dx, dz); budget = 0; this.moving = true; }
    }
  }
}
