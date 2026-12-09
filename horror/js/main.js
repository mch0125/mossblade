import * as THREE from '../vendor/three.module.min.js';
import { parseMap, MAP_ROWS, cellToWorld, moveCircle, lineOfSight } from './map.js';
import { Enemy, STATE } from './enemy.js';
import { NOISE, moveNoiseRadius } from './noise.js';
import { buildWorld } from './world.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';

const $ = (id) => document.getElementById(id);
const map = parseMap(MAP_ROWS);
const world = buildWorld(map);
const audio = new GameAudio();
const input = new Input();
const enemy = new Enemy(map, map.enemyStart);

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !input.isTouch, powerPreference: 'high-performance' });
const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, input.isTouch ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight, false);
  world.camera.aspect = innerWidth / innerHeight; world.camera.updateProjectionMatrix();
};
addEventListener('resize', resize); resize();
if (input.isTouch) document.body.classList.add('touch');

const startPos = cellToWorld(map.start.cx, map.start.cy);
const START_YAW = -Math.PI / 2;
const FLASH = 38;
const player = { pos: { ...startPos }, yaw: START_YAW, pitch: 0, eye: 1.6, hidden: null, hideYaw: 0, keys: 0, stepT: 0, noiseNow: 0, bob: 0, cooldown: 0 };
let state = 'title'; // title | play | paused | caught | win
let wasLocked = false;
let chaseWas = false;
let enemyStepT = 0;
let toastT = 0;

input.attach({
  canvas: $('c'), joyZone: $('joyZone'), lookZone: $('lookZone'), knob: $('joyKnob'), base: $('joyBase'),
  btnRun: $('btnRun'), btnCrouch: $('btnCrouch'), btnAct: $('btnAct'),
  onLockChange: (locked) => { if (locked) wasLocked = true; else if (wasLocked && state === 'play') pause(); },
});

function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s.id === id); }
function hideScreens() { for (const s of document.querySelectorAll('.screen')) s.classList.remove('on'); }
function toast(msg, sec = 4) { const t = $('toast'); t.textContent = msg; t.style.whiteSpace = 'pre-line'; t.classList.add('on'); toastT = sec; }

