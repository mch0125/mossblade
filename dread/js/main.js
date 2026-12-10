import * as THREE from '../vendor/three.module.min.js';
import { parseMap, MAP_ROWS, cellToWorld, worldToCell, moveCircle, isSolidAt, lineOfSight, CELL } from './map.js';
import { Entity, isLit } from './entity.js';
import { buildWorld, randomPose } from './world.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';

const $ = (id) => document.getElementById(id);
const map = parseMap(MAP_ROWS);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const world = buildWorld(map, renderer);
const { scene, camera } = world;
const audio = new GameAudio();
const input = new Input();
const entity = new Entity(map);

const NOTES = [
  '당직 일지 · 2003. 11. 02\n\n3호실 할머니가 매일 밤 같은 말을 한다.\n"복도 끝에 누가 서 있어. 불을 비추면 안 와."\n\n치매 증상이라고 적었다.\n그런데 오늘 새벽, 복도 끝 형광등이 나갔다.\n나는 손전등을 꺼내 비췄다. 아무도 없었다.\n\n손전등을 내리자, 한 걸음 가까워져 있었다.',
  '원장 메모\n\n퓨즈는 내가 뺐다. 전기가 들어오면 그것이 깬다.\n\n밝은 곳에서는 움직이지 못한다.\n보고 있는 동안은 멈춘다.\n눈을 떼면, 그때부터는 걷는다.\n\n세 개를 전부 배전반에 꽂으면 비상문이 열린다.\n그러나 그 전에 반드시 알아 둬라.\n배터리는 그것보다 먼저 죽는다.',
  '간병인 김 씨의 쪽지\n\n뒤에서 숨소리가 들리면 돌아보지 마라.\n…라고 처음엔 생각했다. 틀렸다.\n\n돌아봐야 한다. 빛을 들고, 눈을 마주쳐야 한다.\n등을 보이는 순간 그것은 달려온다.\n\n뛰어서 도망치는 건 소용없다.\n문은 닫아 둬라. 문 여는 데 잠깐 걸린다. 그 잠깐이 전부다.',
  '마지막 기록\n\n나는 지금 복도에 있다.\n손전등이 자꾸 깜빡인다.\n\n뒤에서 누가 내 이름을 부른다.\n아주 낯익은 목소리다.\n\n…내 목소리다.',
];

// ───────── 상태
const S = {};
let mode = 'title'; // title | play | paused | reading | dying | won | dead
function newGame() {
  const start = cellToWorld(map.start.cx, map.start.cy);
  Object.assign(S, {
    x: start.x, z: start.z, yaw: -Math.PI / 2, pitch: 0, bob: 0, stepDist: 0,
    battery: 100, lightOn: true, blackout: 0, flicker: 0, fuses: 0, powered: false,
    entityDelay: -1, entityStepDist: 0, wasLit: false, time: 0,
    ambientT: 22, redFacePending: false, deathT: 0, phantomT: 0, phantomDone: false, trig: {}, toastT: 0,
  });
  map.doors.forEach((d) => { d.open = false; });
  map.fuses.forEach((f) => { f.taken = false; }); map.batteries.forEach((b) => { b.taken = false; });
  world.fuses.forEach((f) => { f.mesh.visible = true; }); world.batteries.forEach((b) => { b.mesh.visible = true; });
  world.doors.forEach((o) => { o.pivot.rotation.y = o.pivot.userData.base; });
  world.lamp.material.color.set(0xff2020); world.exitLamp.material.color.set(0xff2020);
  world.phantom.visible = false;
  const es = cellToWorld(map.entityStart.cx, map.entityStart.cy);
  Object.assign(entity, { pos: { x: es.x, z: es.z }, active: false, speed: 1.9, path: [], repath: 0, doorWait: 0 });
  world.entityModel.visible = false;
  audio.phoneStop(); audio.musicBoxStop(); apparitions.length = 0; world.redface.visible = false; world.shade.visible = false;
  $('fuseTxt').textContent = '퓨즈 0 / 3';
  $('fear').style.opacity = 0; $('flashfx').style.opacity = 0;
  toast('손전등은 F. 배터리는 줄어든다. 가까운 방에 일지가 있다.', 6);
}

