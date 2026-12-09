export const CELL = 32;

// # 벽, . 바닥, B 가구, K 열쇠, H 숨는 곳, S 시작, E 추적자 시작, X 현관, C 깜짝 지점
export const MAP_ROWS = [
  '##############################',
  '#.............##.............#',
  '#..K..........##...........H.#',
  '#.............##....B........#',
  '#....BB...C...##..C.B........#',
  '#.............##.............#',
  '#.H...........##...........K.#',
  '#.............##.............#',
  '######..#############..#######',
  '#.............H..............#',
  'X...........C................#',
  '#...S....................C...#',
  '#............................#',
  '######..#############..#######',
  '#.............##.............#',
  '#.............##.H...........#',
  '#.......C.....##.........B...#',
  '#.....BB......##......C..B...#',
  '#...E.........##.............#',
  '#.H...........##...........K.#',
  '#.............##.............#',
  '##############################',
];

export const worldToCell = (v) => Math.floor(v / CELL);
export const cellToWorld = (c) => c * CELL + CELL / 2;

export function parseMap(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const solid = [];
  const furn = [];
  const out = { w, h, solid, furn, keys: [], hides: [], scares: [], start: null, enemyStart: null, exit: null };
  for (let r = 0; r < h; r++) {
    solid.push([]);
    furn.push([]);
    for (let c = 0; c < w; c++) {
      const ch = rows[r][c];
      solid[r].push(ch === '#' || ch === 'B');
      furn[r].push(ch === 'B');
      const p = { x: cellToWorld(c), y: cellToWorld(r) };
      if (ch === 'K') out.keys.push(p);
      else if (ch === 'H') out.hides.push(p);
      else if (ch === 'C') out.scares.push(p);
      else if (ch === 'S') out.start = p;
      else if (ch === 'E') out.enemyStart = p;
      else if (ch === 'X') out.exit = p;
    }
  }
  return out;
}

export function isSolidAt(map, x, y) {
  const c = worldToCell(x);
  const r = worldToCell(y);
  if (r < 0 || c < 0 || r >= map.h || c >= map.w) return true;
  return map.solid[r][c];
}

export function lineOfSight(map, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const steps = Math.ceil(Math.hypot(dx, dy) / 8) || 1;
  for (let i = 1; i < steps; i++) {
    if (isSolidAt(map, a.x + (dx * i) / steps, a.y + (dy * i) / steps)) return false;
  }
  return true;
}

// 셀 단위 BFS(4방향). 월드 좌표 경로를 돌려준다. 없으면 [].
export function findPath(map, from, to) {
  const sc = worldToCell(from.x), sr = worldToCell(from.y);
  const tc = worldToCell(to.x), tr = worldToCell(to.y);
  if (map.solid[tr]?.[tc] !== false || map.solid[sr]?.[sc] !== false) return [];
  const prev = new Map();
  const key = (c, r) => r * map.w + c;
  const q = [[sc, sr]];
  prev.set(key(sc, sr), -1);
  while (q.length) {
    const [c, r] = q.shift();
    if (c === tc && r === tr) break;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (map.solid[nr]?.[nc] !== false || prev.has(key(nc, nr))) continue;
      prev.set(key(nc, nr), key(c, r));
      q.push([nc, nr]);
    }
  }
  if (!prev.has(key(tc, tr))) return [];
  const path = [];
  for (let k = key(tc, tr); k !== -1; k = prev.get(k)) {
    path.push({ x: cellToWorld(k % map.w), y: cellToWorld(Math.floor(k / map.w)) });
  }
  return path.reverse().slice(1);
}