function lock() { if (!input.isTouch) { try { const r = $('c').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* 포인터락 실패해도 키보드로 진행 */ } } }
function begin() {
  audio.init(); input.reset(); hideScreens(); state = 'play'; lock();
  if (input.isTouch) { try { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* 지원 안 함 */ } }
  toast('열쇠 3개를 찾아 오른쪽 끝의 붉은 문으로 탈출하세요.\n달리면 소리가 납니다. 숨을 죽이세요.', 7);
}
function pause() { if (state !== 'play') return; state = 'paused'; show('paused'); }
function resume() { audio.init(); hideScreens(); state = 'play'; lock(); input.reset(); }
function resetRound() {
  player.pos = { ...startPos }; player.yaw = START_YAW; player.pitch = 0; player.hidden = null; player.cooldown = 0;
  world.flash.intensity = FLASH; $('hideov').classList.remove('on');
  enemy.reset(map.enemyStart); input.reset(); chaseWas = false;
  hideScreens(); state = 'play'; lock();
}
function fullReset() {
  for (const k of map.keys) { k.taken = false; k.mesh.visible = true; }
  for (const d of map.doors) d.open = false;
  player.keys = 0; $('keyc').textContent = '0'; world.exit.mat.color.set(0x3a1010); world.exit.mat.emissive.set(0x500000);
  resetRound();
}
$('startBtn').onclick = begin; $('resumeBtn').onclick = resume; $('retryBtn').onclick = () => { audio.init(); resetRound(); };
$('againBtn').onclick = () => { audio.init(); fullReset(); };
$('paused').addEventListener('pointerdown', (e) => { if (e.target.id === 'paused') resume(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// --- 상호작용 대상 탐색 ---
function findInteractable() {
  if (player.hidden) return { type: 'unhide', label: '밖으로 나가기' };
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw);
  let best = null, bd = 1e9;
  const consider = (type, obj, p, reach, label) => {
    const dx = p.x - player.pos.x, dz = p.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > reach || d > bd) return;
    if (d > 0.9 && (dx * fx + dz * fz) / d < 0.35) return;
    bd = d; best = { type, obj, label };
  };
  for (const d of world.doors) consider('door', d, d.pos, 2.3, d.def.open ? '문 닫기' : '문 열기');
  for (const h of world.hides) consider('hide', h, h.pos, 2.4, '숨기');
  consider('exit', world.exit, world.exit.pos, 2.6, player.keys >= 3 ? '탈출하기' : `출구 (열쇠 ${player.keys}/3)`);
  return best;
}

function doInteract(it) {
  if (!it) return;
  if (it.type === 'unhide') {
    const h = player.hidden; player.hidden = null; player.pos = { ...h.exitPos }; player.cooldown = 0.5;
    $('hideov').classList.remove('on'); world.flash.intensity = FLASH; audio.hide(); enemy.hear(player.pos, 3);
  } else if (it.type === 'hide') {
    const h = it.obj; player.hidden = h; player.pos = { ...h.pos }; player.cooldown = 0.5;
    player.hideYaw = Math.atan2(-h.front.dx, -h.front.dy); player.yaw = player.hideYaw; player.pitch = 0;
    $('hideov').classList.add('on'); world.flash.intensity = 0; audio.hide(); enemy.hear(player.pos, 3);
  } else if (it.type === 'door') {
    const d = it.obj;
    if (d.def.open) {
      const near = (p) => Math.hypot(p.x - d.pos.x, p.z - d.pos.z) < 1.5;
      if (near(player.pos) || near(enemy.pos)) { toast('문이 막혀 닫을 수 없습니다.', 1.5); return; }
      d.def.open = false; audio.door(d.pos, true); enemy.hear(d.pos, NOISE.door * 0.5);
    } else { d.def.open = true; audio.door(d.pos, false); enemy.hear(d.pos, NOISE.door); }
  } else if (it.type === 'exit') {
    if (player.keys >= 3) win(); else { audio.locked(); toast(`문이 잠겨 있습니다. 열쇠 ${player.keys}/3`, 2); }
  }
}

function win() { state = 'win'; audio.win(); if (document.pointerLockElement) { wasLocked = false; document.exitPointerLock(); } show('win'); $('chase').classList.remove('on'); }
function caught() {
  state = 'caught'; audio.scare(); if (document.pointerLockElement) { wasLocked = false; document.exitPointerLock(); }
  $('chase').classList.remove('on'); $('hideov').classList.remove('on'); $('prompt').classList.remove('on');
  setTimeout(() => { if (state === 'caught') show('caught'); }, 900);
}

enemy.onDoor = (d) => { const p = cellToWorld(d.cx, d.cy); audio.door(p, false); };

// --- 메인 루프 ---
let last = performance.now(), t = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const inp = input.poll();
  if (state === 'play') update(dt, inp);
  else if (state === 'caught') {
    const dx = enemy.pos.x - player.pos.x, dz = enemy.pos.z - player.pos.z;
    const want = Math.atan2(-dx, -dz); let dy = want - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    player.yaw += dy * Math.min(1, dt * 10); player.pitch += (0.15 - player.pitch) * Math.min(1, dt * 8);
    world.flash.intensity = 40 + Math.random() * 90;
  }
  render(dt);
}

