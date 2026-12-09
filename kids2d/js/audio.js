export const MAX_GAIN = 0.35;

export function clampVolume(v) {
  if (!Number.isFinite(v) || v < 0) return 0;
  return Math.min(v, MAX_GAIN);
}

// Web Audio 합성 사운드. 사용자 클릭 이후 start()에서 컨텍스트를 만든다.
export function createAudio() {
  let ctx = null, master = null, volume = 0.25, ambientNodes = null;

  function noiseBuffer(sec) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function tone(freq, dur, type = 'sine', gain = 0.5, slideTo = null) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + dur);
  }
  function burst(dur, gain, freq = 800) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuffer(dur); f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    s.connect(f).connect(g).connect(master); s.start();
  }

  const sounds = {
    step: () => burst(0.08, 0.25, 500),
    swing: () => burst(0.15, 0.3, 2500),
    hit: () => { burst(0.2, 0.4, 1800); tone(500, 0.35, 'triangle', 0.35, 120); },
    respawn: () => tone(70, 0.8, 'sawtooth', 0.15, 45),
    creak: () => tone(140, 0.7, 'sawtooth', 0.12, 90),
    key: () => { tone(880, 0.15, 'triangle', 0.3); setTimeout(() => ctx && tone(1320, 0.25, 'triangle', 0.3), 100); },
    heartbeat: () => { tone(55, 0.12, 'sine', 0.6); setTimeout(() => ctx && tone(50, 0.12, 'sine', 0.5), 160); },
    scare: () => { burst(0.35, 0.8, 3000); tone(90, 0.6, 'sawtooth', 0.5, 40); tone(1500, 0.3, 'square', 0.15, 300); },
    caught: () => { tone(200, 0.9, 'sawtooth', 0.4, 50); burst(0.5, 0.5, 1200); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => ctx && tone(f, 0.4, 'triangle', 0.35), i * 150)),
  };

  return {
    start() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = clampVolume(volume);
        master.connect(ctx.destination);
        // 앰비언스: 낮은 웅웅 소리 + 아주 약한 바람 소리
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = 48; g.gain.value = 0.18;
        o.connect(g).connect(master); o.start();
        const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), wg = ctx.createGain();
        s.buffer = noiseBuffer(3); s.loop = true; f.type = 'lowpass'; f.frequency.value = 300; wg.gain.value = 0.05;
        s.connect(f).connect(wg).connect(master); s.start();
        ambientNodes = [o, s];
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    setVolume(v) { volume = clampVolume(v); if (master) master.gain.value = volume; },
    pause() { if (ctx) ctx.suspend(); },
    resume() { if (ctx) ctx.resume(); },
    play(type) { if (ctx && sounds[type]) sounds[type](); },
  };
}
