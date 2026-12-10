// three.js 장면 구성 (렌더링 계층)
import * as THREE from '../vendor/three.module.min.js';
import { CELL, WALL_H, cellToWorld, charAt } from './map.js';

function canvasTex(draw, size = 256, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);

function wallTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#6f7a70'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#4f5a52'; g.fillRect(0, s * 0.62, s, s * 0.38);          // 하단 타일 벽
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2;
    for (let x = 0; x < s; x += s / 4) for (let y = s * 0.62; y < s; y += s / 6) g.strokeRect(x, y, s / 4, s / 6);
    for (let i = 0; i < 26; i++) {                                           // 얼룩
      const x = rnd(0, s), y = rnd(0, s), r = rnd(10, 46);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(25,20,10,.35)'); gr.addColorStop(1, 'rgba(25,20,10,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = 'rgba(70,10,10,.5)';                                       // 바래 흘러내린 자국
    for (let i = 0; i < 4; i++) { const x = rnd(10, s - 10); g.fillRect(x, rnd(0, 60), rnd(2, 5), rnd(50, 150)); }
  }, 256, 1, 1);
}
function floorTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#58554c'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#4a473f' : '#615d52'; g.fillRect(x * s / 4, y * s / 4, s / 4, s / 4);
    }
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
    for (let i = 0; i < 30; i++) {
      const x = rnd(0, s), y = rnd(0, s), r = rnd(8, 40);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(10,8,4,.4)'); gr.addColorStop(1, 'rgba(10,8,4,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, 256, 1, 1);
}
function ceilTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#3d3d3a'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
    g.strokeRect(0, 0, s, s); g.beginPath(); g.moveTo(s / 2, 0); g.lineTo(s / 2, s); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke();
  }, 128, 1, 1);
}
function paperTex(text) {
  return canvasTex((g, s) => {
    g.fillStyle = '#d8cfae'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(60,40,20,.7)';
    for (let i = 0; i < 9; i++) g.fillRect(14, 20 + i * 12, rnd(50, s - 28), 3);
  }, 128);
}

export function buildEntityModel({ eyes = true, color = 0xcfc7b8 } = {}) {
  const grp = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color });
  const dark = new THREE.MeshLambertMaterial({ color: 0x15110f });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.0, 0.26), skin); torso.position.y = 1.05; grp.add(torso);
  const head = new THREE.Group(); head.position.set(0, 1.78, 0); grp.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin); skull.scale.set(0.9, 1.25, 0.95); head.add(skull);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.02), dark); mouth.position.set(0, -0.1, 0.16); head.add(mouth);
  if (eyes) {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    for (const sx of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat); e.position.set(sx, 0.04, 0.155); head.add(e); }
  }
  const arms = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sx * 0.3, 1.5, 0);
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.08), skin); up.position.y = -0.4; a.add(up);
    const lo = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.7, 0.07), skin); lo.position.y = -1.1; a.add(lo);
    grp.add(a); arms.push(a);
  }
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.95, 0.13), skin); l.position.set(sx * 0.12, 0.48, 0); grp.add(l); }
  grp.userData = { head, arms };
  return grp;
}

// 볼 때마다 다른 자세 (빛이 닿는 순간 바뀐다)
export function randomPose(model) {
  const { head, arms } = model.userData;
  head.rotation.set(rnd(-0.35, 0.5), rnd(-0.5, 0.5), rnd(-0.7, 0.7));
  arms[0].rotation.set(rnd(-0.3, 0.9), 0, rnd(0.05, 0.8));
  arms[1].rotation.set(rnd(-0.3, 0.9), 0, -rnd(0.05, 0.8));
  model.rotation.z = rnd(-0.08, 0.08);
}

