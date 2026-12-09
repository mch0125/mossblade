// Web Audio 합성 사운드 (외부 파일 없음)
export class GameAudio {
  constructor() { this.ctx = null; this.hbTimer = 0; this.tension = 0; this.creakTimer = 6; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    // 노이즈 버퍼
    const len = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startAmbience();
  }

  startAmbience() {
    const c = this.ctx;
    const g = c.createGain(); g.gain.value = 0.07; g.connect(this.master);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220; lp.connect(g);
    [55, 58.3, 82.4].forEach((f, i) => {
      const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start();
    });
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lg = c.createGain(); lg.gain.value = 90; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    // 바람
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.6;
    const wg = c.createGain(); wg.gain.value = 0.035;
    const l2 = c.createOscillator(); l2.frequency.value = 0.11; const l2g = c.createGain(); l2g.gain.value = 0.02; l2.connect(l2g); l2g.connect(wg.gain); l2.start();
    n.connect(bp); bp.connect(wg); wg.connect(this.master); n.start();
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

  tone({ freq = 440, to = null, dur = 0.3, type = 'sine', gain = 0.15, dest = null }) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(); o.type = type; const g = c.createGain(); const t = c.currentTime;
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
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.5; p.rolloffFactor = 1.4; p.maxDistance = 60;
    if (p.positionX) { p.positionX.value = x; p.positionY.value = 1; p.positionZ.value = z; } else p.setPosition(x, 1, z);
    p.connect(this.master); return p;
  }

  footstep(vol = 0.1, crouch = false) {
    this.burst({ dur: crouch ? 0.07 : 0.11, freq: crouch ? 380 : 520, gain: vol, q: 1.1 });
  }

  enemyStep(pos, muffled) {
    if (!this.ctx) return;
    const p = this.panner(pos.x, pos.z);
    this.burst({ dur: 0.18, freq: muffled ? 140 : 190, gain: 0.55, type: muffled ? 'lowpass' : 'bandpass', q: 0.9, dest: p, attack: 0.01 });
    this.tone({ freq: 70, to: 45, dur: 0.14, gain: muffled ? 0.18 : 0.3, dest: p });
  }

  door(pos, close = false) {
    if (!this.ctx) return;
    const p = pos ? this.panner(pos.x, pos.z) : null;
    if (!close) this.tone({ freq: 180, to: 330, dur: 0.7, type: 'sawtooth', gain: 0.07, dest: p });
    else this.tone({ freq: 300, to: 140, dur: 0.4, type: 'sawtooth', gain: 0.07, dest: p });
    this.burst({ dur: 0.1, freq: 140, type: 'lowpass', gain: 0.25, dest: p });
  }

  key() { this.tone({ freq: 880, dur: 0.5, gain: 0.12, type: 'triangle' }); setTimeout(() => this.tone({ freq: 1320, dur: 0.6, gain: 0.1, type: 'triangle' }), 110); }
  locked() { this.tone({ freq: 120, to: 90, dur: 0.25, type: 'square', gain: 0.07 }); }
  hide() { this.burst({ dur: 0.25, freq: 250, type: 'lowpass', gain: 0.2 }); }
  sting() { this.tone({ freq: 740, to: 520, dur: 1.1, type: 'sawtooth', gain: 0.13 }); this.tone({ freq: 760, to: 500, dur: 1.1, type: 'sawtooth', gain: 0.1 }); this.burst({ dur: 0.6, freq: 1500, gain: 0.15 }); }
  scare() { this.tone({ freq: 90, to: 40, dur: 0.9, type: 'sawtooth', gain: 0.35 }); this.burst({ dur: 0.7, freq: 2500, q: 0.3, gain: 0.5 }); this.tone({ freq: 1100, to: 300, dur: 0.7, type: 'square', gain: 0.12 }); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone({ freq: f, dur: 0.9, gain: 0.1, type: 'triangle' }), i * 220)); }

  // 매 프레임: tension 0..1 (추격자 접근도). 심장박동 + 간헐적 삐걱
  update(dt, tension, listenerPos) {
    if (!this.ctx) return;
    this.tension += (tension - this.tension) * Math.min(1, dt * 2);
    const t = this.tension;
    this.hbTimer -= dt;
    if (t > 0.12 && this.hbTimer <= 0) {
      this.hbTimer = 1.15 - 0.7 * t;
      const v = 0.12 + 0.5 * t;
      this.tone({ freq: 62, to: 38, dur: 0.16, gain: v });
      setTimeout(() => this.tone({ freq: 56, to: 36, dur: 0.14, gain: v * 0.75 }), 150);
    }
    this.creakTimer -= dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 9 + Math.random() * 14;
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 6;
      const p = this.panner(listenerPos.x + Math.cos(a) * r, listenerPos.z + Math.sin(a) * r);
      this.tone({ freq: 200 + Math.random() * 120, to: 90 + Math.random() * 60, dur: 0.9, type: 'sawtooth', gain: 0.05, dest: p });
    }
  }
}
