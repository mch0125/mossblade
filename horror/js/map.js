// 순수 로직: 그리드 맵, 충돌, 시야선, 길찾기 (three.js 의존 없음)
export const CELL = 2;
export const WALL_H = 2.8;

// # 벽 | . 바닥 | D 문 | K 열쇠 | H 숨는 장 | S 시작 | E 추격자 시작 | X 출구
export const MAP_ROWS = [
  '#########################',
  '#S...H#...K.#.....#H...K#',
  '#.....D.....D.....D.....#',
  '#.....#.....#..K..#.....#',
  '###D#####D#####D#####D###',
  '#.......................#',
  '#.H.........#...........#',
  '#...........#......H....#',
  '#.....E.................X',
  '#########################',
];

export function worldToCell(x, z) {
  return { cx: Math.floor(x / CELL), cy: Math.floor(z / CELL) };
}
export function cellToWorld(cx, cy) {
  return { x: (cx + 0.5) * CELL, z: (cy + 0.5) * CELL };
}

export function parseMap(rows = MAP_ROWS) {
  const m = { rows, w: rows[0].length, h: rows.length, doors: [], keys: [], hides: [], start: null, enemyStart: null, exit: null, doorAt: new Map() };
  rows.forEach((row, cy) => {
    [...row].forEach((ch, cx) => {
      const c = { cx, cy };
      if (ch === 'D') { const d = { cx, cy, open: false }; m.doors.push(d); m.doorAt.set(cy * m.w + cx, d); }
      else if (ch === 'K') m.keys.push({ ...c, taken: false });
      else if (ch === 'H') m.hides.push(c);
      else if (ch === 'S') m.start = c;
      else if (ch === 'E') m.enemyStart = c;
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
  if (ch === '#' || ch === 'H' || ch === 'X') return true;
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

// 두 지점 사이 시야 (벽/닫힌 문/장이 가리면 false)
export function lineOfSight(m, a, b) {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(1, Math.ceil(dist / 0.4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const { cx, cy } = worldToCell(x, z);
    const ch = charAt(m, cx, cy);
    if (ch === '#' || ch === 'X') return false;
    if (ch === 'H') return false;
    if (ch === 'D' && !m.doorAt.get(cy * m.w + cx).open) return false;
  }
  return true;
}

// BFS 4방향. 추격자는 문을 열 수 있으므로 ignoreDoors 기본 true.
export function findPath(m, from, to, { ignoreDoors = true } = {}) {
  const key = (c) => c.cy * m.w + c.cx;
  const goal = key(to);
  if (key(from) === goal) return [];
  const prev = new Map([[key(from), null]]);
  const q = [from];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (q.length) {
    const cur = q.shift();
    for (const [dx, dy] of dirs) {
      const n = { cx: cur.cx + dx, cy: cur.cy + dy };
      const k = key(n);
      if (prev.has(k)) continue;
      const goalCell = k === goal;
      if (!goalCell && cellSolid(m, n.cx, n.cy, ignoreDoors)) continue;
      if (goalCell && charAt(m, n.cx, n.cy) === '#') continue;
      prev.set(k, key(cur));
      if (goalCell) {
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
