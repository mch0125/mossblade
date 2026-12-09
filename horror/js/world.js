// three.js 장면 구성 (렌더링 계층)
import * as THREE from '../vendor/three.module.min.js';
import { CELL, WALL_H, cellToWorld, charAt } from './map.js';

function canvasTex(draw, size = 256, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function speckle(g, s, n, alpha, lo = 0, hi = 255) {
  for (let i = 0; i < n; i++) {
    const v = lo + Math.random() * (hi - lo) | 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

export function buildWorld(map) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020203);
  scene.fog = new THREE.FogExp2(0x020203, 0.085);

  const camera = new THREE.PerspectiveCamera(72, 1, 0.08, 60);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  scene.add(new THREE.AmbientLight(0x4a4a66, 0.9));
  const flash = new THREE.SpotLight(0xfff2cf, 38, 26, 0.62, 0.85, 1.6);
  flash.position.set(0.15, -0.1, 0); flash.target.position.set(0, 0, -5);
  camera.add(flash); camera.add(flash.target);

  const W = map.w * CELL, H = map.h * CELL;

  // 재질
  const wallTex = canvasTex((g, s) => {
    g.fillStyle = '#6d7068'; g.fillRect(0, 0, s, s); speckle(g, s, 3500, 0.12);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(30,25,15,${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * s, 0, 6 + Math.random() * 24, s); }
    g.fillStyle = 'rgba(40,20,15,0.25)'; g.fillRect(0, s * 0.82, s, s * 0.18);
  });
  const floorTex = canvasTex((g, s) => {
    g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.1})`; g.fillRect(0, i * s / 8, s, 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(Math.random() * s, Math.floor(Math.random() * 8) * s / 8, 2, s / 8); }
    speckle(g, s, 3000, 0.1);
  }, 256, W / 4, H / 4);
  const ceilTex = canvasTex((g, s) => { g.fillStyle = '#2b2b2c'; g.fillRect(0, 0, s, s); speckle(g, s, 2000, 0.08); }, 256, W / 4, H / 4);
  const woodTex = canvasTex((g, s) => {
    g.fillStyle = '#4b3220'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; g.fillRect(0, Math.random() * s, s, 1 + Math.random() * 2); }
  });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });

  // 바닥/천장
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, H / 2); scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(W / 2, WALL_H, H / 2); scene.add(ceil);

  // 벽 (Instanced)
  const walls = [];
  for (let cy = 0; cy < map.h; cy++) for (let cx = 0; cx < map.w; cx++) if (charAt(map, cx, cy) === '#') walls.push({ cx, cy });
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL), wallMat, walls.length);
  const mtx = new THREE.Matrix4();
  walls.forEach((w, i) => { const p = cellToWorld(w.cx, w.cy); mtx.makeTranslation(p.x, WALL_H / 2, p.z); wallMesh.setMatrixAt(i, mtx); });
  scene.add(wallMesh);

  // 문 (경첩 피벗)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a3b22, map: woodTex, roughness: 0.8 });
  const doors = map.doors.map((d) => {
    const p = cellToWorld(d.cx, d.cy);
    const alongX = charAt(map, d.cx - 1, d.cy) === '#' && charAt(map, d.cx + 1, d.cy) === '#';
    const pivot = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.BoxGeometry(alongX ? CELL : 0.2, WALL_H - 0.05, alongX ? 0.2 : CELL), doorMat);
    panel.position.set(alongX ? CELL / 2 : 0, WALL_H / 2, alongX ? 0 : CELL / 2);
    pivot.add(panel);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0x9a8a50, metalness: 0.8, roughness: 0.4 }));
    knob.position.set(alongX ? CELL * 0.86 : 0.14, 1.1, alongX ? 0.14 : CELL * 0.86); pivot.add(knob);
    pivot.position.set(alongX ? p.x - CELL / 2 : p.x, 0, alongX ? p.z : p.z - CELL / 2);
    scene.add(pivot);
    return { def: d, pivot, alongX, amt: 0, pos: p };
  });

  // 숨는 장
  const hides = map.hides.map((h) => {
    const p = cellToWorld(h.cx, h.cy);
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const open = dirs.find(([dx, dy]) => charAt(map, h.cx + dx, h.cy + dy) === '.') || [0, 1];
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.92, 2.5, CELL * 0.92), woodMat); body.position.y = 1.25; g.add(body);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(CELL * 0.8, 2.2), new THREE.MeshStandardMaterial({ color: 0x2c1c10, roughness: 0.9 }));
    front.position.set(open[0] * (CELL * 0.46 + 0.01), 1.2, open[1] * (CELL * 0.46 + 0.01));
    front.rotation.y = Math.atan2(open[0], open[1]); g.add(front);
    for (const s of [-1, 1]) {
      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.5), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      slit.position.set(open[0] * (CELL * 0.46 + 0.02) + (open[1] ? s * 0.4 : 0), 1.7, open[1] * (CELL * 0.46 + 0.02) + (open[0] ? s * 0.4 : 0));
      slit.rotation.y = front.rotation.y; g.add(slit);
    }
    g.position.set(p.x, 0, p.z); scene.add(g);
    h.front = { dx: open[0], dy: open[1] }; h.exitPos = cellToWorld(h.cx + open[0], h.cy + open[1]); h.pos = p;
    return h;
  });

  // 열쇠
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xd9b84a, emissive: 0xd9a020, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.3 });
  const keys = map.keys.map((k) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16), keyMat); ring.position.y = 0.2; g.add(ring);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), keyMat); shaft.position.y = -0.05; g.add(shaft);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), keyMat); tooth.position.set(0.06, -0.15, 0); g.add(tooth);
    const p = cellToWorld(k.cx, k.cy); g.position.set(p.x, 1.0, p.z); scene.add(g);
    k.mesh = g; k.pos = p; return k;
  });

  // 출구
  const ep = cellToWorld(map.exit.cx, map.exit.cy);
  const exitMat = new THREE.MeshStandardMaterial({ color: 0x3a1010, emissive: 0x500000, emissiveIntensity: 0.8, roughness: 0.7 });
  const exitMesh = new THREE.Mesh(new THREE.BoxGeometry(CELL, WALL_H - 0.1, CELL), exitMat);
  exitMesh.position.set(ep.x, WALL_H / 2, ep.z); scene.add(exitMesh);
  const exitInfo = { mesh: exitMesh, mat: exitMat, pos: ep };

  // 추격자 (할머니)
  const enemy = new THREE.Group();
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 1.15, 12), new THREE.MeshStandardMaterial({ color: 0x3b2745, roughness: 0.9 }));
  dress.position.y = 0.8; enemy.add(dress);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x4a3a52, roughness: 0.9 }));
  torso.position.y = 1.45; torso.rotation.x = 0.25; enemy.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), new THREE.MeshStandardMaterial({ color: 0xc9b9a6, roughness: 0.8 }));
  head.position.set(0, 1.78, 0.1); head.scale.set(0.9, 1.1, 0.95); enemy.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0xcfcfd6, roughness: 1 }));
  hair.position.set(0, 1.82, 0.06); hair.rotation.x = -0.35; enemy.add(hair);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2010 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeMat); e.position.set(s * 0.075, 1.8, 0.28); enemy.add(e); }
  const armMat = new THREE.MeshStandardMaterial({ color: 0xc9b9a6, roughness: 0.8 });
  const arms = [-1, 1].map((s) => { const a = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.62, 0.07), armMat); a.position.set(s * 0.28, 1.35, 0.22); a.rotation.x = -1.1; enemy.add(a); return a; });
  scene.add(enemy);

  return { scene, camera, flash, doors, hides, keys, exit: exitInfo, enemy, enemyParts: { arms, head }, THREE };
}
