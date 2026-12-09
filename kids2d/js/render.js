import { CELL, isSolidAt } from './map.js';

const hash = (c, r) => (((c * 73856093) ^ (r * 19349663)) >>> 0) % 100 / 100;
const ROOM_TINT = { tl: '#3b2a2c', tr: '#2b3331', bl: '#35291d', br: '#262b38', hall: '#2c2621' };
const roomOf = (c, r) => (r >= 9 && r <= 12 ? 'hall' : (r < 9 ? 't' : 'b') === 't' ? (c < 14 ? 'tl' : 'tr') : (c < 14 ? 'bl' : 'br'));
const VIEW_CELLS = 10; // 화면 세로로 보이는 칸 수

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  const noiseTile = document.createElement('canvas');
  noiseTile.width = noiseTile.height = 128;
  {
    const n = noiseTile.getContext('2d'), img = n.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    n.putImageData(img, 0, 0);
  }
  const dust = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: 0.5 + Math.random() * 1.5, v: 0.01 + Math.random() * 0.02 }));
  let bg = null, bgMap = null;
  let W = 0, H = 0, dpr = 1, zoom = 1;
  let scareT = -10, shakeT = -10;
  const poofs = [];

  function buildBackground(map) {
    const S = zoom * dpr;
    bg = document.createElement('canvas');
    bg.width = Math.ceil(map.w * CELL * S); bg.height = Math.ceil(map.h * CELL * S);
    const g = bg.getContext('2d');
    g.scale(S, S);
    for (let r = 0; r < map.h; r++) for (let c = 0; c < map.w; c++) {
      const x = c * CELL, y = r * CELL, hs = hash(c, r);
      if (map.solid[r][c] && !isFurniture(map, c, r)) drawWall(g, x, y, hs);
      else {
        drawFloor(g, x, y, c, r, hs);
        if (isFurniture(map, c, r)) drawFurniture(g, x, y, hs);
      }
    }
    // 벽 아래 그림자
    for (let r = 1; r < map.h; r++) for (let c = 0; c < map.w; c++) {
      if (!map.solid[r][c] && map.solid[r - 1][c]) {
        const grad = g.createLinearGradient(0, r * CELL, 0, r * CELL + 12);
        grad.addColorStop(0, 'rgba(0,0,0,0.55)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad; g.fillRect(c * CELL, r * CELL, CELL, 12);
      }
    }
    bgMap = map;
  }
  const isFurniture = (map, c, r) => map.furn[r][c];

  function drawFloor(g, x, y, c, r, hs) {
    const t = ROOM_TINT[roomOf(c, r)];
    g.fillStyle = t; g.fillRect(x, y, CELL, CELL);
    for (let i = 0; i < 4; i++) { // 마루 널빤지
      g.fillStyle = `rgba(${hs > 0.5 ? '255,235,200' : '0,0,0'},${0.02 + hash(c * 4 + i, r) * 0.025})`;
      g.fillRect(x, y + i * 8, CELL, 8);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y + i * 8, CELL, 0.8);
    }
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + ((hs * 20) | 0) + 4, y + ((hs * 16) | 0), 0.8, 8);
  }
  function drawWall(g, x, y, hs) {
    g.fillStyle = '#17141a'; g.fillRect(x, y, CELL, CELL);
    for (let i = 0; i < 4; i++) {
      const off = (i % 2) * 8;
      for (let j = -1; j < 3; j++) {
        g.fillStyle = `rgba(${60 + hs * 30},${52 + hs * 20},${64 + hs * 20},0.55)`;
        g.fillRect(x + off + j * 16 + 0.8, y + i * 8 + 0.8, 14.4, 6.4);
      }
    }
    g.save(); g.beginPath(); g.rect(x, y, CELL, CELL); g.clip();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, y, CELL, CELL);
    g.restore();
  }
  function drawFurniture(g, x, y, hs) {
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 3, y + 5, CELL - 2, CELL - 2);
    g.fillStyle = '#5a3a22'; g.fillRect(x + 1, y + 1, CELL - 2, CELL - 3);
    g.fillStyle = '#7a5232'; g.fillRect(x + 1, y + 1, CELL - 2, 4);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 1, y + CELL - 5, CELL - 2, 3);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 3, y + 7, CELL - 6, 1);
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    W = window.innerWidth; H = window.innerHeight;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    light.width = canvas.width; light.height = canvas.height;
    zoom = H / (CELL * VIEW_CELLS);
    bg = null;
  }

  function visPolygon(map, px, py, angle, half, range, rays) {
    const pts = [];
    for (let i = 0; i <= rays; i++) {
      const a = half >= Math.PI ? (i / rays) * Math.PI * 2 : angle - half + (i / rays) * half * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      let d = 0;
      while (d < range && !isSolidAt(map, px + dx * d, py + dy * d)) d += 3;
      pts.push([px + dx * d, py + dy * d]);
    }
    return pts;
  }

  function drawDoll(g, e, t) {
    g.save(); g.translate(e.x, e.y); g.rotate((e.heading || 0) + Math.sin(t * 6) * 0.08);
    g.fillStyle = '#2a1a2e'; g.beginPath(); g.ellipse(-2, 0, 11, 14, 0, 0, 7); g.fill(); // 낡은 드레스
    g.fillStyle = '#4a2f48'; g.beginPath(); g.ellipse(-5, 0, 6, 11, 0, 0, 7); g.fill();
    g.fillStyle = '#d8cfc4'; g.beginPath(); g.arc(4, 0, 8, 0, 7); g.fill();       // 얼굴
    g.fillStyle = '#0a0608';
    g.beginPath(); g.arc(7, -3, 2.2, 0, 7); g.arc(7, 3, 2.2, 0, 7); g.fill();     // 눈구멍
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(2, -6); g.lineTo(5, -1); g.lineTo(3, 5); g.stroke();   // 금
    g.strokeStyle = '#111'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(-1, 0, 8.5, 1.9, 4.4); g.stroke();                        // 머리카락
    g.restore();
  }

  function drawPlayer(g, p) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.facing);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(1, 2, 10, 9, 0, 0, 7); g.fill();
    g.fillStyle = '#c0516f'; g.beginPath(); g.ellipse(0, 0, 6, 10, 0, 0, 7); g.fill(); // 어깨
    g.fillStyle = '#f0cdb0'; g.beginPath(); g.arc(1, 0, 6.5, 0, 7); g.fill();          // 머리
    g.fillStyle = '#3a2216'; g.beginPath(); g.arc(-1, 0, 6.8, 1.4, 4.9); g.fill();     // 머리카락
    g.fillStyle = '#ffe9a0'; g.fillRect(6, 5, 6, 2.5);                                  // 손전등
    g.restore();
  }

  function drawFace(g, t) { // 깜짝 연출
    const k = Math.min(1, t / 0.7);
    const flick = Math.sin(t * 90) > 0.2;
    g.fillStyle = flick ? '#000' : '#2a0000'; g.fillRect(0, 0, W, H);
    const s = Math.min(W, H) * (0.55 + 0.5 * k) * 0.5;
    g.save(); g.translate(W / 2 + Math.sin(t * 70) * 6, H / 2 + Math.cos(t * 60) * 6);
    g.fillStyle = '#d6cdc2'; g.beginPath(); g.ellipse(0, 0, s * 0.85, s, 0, 0, 7); g.fill();
    g.fillStyle = '#000';
    g.beginPath(); g.ellipse(-s * 0.35, -s * 0.2, s * 0.2, s * 0.28, -0.2, 0, 7); g.ellipse(s * 0.35, -s * 0.2, s * 0.2, s * 0.28, 0.2, 0, 7); g.fill();
    g.fillStyle = '#b00'; g.beginPath(); g.arc(-s * 0.35, -s * 0.15, s * 0.04, 0, 7); g.arc(s * 0.35, -s * 0.15, s * 0.04, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-s * 0.45, s * 0.45); // 입
    for (let i = 0; i <= 8; i++) g.lineTo(-s * 0.45 + i * s * 0.1125, s * 0.45 + (i % 2 ? s * 0.18 : 0));
    g.lineTo(s * 0.45, s * 0.45); g.closePath(); g.fillStyle = '#000'; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-s * 0.1, -s * 0.9); g.lineTo(-s * 0.2, -s * 0.4); g.lineTo(-s * 0.05, -s * 0.2); g.stroke();
    g.restore();
  }

  function draw(game, time) {
    const map = game.map;
    if (!bg || bgMap !== map) buildBackground(map);
    const pl = game.player;
    let shx = 0, shy = 0;
    if (time - shakeT < 0.5) { const m = (0.5 - (time - shakeT)) * 14; shx = (Math.random() - 0.5) * m; shy = (Math.random() - 0.5) * m; }
    const tx = Math.round((W / 2 - pl.x * zoom + shx) * dpr) / dpr;
    const ty = Math.round((H / 2 - pl.y * zoom + shy) * dpr) / dpr;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save(); ctx.translate(tx, ty); ctx.scale(zoom, zoom);
    ctx.drawImage(bg, 0, 0, map.w * CELL, map.h * CELL);

    // 현관 문
    ctx.fillStyle = game.keys >= 3 ? '#2f8f4a' : '#7a1f1f';
    ctx.fillRect(map.exit.x - 14, map.exit.y - 14, 6, 28);
    // 숨는 곳(옷장)
    for (const h of map.hides) {
      ctx.fillStyle = '#3a2416'; ctx.fillRect(h.x - 13, h.y - 14, 26, 28);
      ctx.fillStyle = '#5b3a22'; ctx.fillRect(h.x - 12, h.y - 13, 11.5, 26); ctx.fillRect(h.x + 0.5, h.y - 13, 11.5, 26);
      ctx.fillStyle = '#c9a24a'; ctx.fillRect(h.x - 3, h.y - 1, 1.6, 3); ctx.fillRect(h.x + 1.5, h.y - 1, 1.6, 3);
    }
    // 열쇠
    map.keys.forEach((k, i) => {
      if (game.keyTaken[i]) return;
      const bob = Math.sin(time * 3 + i) * 1.5;
      ctx.save(); ctx.translate(k.x, k.y + bob);
      ctx.fillStyle = 'rgba(255,220,100,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(time * 5) * 2, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-4, 0, 3.5, 0, 7); ctx.moveTo(-0.5, 0); ctx.lineTo(7, 0); ctx.moveTo(5, 0); ctx.lineTo(5, 3); ctx.stroke();
      ctx.restore();
    });
    if (!pl.hiding) drawPlayer(ctx, pl);
    if (game.enemy.state !== 'gone') drawDoll(ctx, game.enemy, time);
    if (game.swing > 0 && !pl.hiding) { // 방망이 휘두르는 궤적
      const k = 1 - game.swing / 0.25;
      ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(pl.facing - 1.2 + k * 2.4);
      ctx.strokeStyle = `rgba(255,255,255,${0.9 - k * 0.6})`; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(36, 0); ctx.stroke();
      ctx.strokeStyle = '#a8743c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(26, 0); ctx.stroke();
      ctx.restore();
    }
    for (let i = poofs.length - 1; i >= 0; i--) { // 인형이 사라지는 연기
      const p = poofs[i], k = (time - p.t) / 0.7;
      if (k >= 1) { poofs.splice(i, 1); continue; }
      for (let j = 0; j < 7; j++) {
        const a = j * 0.9 + p.t, rr = 4 + k * 22;
        ctx.fillStyle = `rgba(220,215,235,${0.5 * (1 - k)})`;
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr - k * 8, 5 + k * 7, 0, 7); ctx.fill();
      }
    }
    ctx.restore();

    // 어둠 + 손전등
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = 'rgba(0,0,0,0.965)'; lctx.fillRect(0, 0, light.width, light.height);
    lctx.globalCompositeOperation = 'destination-out';
    lctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, tx * dpr, ty * dpr);
    const flick = 1 + (Math.random() - 0.5) * 0.04;
    const cone = pl.hiding ? null : visPolygon(map, pl.x, pl.y, pl.facing, 0.62, 230 * flick, 70);
    const amb = visPolygon(map, pl.x, pl.y, 0, Math.PI, pl.hiding ? 40 : 72, 72);
    const lightIt = (pts, range, a0) => {
      const gr = lctx.createRadialGradient(pl.x, pl.y, 0, pl.x, pl.y, range);
      gr.addColorStop(0, `rgba(0,0,0,${a0})`); gr.addColorStop(0.65, `rgba(0,0,0,${a0 * 0.75})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gr; lctx.beginPath(); lctx.moveTo(pl.x, pl.y);
      for (const [x, y] of pts) lctx.lineTo(x, y);
      lctx.closePath(); lctx.fill();
    };
    lightIt(amb, pl.hiding ? 40 : 72, 0.85);
    if (cone) lightIt(cone, 230 * flick, 1);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(light, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 어둠 속에서 번뜩이는 인형의 눈
    const e = game.enemy;
    if ((e.state === 'chase' || e.state === 'search') && Math.hypot(e.x - pl.x, e.y - pl.y) < 300) {
      ctx.save(); ctx.translate(tx, ty); ctx.scale(zoom, zoom);
      ctx.fillStyle = `rgba(255,40,40,${0.6 + Math.sin(time * 12) * 0.2})`;
      ctx.beginPath(); ctx.arc(e.x + Math.cos(e.heading) * 7 - Math.sin(e.heading) * 3, e.y + Math.sin(e.heading) * 7 + Math.cos(e.heading) * 3, 1.6, 0, 7);
      ctx.arc(e.x + Math.cos(e.heading) * 7 + Math.sin(e.heading) * 3, e.y + Math.sin(e.heading) * 7 - Math.cos(e.heading) * 3, 1.6, 0, 7); ctx.fill();
      ctx.restore();
    }

    // 비네팅 + 필름 노이즈 + 먼지
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.07; ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(noiseTile, 'repeat');
    ctx.save(); ctx.translate((Math.random() * 128) | 0, (Math.random() * 128) | 0);
    ctx.fillRect(-128, -128, W + 256, H + 256); ctx.restore();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(200,200,190,0.25)';
    for (const d of dust) { d.y -= d.v / 60; d.x += Math.sin(time + d.s * 9) * 0.0002; if (d.y < 0) d.y = 1; ctx.fillRect(d.x * W, d.y * H, d.s, d.s); }

    // 옷장 틈으로 엿보기
    if (pl.hiding) {
      ctx.fillStyle = '#080503';
      const slit = H * 0.16;
      ctx.fillRect(0, 0, W, H / 2 - slit); ctx.fillRect(0, H / 2 + slit, W, H / 2 - slit);
      ctx.fillStyle = 'rgba(8,5,3,0.9)';
      for (let x = 0; x < W; x += 26) ctx.fillRect(x, H / 2 - slit, 3, slit * 2);
    }
    // 깜짝 얼굴
    if (time - scareT < 0.7) drawFace(ctx, time - scareT);
  }

  return {
    resize, draw,
    scare(time) { scareT = time; shakeT = time; },
    shake(time) { shakeT = time; },
    poof(x, y, time) { poofs.push({ x, y, t: time }); },
  };
}
