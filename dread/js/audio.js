// Web Audio 합성 사운드 (외부 파일 없음)
export class GameAudio {
  constructor() { this.ctx = null; this.hbTimer = 0; this.tension = 0; this.phone = null; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
  }

  startAmbience() {
    const c = this.ctx;
    const g = c.createGain(); g.gain.value = 0.08; g.connect(this.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.connect(g);
    [41.2, 43.6, 61.7].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start();
    });
    const lfo = c.createOscillator(); lfo.frequency.value = 0.05;
    const lg = c.createGain(); lg.gain.value = 80; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    // 형광등 웅웅거림
    const hum = c.createOscillator(); hum.type = 'sine'; hum.frequency.value = 100;
    const hg = c.createGain(); hg.gain.value = 0.012; hum.connect(hg); hg.connect(this.master); hum.start();
    // 무전기 잡음 (그것이 가까울수록 커진다)
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.4;
    this.staticGain = c.createGain(); this.staticGain.gain.value = 0;
    n.connect(bp); bp.connect(this.staticGain); this.staticGain.connect(this.master); n.start();
  }

  burst({ dur = 0.12, freq = 600, q = 0.8, gain = 0.2, type = 'bandpass', dest = null, attack = 0.005 }) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  tone({ freq = 440, to = null, dur = 0.3, type = 'sine', gain = 0.15, dest = null, delay = 0 }) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(); o.type = type; const g = c.createGain(); const t = c.currentTime + delay;
    o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  setListener(pos, yaw) {
    const c = this.ctx; if (!c) return;
    const L = c.listener; const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (L.positionX) {
      L.positionX.value = pos.x; L.positionY.value = 1.6; L.positionZ.value = pos.z;
      L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else if (L.setPosition) { L.setPosition(pos.x, 1.6, pos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }

  panner(x, z) {
    const c = this.ctx; const p = c.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.3; p.maxDistance = 70;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = 1; p.positionZ.value = z; } else p.setPosition(x, 1, z);
    p.connect(this.master); return p;
  }

  footstep(vol = 0.1) { this.burst({ dur: 0.1, freq: 480, gain: vol, q: 1.1 }); }

  // 그것의 발소리: 젖은 맨발이 바닥에 달라붙는 소리
  entityStep(pos) {
    if (!this.ctx) return;
    const p = this.panner(pos.x, pos.z);
    this.burst({ dur: 0.16, freq: 260, gain: 0.5, q: 0.7, dest: p, attack: 0.012 });
    this.tone({ freq: 90, to: 50, dur: 0.12, gain: 0.25, dest: p });
  }

  door(pos, close = false) {
    if (!this.ctx) return;
    const p = pos ? this.panner(pos.x, pos.z) : null;
    if (!close) this.tone({ freq: 150, to: 300, dur: 0.9, type: 'sawtooth', gain: 0.07, dest: p });
    else this.tone({ freq: 280, to: 120, dur: 0.4, type: 'sawtooth', gain: 0.07, dest: p });
    this.burst({ dur: 0.1, freq: 140, type: 'lowpass', gain: 0.25, dest: p });
  }

  slam(pos) {
    if (!this.ctx) return;
    const p = pos ? this.panner(pos.x, pos.z) : null;
    this.burst({ dur: 0.35, freq: 110, type: 'lowpass', gain: 0.9, q: 0.5, dest: p, attack: 0.002 });
    this.burst({ dur: 0.12, freq: 1400, gain: 0.35, q: 0.4, dest: p, attack: 0.001 });
  }

  // 속삭임: 숨소리 같은 잡음을 모음 필터로 거른다
  whisper(pos) {
    const c = this.ctx; if (!c) return;
    const p = this.panner(pos.x, pos.z);
    const t0 = c.currentTime;
    const syll = 7 + Math.floor(Math.random() * 4);
    for (let i = 0; i < syll; i++) {
      const t = t0 + i * (0.16 + Math.random() * 0.1);
      const s = c.createBufferSource(); s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7;
      f.frequency.value = [420, 700, 1100, 1700, 2300][Math.floor(Math.random() * 5)];
      const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.2);
      s.connect(f); f.connect(g); g.connect(p); s.start(t, Math.random()); s.stop(t + 0.25);
    }
  }

  // 멀리서 울리는 전화벨
  phoneStart(pos) {
    this.phoneStop();
    if (!this.ctx) return;
    const p = this.panner(pos.x, pos.z);
    const ring = () => {
      for (let i = 0; i < 2; i++) {
        this.tone({ freq: 1320, dur: 0.35, type: 'square', gain: 0.05, dest: p, delay: i * 0.45 });
        this.tone({ freq: 1500, dur: 0.35, type: 'square', gain: 0.04, dest: p, delay: i * 0.45 });
      }
    };
    ring(); this.phone = setInterval(ring, 2200);
  }
  phoneStop() { if (this.phone) { clearInterval(this.phone); this.phone = null; } }

  // 멀리서 들리는 오르골 (불길한 단조 자장가)
  musicBoxStart(pos) {
    this.musicBoxStop();
    if (!this.ctx) return;
    const p = this.panner(pos.x, pos.z);
    const melody = [659, 622, 659, 622, 659, 494, 587, 523, 440, 0, 330, 392, 440, 494, 0, 0];
    let i = 0;
    this.mbTimer = setInterval(() => {
      const f = melody[i++ % melody.length];
      if (f) { this.tone({ freq: f, dur: 1.1, type: 'triangle', gain: 0.07, dest: p }); this.tone({ freq: f * 2.01, dur: 0.5, type: 'sine', gain: 0.025, dest: p }); }
    }, 420);
  }
  musicBoxStop() { if (this.mbTimer) { clearInterval(this.mbTimer); this.mbTimer = null; } }

  // 짝, 짝 (컨저링의 박수 놀이)
  clap(pos) {
    if (!this.ctx) return;
    const p = this.panner(pos.x, pos.z);
    this.burst({ dur: 0.07, freq: 2200, type: 'highpass', gain: 0.9, q: 0.7, dest: p, attack: 0.001 });
    setTimeout(() => this.burst({ dur: 0.07, freq: 2200, type: 'highpass', gain: 0.8, q: 0.7, dest: p, attack: 0.001 }), 260);
  }

  // 갑자기 터지는 충격음
  jump() {
    this.tone({ freq: 110, to: 35, dur: 0.9, type: 'sawtooth', gain: 0.35 });
    this.burst({ dur: 0.5, freq: 3000, q: 0.25, gain: 0.6 });
    this.tone({ freq: 880, to: 300, dur: 0.6, type: 'square', gain: 0.12 });
  }

  click() { this.burst({ dur: 0.03, freq: 2200, gain: 0.18, q: 1.5 }); }
  pickup() { this.tone({ freq: 660, dur: 0.25, gain: 0.1, type: 'triangle' }); }
  powerDown() { this.tone({ freq: 400, to: 40, dur: 1.2, type: 'sawtooth', gain: 0.18 }); this.burst({ dur: 0.5, freq: 200, type: 'lowpass', gain: 0.3 }); }
  powerUp() { this.tone({ freq: 60, to: 400, dur: 0.6, type: 'sawtooth', gain: 0.1 }); this.click(); }
  sting() { this.tone({ freq: 700, to: 480, dur: 1.4, type: 'sawtooth', gain: 0.1 }); this.tone({ freq: 720, to: 470, dur: 1.4, type: 'sawtooth', gain: 0.08 }); }
  scare() {
    this.tone({ freq: 80, to: 30, dur: 1.2, type: 'sawtooth', gain: 0.4 });
    this.burst({ dur: 0.9, freq: 2800, q: 0.25, gain: 0.7 });
    this.tone({ freq: 1200, to: 250, dur: 0.8, type: 'square', gain: 0.18 });
    this.tone({ freq: 1260, to: 240, dur: 0.8, type: 'square', gain: 0.14 });
  }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 1.1, gain: 0.1, type: 'triangle', delay: i * 0.22 })); }

  // 매 프레임: tension 0..1 (그것과의 거리). 심장박동 + 무전기 잡음
  update(dt, tension) {
    if (!this.ctx) return;
    this.tension += (tension - this.tension) * Math.min(1, dt * 2);
    const t = this.tension;
    this.staticGain.gain.value = Math.pow(t, 1.6) * 0.16 * (0.6 + Math.random() * 0.8);
    this.hbTimer -= dt;
    if (t > 0.1 && this.hbTimer <= 0) {
      this.hbTimer = 1.2 - 0.75 * t;
      const v = 0.12 + 0.5 * t;
      this.tone({ freq: 62, to: 38, dur: 0.16, gain: v });
      this.tone({ freq: 56, to: 36, dur: 0.14, gain: v * 0.75, delay: 0.15 });
    }
  }
}
