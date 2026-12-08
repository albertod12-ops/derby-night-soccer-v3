// Synthesized sounds — WebAudio only, no audio files.
export function createAudio() {
  const A = {
    ctx: null,
    muted: false,
    ensure() {
      if (!A.ctx) {
        try {
          A.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
          A.ctx = null;
        }
      }
      if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
      return A.ctx;
    },
    tone(freq, dur, type, vol, slideTo) {
      const ctx = A.ensure();
      if (!ctx || A.muted) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    },
    noise(dur, vol, low) {
      const ctx = A.ensure();
      if (!ctx || A.muted) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = low || 900;
      const g = ctx.createGain();
      g.gain.value = vol || 0.2;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    },
    kick() {
      A.tone(150, 0.09, 'sine', 0.22, 55);
      A.noise(0.05, 0.08, 500);
    },
    pass() {
      A.tone(220, 0.06, 'triangle', 0.1, 160);
    },
    whistle(long) {
      const ctx = A.ensure();
      if (!ctx || A.muted) return;
      const n = long ? 3 : 1;
      for (let i = 0; i < n; i++) {
        setTimeout(() => A.tone(2350, 0.22, 'square', 0.05), i * 260);
      }
    },
    goal() {
      A.noise(1.4, 0.3, 1400);
      A.tone(523, 0.5, 'triangle', 0.12, 784);
      A.tone(659, 0.5, 'triangle', 0.1, 988);
      setTimeout(() => A.whistle(false), 900);
    },
    save() {
      A.noise(0.5, 0.22, 1100);
      A.tone(392, 0.25, 'triangle', 0.1, 330);
    },
    click() {
      A.tone(660, 0.04, 'square', 0.05);
    },
  };
  return A;
}