// ───────── UI 도우미
let toastTimer = 0;
function toast(msg, sec = 4) {
  const el = $('toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), sec * 1000);
}
function show(id) { $(id).classList.add('on'); }
function hide(id) { $(id).classList.remove('on'); }
function setMode(m) { mode = m; }

// 필름 그레인
(() => {
  const g = $('grain').getContext('2d'); const im = g.createImageData(128, 128);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
})();

if (input.isTouch) document.body.classList.add('touch');
input.attach({
  canvas, joyZone: $('joyZone'), lookZone: $('lookZone'), knob: $('joyKnob'), base: $('joyBase'),
  btnRun: $('btnRun'), btnLight: $('btnLight'), btnAct: $('btnAct'),
  onLockChange: (locked) => { if (!locked && mode === 'play') { setMode('paused'); show('pause'); } },
});

function lock() { if (!input.isTouch && canvas.requestPointerLock) canvas.requestPointerLock(); }
function begin() {
  audio.init(); input.reset(); newGame();
  ['title', 'dead', 'win', 'pause', 'noteScreen'].forEach(hide);
  setMode('play'); lock();
}
$('startBtn').onclick = begin; $('retryBtn').onclick = begin; $('againBtn').onclick = begin;
$('resumeBtn').onclick = () => { hide('pause'); input.reset(); setMode('play'); lock(); };
let lastNote = -1;
function closeNote() { hide('noteScreen'); setMode('play'); lock(); onNoteClosed(lastNote); }
$('noteClose').onclick = closeNote;
addEventListener('keydown', (e) => { if (mode === 'reading' && (e.code === 'KeyE' || e.code === 'Enter')) closeNote(); });

// ───────── 이벤트
const doorAtCell = (cx, cy) => map.doorAt.get(cy * map.w + cx);
const behind = (d) => ({ x: S.x + Math.sin(S.yaw) * d, z: S.z + Math.cos(S.yaw) * d });
function slamDoor(d) {
  if (!d) return; d.open = false; const p = cellToWorld(d.cx, d.cy); audio.slam(p);
}
// ───────── 환영(인시디어스/컨저링식): 시선 밖에 서 있다가, 빛을 받거나 다가가면 사라진다
const apparitions = [];
function spawnApparition(model, dist, life, { front = false, minDist = 3, litVanish = true } = {}) {
  for (let d = dist; d >= 2.4; d -= 1) {
    for (let k = 0; k < 6; k++) {
      const a = S.yaw + (front ? 0 : Math.PI) + (Math.random() - 0.5) * (front ? 0.5 : 1.4);
      const x = S.x - Math.sin(a) * d, z = S.z - Math.cos(a) * d;
      if (isSolidAt(map, x, z) || !lineOfSight(map, { x: S.x, z: S.z }, { x, z })) continue;
      model.position.set(x, 0, z); randomPose(model); model.visible = true;
      apparitions.push({ model, life, litT: 0, minDist, litVanish }); return true;
    }
  }
  return false;
}
function updateApparitions(dt) {
  for (let i = apparitions.length - 1; i >= 0; i--) {
    const a = apparitions[i], m = a.model;
    const dx = S.x - m.position.x, dz = S.z - m.position.z, dist = Math.hypot(dx, dz);
    m.rotation.y = Math.atan2(dx, dz); a.life -= dt;
    const lit = a.litVanish && isLit({ map, from: { x: S.x, z: S.z }, yaw: S.yaw, target: { x: m.position.x, z: m.position.z }, lightOn: S.lightOn && S.blackout <= 0 && S.battery > 0, range: 22, halfAngle: 0.45 });
    if (lit) a.litT += dt;
    if (a.life <= 0 || a.litT > 0.5 || dist < a.minDist) { m.visible = false; apparitions.splice(i, 1); }
  }
}
function redFaceJump() {
  if (spawnApparition(world.redface, 4.2, 0.9, { front: true, minDist: 0.5, litVanish: false })) {
    audio.jump(); $('flashfx').style.opacity = 0.35; setTimeout(() => { $('flashfx').style.opacity = 0; }, 90);
  }
}
function onNoteClosed(id) {
  if (id === 2) { // 박수 놀이: 점점 가까워지는 박수 소리
    [9, 6.5, 4, 2.2].forEach((d, i) => setTimeout(() => { if (mode === 'play') audio.clap(behind(d)); }, 700 + i * 1100));
    setTimeout(() => { if (mode === 'play') spawnApparition(world.shade, 5, 7); }, 700 + 4 * 1100);
  } else if (id === 3) { // 마지막 기록: 뒤에서 내 목소리, 그리고 붉은 얼굴
    setTimeout(() => { if (mode === 'play') audio.whisper(behind(1.2)); }, 800);
    setTimeout(() => { if (mode === 'play') { audio.jump(); spawnApparition(world.redface, 2.6, 1.3, { minDist: 0.5, litVanish: false }); } }, 3600);
  } else if (Math.random() < 0.7) {
    setTimeout(() => { if (mode === 'play') spawnApparition(world.shade, 7, 8); }, 1500);
  }
}

function onFuse(n) {
  $('fuseTxt').textContent = `퓨즈 ${n} / 3`;
  if (n === 1) {
    entity.speed = 1.9; S.entityDelay = 4;
    toast('…어디선가 문이 열리는 소리가 들렸다.', 5); audio.musicBoxStart(cellToWorld(20, 11));
    setTimeout(() => { if (mode === 'play') audio.whisper(behind(1.1)); }, 2600);
  } else if (n === 2) {
    entity.speed = 2.3; S.blackout = 7; S.redFacePending = true; audio.musicBoxStop(); audio.powerDown(); toast('손전등이 꺼졌다. 어둠 속에서…', 6);
    audio.phoneStart(cellToWorld(4, 11)); setTimeout(() => audio.phoneStop(), 20000);
  } else {
    entity.speed = 2.7; toast('마지막 퓨즈. 배전반으로 돌아가야 한다.', 5);
    [[4, 6], [12, 6], [20, 6], [28, 6]].forEach(([cx, cy], i) => setTimeout(() => slamDoor(doorAtCell(cx, cy)), 900 + i * 700));
  }
}

const TRIGGERS = [
  { id: 'flicker', cx: 6, cy: 7, r: 1.8, fn() { S.flicker = 3; audio.slam(cellToWorld(24, 7)); } },
  { id: 'phantom', cx: 13, cy: 7, r: 1.8, fn() {
    const p = cellToWorld(27, 7); world.phantom.position.set(p.x, 0, p.z); randomPose(world.phantom); world.phantom.visible = true; S.phantomT = 12;
  } },
  { id: 'slam', cx: 12, cy: 4, r: 1.5, fn() { slamDoor(doorAtCell(12, 6)); toast('등 뒤에서 문이 닫혔다.', 3.5); } },
];

function runTriggers() {
  for (const t of TRIGGERS) {
    if (S.trig[t.id]) continue;
    const p = cellToWorld(t.cx, t.cy);
    if (Math.hypot(p.x - S.x, p.z - S.z) < t.r * CELL / 2) { S.trig[t.id] = true; t.fn(); }
  }
  if (world.phantom.visible) {
    const dx = S.x - world.phantom.position.x, dz = S.z - world.phantom.position.z;
    world.phantom.rotation.y = Math.atan2(dx, dz);
    S.phantomT -= dtGlobal;
    if (Math.hypot(dx, dz) < 12 || S.phantomT <= 0) { world.phantom.visible = false; audio.whisper(behind(1.0)); }
  }
}

// ───────── 상호작용
function findTarget() {
  const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
  let best = null, bestScore = 1e9;
  const consider = (type, ref, p, label, reach = 2.4) => {
    const dx = p.x - S.x, dz = p.z - S.z; const dist = Math.hypot(dx, dz);
    if (dist > reach) return;
    const cos = dist < 0.9 ? 1 : (dx * fx + dz * fz) / dist;
    if (cos < 0.5) return;
    const score = dist - cos;
    if (score < bestScore) { bestScore = score; best = { type, ref, label }; }
  };
  world.doors.forEach((o) => consider('door', o, o.p, o.d.open ? '[E] 문 닫기' : '[E] 문 열기', 2.6));
  world.fuses.forEach((f) => { if (!f.data.taken) consider('fuse', f, f.p, '[E] 퓨즈 줍기'); });
  world.batteries.forEach((b) => { if (!b.data.taken) consider('battery', b, b.p, '[E] 배터리 줍기'); });
  world.notes.forEach((n) => consider('note', n, n.p, '[E] 종이 읽기'));
  const bp = cellToWorld(map.breaker.cx, map.breaker.cy); consider('breaker', null, bp, S.powered ? '' : '[E] 배전반', 3.0);
  const xp = cellToWorld(map.exit.cx, map.exit.cy); consider('exit', null, xp, '[E] 비상문', 3.2);
  return best;
}

function interact(t) {
  switch (t.type) {
    case 'door': {
      const d = t.ref.d; d.open = !d.open; audio.door(t.ref.p, !d.open); break;
    }
    case 'fuse': t.ref.data.taken = true; t.ref.mesh.visible = false; S.fuses++; audio.pickup(); onFuse(S.fuses); break;
    case 'battery': t.ref.data.taken = true; t.ref.mesh.visible = false; S.battery = Math.min(100, S.battery + 40); audio.pickup(); toast('배터리를 갈아 끼웠다.', 2.5); break;
    case 'note': lastNote = t.ref.data.id; audio.pickup(); $('noteText').textContent = NOTES[t.ref.data.id]; setMode('reading'); input.reset(); document.exitPointerLock && document.exitPointerLock(); show('noteScreen'); break;
    case 'breaker':
      if (S.powered) break;
      if (S.fuses < 3) { audio.click(); toast(`퓨즈가 모자란다. (${S.fuses}/3)`, 3); break; }
      S.powered = true; audio.musicBoxStop(); audio.powerUp(); world.lamp.material.color.set(0x30ff60); world.exitLamp.material.color.set(0x30ff60);
      toast('전원이 들어왔다. 동쪽 끝 비상문으로.', 5); entity.speed = 3.0; break;
    case 'exit':
      if (!S.powered) { audio.click(); toast('비상문이 잠겨 있다. 전원이 필요하다.', 3); break; }
      setMode('won'); audio.win(); audio.phoneStop(); document.exitPointerLock && document.exitPointerLock(); show('win'); break;
  }
}

// ───────── 사망 연출
const DEAD_MSGS = ['불이 꺼진 순간을 기억하십시오.', '눈을 떼면, 걷습니다.', '뒤에서 숨소리가 났을 겁니다.', '배터리는 그것보다 먼저 죽습니다.'];
function startDeath() {
  setMode('dying'); S.deathT = 0; audio.phoneStop(); audio.musicBoxStop(); audio.scare(); apparitions.length = 0; world.redface.visible = false; world.shade.visible = false;
  const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
  const m = world.entityModel; m.visible = true; m.position.set(S.x + fx * 0.85, 0, S.z + fz * 0.85); m.rotation.y = Math.atan2(-fx, -fz);
  randomPose(m); m.userData.head.rotation.set(-0.55, 0, 0);
  S.lightOn = true; document.exitPointerLock && document.exitPointerLock();
}

// ───────── 갱신
let dtGlobal = 0;
function update(dt) {
  dtGlobal = dt; S.time += dt;
  const inp = input.poll();
  S.yaw -= inp.lookDX * 0.0022; S.pitch = Math.max(-1.2, Math.min(1.2, S.pitch - inp.lookDY * 0.0022));

  // 이동
  const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw), rx = Math.cos(S.yaw), rz = -Math.sin(S.yaw);
  const sp = inp.run ? 4.3 : 2.5;
  const mx = (fx * inp.moveZ + rx * inp.moveX) * sp * dt, mz = (fz * inp.moveZ + rz * inp.moveX) * sp * dt;
  const np = moveCircle(map, { x: S.x, z: S.z }, mx, mz, 0.32);
  const moved = Math.hypot(np.x - S.x, np.z - S.z); S.x = np.x; S.z = np.z;
  S.stepDist += moved; S.bob += moved * 2.6;
  if (S.stepDist > (inp.run ? 1.5 : 1.15)) { S.stepDist = 0; audio.footstep(inp.run ? 0.14 : 0.07); }

  // 손전등
  if (S.blackout > 0) { S.blackout -= dt; if (S.blackout <= 0) { audio.powerUp(); toast('불이 돌아왔다. 근처에 있을지 모른다.', 4); if (S.redFacePending) { S.redFacePending = false; setTimeout(redFaceJump, 500); } } }
  if (inp.light) {
    if (S.blackout > 0 || S.battery <= 0) audio.click();
    else { S.lightOn = !S.lightOn; audio.click(); $('btnLight').classList.toggle('on', S.lightOn); }
  }
  if (S.lightOn && S.blackout <= 0 && S.battery > 0) { S.battery = Math.max(0, S.battery - 0.45 * dt); if (S.battery <= 0) { S.lightOn = false; toast('배터리가 다 됐다.', 4); $('btnLight').classList.remove('on'); } }
  let flick = 1;
  if (S.flicker > 0) { S.flicker -= dt; flick = Math.random() < 0.5 ? 0 : 1; }
  else if (S.battery < 20 && S.battery > 0) flick = Math.random() < 0.06 ? 0.15 : 1;
  const lightEff = S.lightOn && S.blackout <= 0 && S.battery > 0 && flick > 0.5;

  // 그것
  if (S.entityDelay > 0) { S.entityDelay -= dt; if (S.entityDelay <= 0) { entity.active = true; world.entityModel.visible = true; audio.door(entity.pos, false); } }
  const lit = entity.active && isLit({ map, from: { x: S.x, z: S.z }, yaw: S.yaw, target: entity.pos, lightOn: lightEff, range: 22, halfAngle: 0.5 });
  const res = entity.update(dt, { player: { x: S.x, z: S.z }, lit, blackout: S.blackout > 0 });
  if (lit && !S.wasLit) randomPose(world.entityModel);
  S.wasLit = lit;
  if (res.doorOpened) audio.door(cellToWorld(res.doorOpened.cx, res.doorOpened.cy), false);
  if (entity.moving) { S.entityStepDist += entity.speed * dt; if (S.entityStepDist > 0.95) { S.entityStepDist = 0; audio.entityStep(entity.pos); } }
  if (res.caught) { startDeath(); return; }
  const edx = S.x - entity.pos.x, edz = S.z - entity.pos.z, edist = Math.hypot(edx, edz);
  world.entityModel.position.set(entity.pos.x, 0, entity.pos.z);
  world.entityModel.rotation.y = Math.atan2(edx, edz);
  const tension = entity.active ? Math.max(0, Math.min(1, 1 - edist / 20)) : 0;
  audio.update(dt, tension);
  $('fear').style.opacity = String(Math.min(0.9, Math.pow(tension, 1.2) * 1.1 * (lit ? 0.6 : 1)));

  // 조작 / 이벤트
  const target = findTarget();
  $('prompt').textContent = target ? target.label : ''; $('prompt').classList.toggle('on', !!(target && target.label));
  if (inp.interact && target) interact(target);
  if (mode !== 'play') return;
  runTriggers(); updateApparitions(dt);
  S.ambientT -= dt;
  if (S.ambientT <= 0) {
    S.ambientT = 20 + Math.random() * 25;
    const r = Math.random();
    if (r < 0.2) { const c = map.doors.filter((d) => !d.open && Math.hypot(cellToWorld(d.cx, d.cy).x - S.x, cellToWorld(d.cx, d.cy).z - S.z) < 16); if (c.length) { const d = c[Math.floor(Math.random() * c.length)]; d.open = true; audio.door(cellToWorld(d.cx, d.cy), false); } }
    else if (r < 0.3) { audio.clap(behind(5)); }
    else if (r < 0.6) { const a = Math.random() * Math.PI * 2, d = 10 + Math.random() * 10; audio.slam({ x: S.x + Math.cos(a) * d, z: S.z + Math.sin(a) * d }); }
    else if (r < 0.85) audio.whisper(behind(1.4)); else S.flicker = 1.2;
  }
  $('batFill').style.width = S.battery.toFixed(0) + '%';
  $('batFill').style.background = S.battery < 20 ? '#c04030' : '#cbbf6a';

  // 카메라 / 조명 / 모델
  camera.position.set(S.x, 1.6 + Math.sin(S.bob) * 0.035, S.z);
  camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
  world.flash.intensity = lightEff ? 40 * (S.battery < 20 ? 0.75 : 1) : 0;
  world.glow.intensity = lightEff ? 0.8 : 0;
  world.doors.forEach((o) => {
    const target = o.d.open ? o.pivot.userData.open : o.pivot.userData.base;
    o.pivot.rotation.y += (target - o.pivot.rotation.y) * Math.min(1, dt * 7);
  });
  world.fuses.forEach((f, i) => { if (f.mesh.visible) f.mesh.rotation.y += dt * 1.2; });
  world.exitLamp.visible = world.lamp.visible = true;
}

