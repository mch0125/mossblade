// 순수 로직: 그리드 맵, 충돌, 시야선, 길찾기 (three.js 의존 없음)
export const CELL = 2;
export const WALL_H = 3.0;

// # 벽 | . 바닥 | D 문 | F 퓨즈 | B 배터리 | N 기록 | P 배전반 | T 가구 | S 시작 | E 그것의 시작 | X 출구
const W = 33, H = 15;

function build() {
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  const carve = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = '.'; };
  for (const [x0, x1] of [[1, 7], [9, 15], [17, 23], [25, 31]]) { carve(x0, 1, x1, 5); carve(x0, 9, x1, 13); }
  carve(1, 7, 31, 7);
  for (const x of [4, 12, 20, 28]) { g[6][x] = 'D'; g[8][x] = 'D'; }
  for (const [x, y] of [[8, 3], [24, 3], [16, 11]]) g[y][x] = 'D';
  const put = (ch, list) => list.forEach(([x, y]) => { g[y][x] = ch; });
  put('T', [[1, 1], [2, 1], [6, 5], [7, 5], [10, 1], [11, 1], [14, 5], [18, 5], [19, 5], [22, 1],
    [26, 1], [27, 1], [30, 5], [31, 5], [1, 9], [2, 9], [6, 13], [7, 13], [10, 13], [11, 13],
    [14, 9], [18, 13], [19, 13], [22, 9], [26, 9], [27, 9], [30, 13], [31, 13]]);
  put('F', [[14, 2], [22, 12], [30, 2]]);
  put('B', [[6, 2], [10, 12], [26, 12]]);
  put('N', [[2, 2], [10, 10], [18, 2], [30, 12]]);
  put('P', [[2, 13]]);
  put('S', [[1, 7]]);
  put('E', [[28, 11]]);
  put('X', [[32, 7]]);
  return g.map((r) => r.join(''));
}
export const MAP_ROWS = build();

export function worldToCell(x, z) {
  return { cx: Math.floor(x / CELL), cy: Math.floor(z / CELL) };
}
export function cellToWorld(cx, cy) {
  return { x: (cx + 0.5) * CELL, z: (cy + 0.5) * CELL };
}

export function parseMap(rows = MAP_ROWS) {
  const m = { rows, w: rows[0].length, h: rows.length, doors: [], fuses: [], batteries: [], notes: [], props: [], start: null, entityStart: null, exit: null, breaker: null, doorAt: new Map() };
  rows.forEach((row, cy) => {
    [...row].forEach((ch, cx) => {
      const c = { cx, cy };
      if (ch === 'D') { const d = { cx, cy, open: false }; m.doors.push(d); m.doorAt.set(cy * m.w + cx, d); }
      else if (ch === 'F') m.fuses.push({ ...c, taken: false });
      else if (ch === 'B') m.batteries.push({ ...c, taken: false });
      else if (ch === 'N') m.notes.push({ ...c, id: m.notes.length });
      else if (ch === 'T') m.props.push(c);
      else if (ch === 'P') m.breaker = c;
      else if (ch === 'S') m.start = c;
      else if (ch === 'E') m.entityStart = c;
      else if (ch === 'X') m.exit = c;
    });
  });
  return m;
}

export function charAt(m, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h) return '#';
  return m.rows[cy][cx];
}

function cellSolid(m, cx, cy, ignoreDoors) {
  const ch = charAt(m, cx, cy);
  if (ch === '#' || ch === 'T' || ch === 'P' || ch === 'X') return true;
  if (ch === 'D' && !ignoreDoors) return !m.doorAt.get(cy * m.w + cx).open;
  return false;
}

export function isSolidAt(m, x, z) {
  const { cx, cy } = worldToCell(x, z);
  return cellSolid(m, cx, cy, false);
}

// 원형(반지름 r) 충돌 해결: 새 위치 반환
export function moveCircle(m, pos, dx, dz, r) {
  let x = pos.x, z = pos.z;
  const blocked = (px, pz) =>
    isSolidAt(m, px - r, pz - r) || isSolidAt(m, px + r, pz - r) || isSolidAt(m, px - r, pz + r) || isSolidAt(m, px + r, pz + r);
  if (!blocked(x + dx, z)) x += dx;
  if (!blocked(x, z + dz)) z += dz;
  return { x, z };
}

// 두 지점 사이 시야 (벽/닫힌 문이 가리면 false. 가구는 낮아서 가리지 않음)
export function lineOfSight(m, a, b) {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(dist / 0.4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const { cx, cy } = worldToCell(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    const ch = charAt(m, cx, cy);
    if (ch === '#' || ch === 'X') return false;
    if (ch === 'D' && !m.doorAt.get(cy * m.w + cx).open) return false;
  }
  return true;
}

// BFS 4방향. 그것은 문을 열 수 있으므로 ignoreDoors 기본 true.
export function findPath(m, from, to, { ignoreDoors = true } = {}) {
  const key = (c) => c.cy * m.w + c.cx;
  const goal = key(to);
  if (key(from) === goal) return [];
  const prev = new Map([[key(from), null]]);
  const q = [from];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    for (const [dx, dy] of dirs) {
      const n = { cx: cur.cx + dx, cy: cur.cy + dy };
      const k = key(n);
      if (prev.has(k)) continue;
      if (k !== goal && cellSolid(m, n.cx, n.cy, ignoreDoors)) continue;
      if (k === goal && charAt(m, n.cx, n.cy) === '#') continue;
      prev.set(k, key(cur));
      if (k === goal) {
        const path = [];
        let c = k;
        while (c !== null && c !== key(from)) { path.push({ cx: c % m.w, cy: Math.floor(c / m.w) }); c = prev.get(c); }
        return path.reverse();
      }
      q.push(n);
    }
  }
  return null;
}