export function buildWorld(map, renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x010102, 0.075);
  const ambient = new THREE.AmbientLight(0x45506a, 0.85); scene.add(ambient);

  const camera = new THREE.PerspectiveCamera(74, 1, 0.05, 70);
  scene.add(camera);
  const flash = new THREE.SpotLight(0xfff0cc, 40, 28, 0.55, 0.8, 1.5);
  camera.add(flash); camera.add(flash.target); flash.target.position.set(0, 0, -1);
  const glow = new THREE.PointLight(0xffe3b0, 0.8, 5, 2); camera.add(glow);

  const W = map.w * CELL, D = map.h * CELL;
  // 바닥/천장
  const ft = floorTex(); ft.repeat.set(map.w, map.h);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: ft }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, D / 2); scene.add(floor);
  const ct = ceilTex(); ct.repeat.set(map.w, map.h);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: ct }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(W / 2, WALL_H, D / 2); scene.add(ceil);

  // 벽 (인스턴스)
  const wallCells = [];
  for (let cy = 0; cy < map.h; cy++) for (let cx = 0; cx < map.w; cx++) if (charAt(map, cx, cy) === '#' || charAt(map, cx, cy) === 'X') wallCells.push({ cx, cy });
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL), new THREE.MeshLambertMaterial({ map: wallTex() }), wallCells.length);
  const mtx = new THREE.Matrix4();
  wallCells.forEach((c, i) => { const p = cellToWorld(c.cx, c.cy); mtx.makeTranslation(p.x, WALL_H / 2, p.z); wallMesh.setMatrixAt(i, mtx); });
  scene.add(wallMesh);

  // 문
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x6b5a46 });
  const doors = map.doors.map((d) => {
    const p = cellToWorld(d.cx, d.cy);
    const alongX = charAt(map, d.cx - 1, d.cy) === '#';  // 좌우가 벽이면 문은 X축 방향
    const pivot = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(CELL * 0.96, WALL_H * 0.92, 0.12), doorMat);
    leaf.position.set(CELL * 0.48, WALL_H * 0.46, 0); pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshLambertMaterial({ color: 0xa08a50 }));
    knob.position.set(CELL * 0.85, 1.1, 0.09); pivot.add(knob);
    if (alongX) { pivot.position.set(p.x - CELL / 2, 0, p.z); } else { pivot.position.set(p.x, 0, p.z - CELL / 2); pivot.rotation.y = -Math.PI / 2; }
    pivot.userData.base = pivot.rotation.y; pivot.userData.open = pivot.rotation.y + (alongX ? -Math.PI / 2 : Math.PI / 2);
    scene.add(pivot);
    return { d, pivot, p };
  });

  // 가구(침대/수납장 느낌의 낮은 상자)
  const propMat = new THREE.MeshLambertMaterial({ color: 0x4d4a43 });
  const sheetMat = new THREE.MeshLambertMaterial({ color: 0x8a8576 });
  map.props.forEach((c, i) => {
    const p = cellToWorld(c.cx, c.cy);
    const bed = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.2), propMat); frame.position.y = 0.25; bed.add(frame);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.1), sheetMat); mat.position.y = 0.57; bed.add(mat);
    bed.position.set(p.x, 0, p.z); bed.rotation.y = (i % 2) * Math.PI / 2 + (Math.random() - 0.5) * 0.15; scene.add(bed);
  });

  // 아이템
  const mk = (geo, color, emissive) => new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: 0.9 }));
  const fuses = map.fuses.map((f) => {
    const p = cellToWorld(f.cx, f.cy); const m = mk(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), 0xe6c23a, 0x6b5410);
    m.position.set(p.x, 1.0, p.z); m.rotation.z = Math.PI / 2; scene.add(m); return { data: f, mesh: m, p };
  });
  const batteries = map.batteries.map((b) => {
    const p = cellToWorld(b.cx, b.cy); const m = mk(new THREE.BoxGeometry(0.16, 0.28, 0.16), 0x4ac06a, 0x145a28);
    m.position.set(p.x, 0.9, p.z); scene.add(m); return { data: b, mesh: m, p };
  });
  const notes = map.notes.map((n) => {
    const p = cellToWorld(n.cx, n.cy); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshLambertMaterial({ map: paperTex(), emissive: 0x2a2618 }));
    m.position.set(p.x, 0.95, p.z); m.rotation.x = -Math.PI / 2 + 0.3; scene.add(m); return { data: n, mesh: m, p };
  });

  // 배전반 / 출구 표시등
  const bp = cellToWorld(map.breaker.cx, map.breaker.cy);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.4), new THREE.MeshLambertMaterial({ color: 0x3d4a52 }));
  box.position.set(bp.x, 1.3, bp.z + 0.78); scene.add(box);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
  lamp.position.set(bp.x, 1.9, bp.z + 0.56); scene.add(lamp);
  const xp = cellToWorld(map.exit.cx, map.exit.cy);
  const exitLamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
  exitLamp.position.set(xp.x - 1.05, 2.3, xp.z); scene.add(exitLamp);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ color: 0x2a1010 }));
  exitSign.position.set(xp.x - 1.02, 1.2, xp.z); exitSign.rotation.y = Math.PI / 2; scene.add(exitSign);

  // 그것 / 복도의 허상
  const entityModel = buildEntityModel(); entityModel.visible = false; scene.add(entityModel); randomPose(entityModel);
  const phantom = buildEntityModel({ eyes: false, color: 0x6e6a62 }); phantom.visible = false; scene.add(phantom);
  const redface = buildEntityModel({ eyes: true, color: 0x8c1a12 }); redface.visible = false; scene.add(redface);
  const shade = buildEntityModel({ eyes: false, color: 0x2a2826 }); shade.visible = false; scene.add(shade);

  return { scene, camera, flash, glow, ambient, doors, fuses, batteries, notes, lamp, exitLamp, exitSign, entityModel, phantom, redface, shade };
}