function updateDying(dt) {
  S.deathT += dt;
  const t = S.deathT;
  const m = world.entityModel;
  const dx = S.x - m.position.x, dz = S.z - m.position.z;
  m.rotation.y = Math.atan2(dx, dz);
  camera.rotation.x += (-0.02 - camera.rotation.x) * Math.min(1, dt * 6);
  world.flash.intensity = Math.random() < 0.5 ? 70 : 0; world.glow.intensity = 1.5;
  $('flashfx').style.opacity = String(t < 0.5 ? (Math.random() < 0.5 ? 0.8 : 0) : 0);
  $('fear').style.opacity = 1;
  camera.position.x = S.x + (Math.random() - 0.5) * 0.04; camera.position.y = 1.6 + (Math.random() - 0.5) * 0.04;
  if (t > 1.5) { setMode('dead'); $('deadMsg').textContent = DEAD_MSGS[Math.floor(Math.random() * DEAD_MSGS.length)]; show('dead'); }
}

// ───────── 렌더 루프
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
newGame();
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'play') update(dt);
  else if (mode === 'dying') updateDying(dt);
  else if (mode === 'title') { camera.position.set(S.x, 1.6, S.z); camera.rotation.set(0, S.yaw + Math.sin(now / 4000) * 0.15, 0, 'YXZ'); world.flash.intensity = 30; }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__dread = { S, map, entity, world, redFaceJump, onNoteClosed, spawnApparition, get mode() { return mode; }, begin };
