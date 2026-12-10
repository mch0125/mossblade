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

// ───────── 그것: 허리가 굽은 노파 (병원 환자복, 헝클어진 백발)
let _faceTex = null, _gownTex = null;
function faceTex() {
  if (_faceTex) return _faceTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 384;
  const g = c.getContext('2d');
  // 피부
  const sk = g.createRadialGradient(128, 190, 20, 128, 190, 190);
  sk.addColorStop(0, '#c9b8a2'); sk.addColorStop(0.7, '#a89480'); sk.addColorStop(1, '#6f5f50');
  g.fillStyle = sk; g.fillRect(0, 0, 256, 384);
  // 주름 (이마, 눈가, 볼, 팔자)
  g.strokeStyle = 'rgba(40,28,20,.45)'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(54, 62 + i * 13); g.quadraticCurveTo(128, 50 + i * 13 + rnd(-6, 6), 202, 62 + i * 13); g.stroke(); }
  g.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) { const y = 250 + rnd(-10, 50), x = rnd(40, 90); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y + 12, x + rnd(-6, 20), y + 34); g.stroke(); g.beginPath(); g.moveTo(256 - x, y); g.quadraticCurveTo(256 - x - 14, y + 12, 256 - x - rnd(-6, 20), y + 34); g.stroke(); }
  g.lineWidth = 2.5; g.strokeStyle = 'rgba(30,18,12,.6)';
  g.beginPath(); g.moveTo(88, 232); g.quadraticCurveTo(72, 290, 96, 322); g.moveTo(168, 232); g.quadraticCurveTo(184, 290, 160, 322); g.stroke();
  // 움푹 팬 눈구멍
  for (const ex of [92, 164]) {
    const eg = g.createRadialGradient(ex, 150, 4, ex, 150, 44);
    eg.addColorStop(0, 'rgba(15,8,6,.95)'); eg.addColorStop(0.6, 'rgba(30,18,14,.7)'); eg.addColorStop(1, 'rgba(30,18,14,0)');
    g.fillStyle = eg; g.fillRect(ex - 50, 100, 100, 100);
    g.fillStyle = '#d9d4c0'; g.beginPath(); g.ellipse(ex, 150, 19, 14, 0, 0, Math.PI * 2); g.fill();          // 흐린 흰자
    g.strokeStyle = 'rgba(120,20,20,.55)'; g.lineWidth = 1; for (let k = 0; k < 7; k++) { const a = rnd(0, 6.28); g.beginPath(); g.moveTo(ex + Math.cos(a) * 18, 150 + Math.sin(a) * 13); g.lineTo(ex + Math.cos(a) * 8, 150 + Math.sin(a) * 6); g.stroke(); }
    g.fillStyle = '#0a0706'; g.beginPath(); g.arc(ex + 1, 151, 5.5, 0, Math.PI * 2); g.fill();                  // 작은 동공
  }
  // 코 그림자
  g.fillStyle = 'rgba(40,25,18,.35)'; g.beginPath(); g.moveTo(128, 160); g.lineTo(112, 232); g.quadraticCurveTo(128, 244, 144, 232); g.closePath(); g.fill();
  // 입: 아래로 벌어진 검은 입, 누런 이빨 몇 개
  g.fillStyle = '#120706'; g.beginPath(); g.moveTo(92, 292); g.quadraticCurveTo(128, 280, 164, 292); g.quadraticCurveTo(170, 345, 128, 362); g.quadraticCurveTo(86, 345, 92, 292); g.fill();
  g.fillStyle = '#b8a878'; for (const [x, y, w, h] of [[104, 288, 9, 15], [118, 286, 9, 17], [134, 286, 9, 16], [148, 289, 8, 13]]) g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(15,8,6,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(92, 292); g.quadraticCurveTo(128, 280, 164, 292); g.stroke();
  // 둘레는 투명하게 녹여 머리에 붙인다
  const m = g.createRadialGradient(128, 200, 80, 128, 200, 190);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, 256, 384);
  _faceTex = new THREE.CanvasTexture(c); _faceTex.colorSpace = THREE.SRGBColorSpace;
  return _faceTex;
}
function gownTex() {
  if (_gownTex) return _gownTex;
  _gownTex = canvasTex((g, s) => {
    g.fillStyle = '#b9b6a6'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(70,95,110,.25)'; for (let y = 0; y < s; y += 22) for (let x = (y / 22 % 2) * 11; x < s; x += 22) g.fillRect(x, y, 3, 3); // 환자복 잔무늬
    for (let i = 0; i < 22; i++) {
      const x = rnd(0, s), y = rnd(0, s), r = rnd(12, 50);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, i % 4 === 0 ? 'rgba(90,15,12,.55)' : 'rgba(60,45,25,.4)'); gr.addColorStop(1, 'rgba(60,45,25,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = 'rgba(50,10,8,.5)'; for (let i = 0; i < 6; i++) g.fillRect(rnd(0, s), rnd(120, 200), rnd(2, 5), rnd(40, 130));
  }, 256, 2, 1);
  return _gownTex;
}

export function buildEntityModel({ eyes = true, color = 0xffffff } = {}) {
  const grp = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color: new THREE.Color(0xb9a58f).multiply(new THREE.Color(color)) });
  const gown = new THREE.MeshLambertMaterial({ map: gownTex(), color, side: THREE.DoubleSide });
  const hairM = new THREE.MeshLambertMaterial({ color: new THREE.Color(0x9c9a96).multiply(new THREE.Color(color)), side: THREE.DoubleSide });
  const dark = new THREE.MeshLambertMaterial({ color: 0x0b0807 });

  // 하체: 길게 늘어진 환자복 치마, 맨발
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.95, 14, 1, true), gown); skirt.position.y = 0.5; grp.add(skirt);
  for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.2), skin); f.position.set(sx * 0.1, 0.02, 0.08); grp.add(f); }

  // 상체: 앞으로 굽은 등
  const upper = new THREE.Group(); upper.position.y = 0.95; upper.rotation.x = 0.55; grp.add(upper);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.62, 12), gown); torso.position.y = 0.31; upper.add(torso);
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.22), gown); shoulders.position.y = 0.64; upper.add(shoulders);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), gown); hump.position.set(0, 0.62, -0.1); hump.scale.set(1, 0.8, 0.8); upper.add(hump);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.2, 8), skin); neck.position.y = 0.76; upper.add(neck);

  // 머리
  const head = new THREE.Group(); head.position.set(0, 0.93, 0.02); upper.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skin); skull.scale.set(0.88, 1.2, 0.95); head.add(skull);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.405), new THREE.MeshLambertMaterial({ map: faceTex(), color, transparent: true, depthWrite: false }));
  face.position.set(0, -0.01, 0.158); head.add(face);
  const capBack = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10, Math.PI, Math.PI), hairM); capBack.scale.set(0.95, 1.3, 1.05); capBack.position.set(0, 0.0, -0.01); head.add(capBack);
  const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.188, 14, 8, 0, Math.PI * 2, 0, 1.1), hairM); capTop.scale.set(0.95, 1.3, 1.02); capTop.position.set(0, 0.01, 0); head.add(capTop);
  for (let i = 0; i < 12; i++) {            // 얼굴 옆으로 흘러내린 헝클어진 머리카락
    const side = i % 2 ? 1 : -1, len = rnd(0.35, 0.8);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, len, 0.01), hairM);
    st.position.set(side * rnd(0.06, 0.17), 0.12 - len / 2, rnd(0.1, 0.17)); st.rotation.z = side * rnd(0, 0.22); st.rotation.x = rnd(-0.1, 0.15); head.add(st);
  }
  if (eyes) {                                 // 어둠 속에서도 보이는 흐릿한 눈빛
    const em = new THREE.MeshBasicMaterial({ color: 0xb4ae88 });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 6, 6), em); e.position.set(sx * 0.033, 0.047 - 0.01, 0.163); head.add(e); }
  }

  // 마른 팔과 갈고리처럼 굽은 손가락
  const arms = [];
  for (const sx of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(sx * 0.29, 0.62, 0);
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.5, 0.065), skin); up.position.y = -0.25; a.add(up);
    const lo = new THREE.Group(); lo.position.y = -0.5; lo.rotation.x = -0.25; a.add(lo);
    const fa = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.5, 0.055), skin); fa.position.y = -0.25; lo.add(fa);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.03), skin); hand.position.y = -0.55; lo.add(hand);
    for (let k = 0; k < 4; k++) { const fi = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.13, 0.012), skin); fi.position.set((k - 1.5) * 0.02, -0.66, 0.015); fi.rotation.x = -0.45; lo.add(fi); }
    upper.add(a); arms.push(a);
  }
  grp.userData = { head, arms };
  return grp;
}

// 볼 때마다 다른 자세 (빛이 닿는 순간 바뀐다)
export function randomPose(model) {
  const { head, arms } = model.userData;
  head.rotation.set(-0.5 + rnd(-0.25, 0.4), rnd(-0.55, 0.55), rnd(-0.65, 0.65));
  arms[0].rotation.set(-0.55 + rnd(-1.0, 0.25), 0, rnd(0.05, 0.5));
  arms[1].rotation.set(-0.55 + rnd(-1.0, 0.25), 0, -rnd(0.05, 0.5));
  model.rotation.z = rnd(-0.05, 0.05);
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