function update(dt, inp) {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  player.cooldown = Math.max(0, player.cooldown - dt);

  player.yaw -= inp.lookDX * 0.0022; player.pitch -= inp.lookDY * 0.0022;
  player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
  if (player.hidden) {
    let dy = player.yaw - player.hideYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    player.yaw = player.hideYaw + Math.max(-0.9, Math.min(0.9, dy)); player.pitch = Math.max(-0.5, Math.min(0.5, player.pitch));
  }

  let moving = false;
  const crouch = inp.crouch, run = inp.run && !crouch;
  if (!player.hidden) {
    const mag = Math.hypot(inp.moveX, inp.moveZ);
    if (mag > 0.05) {
      const speed = crouch ? 1.45 : run ? 4.6 : 2.7;
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
      const vx = (fx * inp.moveZ + rx * inp.moveX) * speed * dt, vz = (fz * inp.moveZ + rz * inp.moveX) * speed * dt;
      const np = moveCircle(map, player.pos, vx, vz, 0.34);
      moving = Math.hypot(np.x - player.pos.x, np.z - player.pos.z) > 1e-4; player.pos = np;
      player.bob += dt * (run ? 11 : crouch ? 5 : 8);
    }
  }
  const radius = moveNoiseRadius({ moving, crouch, run });
  player.noiseNow += (radius - player.noiseNow) * Math.min(1, dt * 10);
  if (moving) {
    player.stepT -= dt;
    if (player.stepT <= 0) {
      player.stepT = run ? 0.32 : crouch ? 0.75 : 0.5;
      audio.footstep(run ? 0.2 : crouch ? 0.04 : 0.11, crouch);
      enemy.hear(player.pos, radius);
    }
  } else player.stepT = Math.min(player.stepT, 0.1);

  for (const k of map.keys) {
    if (k.taken) continue;
    if (Math.hypot(k.pos.x - player.pos.x, k.pos.z - player.pos.z) < 1.15) {
      k.taken = true; k.mesh.visible = false; player.keys++; $('keyc').textContent = player.keys; audio.key(); enemy.hear(k.pos, NOISE.key);
      if (player.keys >= 3) { toast('열쇠를 모두 모았습니다.\n오른쪽 끝의 붉은 문으로 가세요.', 5); world.exit.mat.color.set(0x103a18); world.exit.mat.emissive.set(0x00aa30); }
      else toast(`열쇠를 찾았습니다. (${player.keys}/3)`, 2.5);
    }
  }

  const it = findInteractable();
  const pr = $('prompt');
  if (it && player.cooldown <= 0) { pr.textContent = (input.isTouch ? '' : '[E] ') + it.label; pr.classList.add('on'); } else pr.classList.remove('on');
  if (inp.interact && it && player.cooldown <= 0) doInteract(it);

  enemy.update(dt, { pos: player.pos, hidden: !!player.hidden });
  const ed = Math.hypot(enemy.pos.x - player.pos.x, enemy.pos.z - player.pos.z);
  if (enemy.caught) { caught(); return; }
  const chasing = enemy.state === STATE.CHASE;
  if (chasing && !chaseWas) audio.sting();
  chaseWas = chasing; $('chase').classList.toggle('on', chasing);
  if (enemy.moving && ed < 24) {
    enemyStepT -= dt;
    if (enemyStepT <= 0) { enemyStepT = chasing ? 0.3 : enemy.state === STATE.INVESTIGATE ? 0.42 : 0.6; audio.enemyStep(enemy.pos, !lineOfSight(map, enemy.pos, player.pos)); }
  }

  let tension = Math.pow(Math.max(0, 1 - ed / 17), 1.3) * 0.9;
  if (chasing) tension = Math.max(tension, 0.9);
  if (player.hidden && ed < 4) tension = Math.min(1, tension + 0.25);
  audio.setListener(player.pos, player.yaw); audio.update(dt, tension, player.pos);

  const n = Math.min(1, player.noiseNow / NOISE.run);
  const f = $('noiseFill'); f.style.width = (n * 100) + '%'; f.style.background = n > 0.6 ? '#c44' : n > 0.25 ? '#ca4' : '#6a8';
}

function render(dt) {
  const cam = world.camera;
  const targetEye = player.hidden ? 1.35 : input.crouch ? 0.95 : 1.6;
  player.eye += (targetEye - player.eye) * Math.min(1, dt * 9);
  const bob = state === 'play' && !player.hidden ? Math.sin(player.bob) * 0.025 : 0;
  cam.position.set(player.pos.x, player.eye + bob, player.pos.z);
  cam.rotation.set(player.pitch, player.yaw, 0);
  if (state === 'play' && !player.hidden) world.flash.intensity = (Math.random() < 0.012 ? FLASH * 0.5 : FLASH) * (enemy.state === STATE.CHASE ? 0.85 + Math.random() * 0.15 : 1);

  for (const d of world.doors) {
    const target = d.def.open ? 1 : 0; d.amt += (target - d.amt) * Math.min(1, dt * 5);
    d.pivot.rotation.y = (d.alongX ? -1 : 1) * d.amt * (Math.PI / 2 - 0.1);
  }
  for (const k of map.keys) if (!k.taken) { k.mesh.rotation.y = t * 1.5; k.mesh.position.y = 1.0 + Math.sin(t * 2 + k.cx) * 0.06; }

  const e = world.enemy;
  e.position.set(enemy.pos.x, 0, enemy.pos.z);
  e.rotation.y = enemy.facing;
  e.rotation.z = enemy.moving ? Math.sin(t * (enemy.state === STATE.CHASE ? 12 : 6)) * 0.06 : 0;
  world.enemyParts.arms.forEach((a, i) => { a.rotation.x = -1.1 + (enemy.state === STATE.CHASE ? -0.4 : 0) + Math.sin(t * 5 + i) * 0.05; });
  renderer.render(world.scene, cam);
}

window.__game = { map, player, enemy, world, input, get state() { return state; }, begin, resetRound, fullReset };
requestAnimationFrame(tick);
