import { createGame, updateGame, interact, attack, setPaused, restartAfterCaught } from './game.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const $ = (id) => document.getElementById(id);
const screens = ['start', 'paused', 'caught', 'won'];
const show = (name) => screens.forEach((s) => $(s).classList.toggle('show', s === name));

const canvas = $('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput($('joy'), $('knob'), $('act'), $('atk'));
let difficulty = 'easy';
let game = createGame(difficulty);
let running = false; // 시작 화면/오버레이 동안 false
let last = performance.now() / 1000;
let stepT = 0, beatT = 0, creakT = 8;

renderer.resize();
addEventListener('resize', renderer.resize);
addEventListener('orientationchange', renderer.resize);

document.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => {
  difficulty = b.dataset.diff;
  document.querySelectorAll('[data-diff]').forEach((x) => x.classList.toggle('sel', x === b));
}));
$('vol').addEventListener('input', () => audio.setVolume(+$('vol').value));

function newGame() {
  game = createGame(difficulty);
  window.__game = game;
  audio.start(); audio.setVolume(+$('vol').value);
  show(null); running = true; setPaused(game, false);
}
function pause(on) {
  if (game.state !== 'playing' || !running && on) return;
  setPaused(game, on);
  running = !on;
  show(on ? 'paused' : null);
  on ? audio.pause() : audio.resume();
}

$('go').addEventListener('click', newGame);
$('again').addEventListener('click', newGame);
$('retry').addEventListener('click', () => { restartAfterCaught(game); show(null); running = true; audio.resume(); });
$('pause').addEventListener('click', () => pause(true));
$('resume').addEventListener('click', () => pause(false));
$('quit').addEventListener('click', () => { audio.resume(); running = false; show('start'); });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (running) pause(true); else if ($('paused').classList.contains('show')) pause(false);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
input.onInteract(() => { if (running) interact(game); });
input.onAttack(() => { if (running) attack(game); });
canvas.addEventListener('pointerdown', (e) => { if (running && e.pointerType === 'mouse') attack(game); });

function consume(time) {
  for (const ev of game.events) {
    if (ev.type === 'scare') { audio.play('scare'); renderer.scare(time); }
    else if (ev.type === 'key') { audio.play('key'); $('keycount').textContent = `🔑 ${ev.count} / 3`; }
    else if (ev.type === 'swing') audio.play('swing');
    else if (ev.type === 'hit') { audio.play('hit'); renderer.poof(ev.x, ev.y, time); }
    else if (ev.type === 'respawn') audio.play('respawn');
    else if (ev.type === 'hide' || ev.type === 'unhide') audio.play('creak');
    else if (ev.type === 'caught') { audio.play('caught'); renderer.shake(time); running = false; setTimeout(() => show('caught'), 600); }
    else if (ev.type === 'win') { audio.play('win'); running = false; setTimeout(() => show('won'), 400); }
  }
  game.events.length = 0;
}

function frame() {
  const time = performance.now() / 1000;
  const dt = Math.min(time - last, 0.05);
  last = time;
  if (running) {
    updateGame(game, input.read(), dt);
    if (game.noise > 0 && (stepT -= dt) <= 0) { audio.play('step'); stepT = 0.38; }
    const d = Math.hypot(game.enemy.x - game.player.x, game.enemy.y - game.player.y);
    if (d < 220 && (beatT -= dt) <= 0) { audio.play('heartbeat'); beatT = 0.5 + d / 300; }
    if ((creakT -= dt) <= 0) { audio.play('creak'); creakT = 8 + Math.random() * 8; }
    $('keycount').textContent = `🔑 ${game.keys} / 3`;
  }
  consume(time);
  renderer.draw(game, time);
  requestAnimationFrame(frame);
}
window.__game = game;
requestAnimationFrame(frame);
