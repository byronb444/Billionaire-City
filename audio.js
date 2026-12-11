// Procedural audio: engine, horn, UI, cash, city ambience and a soft music bed.
export class Audio {
  constructor() { this.ctx = null; this.music = true; this.sfx = true; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(ctx.destination);
    // engine
    this.engOsc = ctx.createOscillator(); this.engOsc.type = 'sawtooth';
    this.engOsc2 = ctx.createOscillator(); this.engOsc2.type = 'square';
    this.engFilt = ctx.createBiquadFilter(); this.engFilt.type = 'lowpass'; this.engFilt.frequency.value = 400;
    this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
    this.engOsc.connect(this.engFilt); this.engOsc2.connect(this.engFilt); this.engFilt.connect(this.engGain); this.engGain.connect(this.master);
    this.engOsc.start(); this.engOsc2.start();
    // ambience: filtered noise
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true;
    const nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700;
    this.ambGain = ctx.createGain(); this.ambGain.gain.value = 0.12;
    n.connect(nf); nf.connect(this.ambGain); this.ambGain.connect(this.master); n.start();
    // music bed
    this.musicGain = ctx.createGain(); this.musicGain.gain.value = this.music ? 0.05 : 0; this.musicGain.connect(this.master);
    this.scheduleMusic();
  }
  scheduleMusic() {
    const ctx = this.ctx;
    const chords = [[261.6, 329.6, 392, 493.9], [220, 277.2, 329.6, 415.3], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 370]];
    let t = ctx.currentTime + 0.1, i = 0;
    const loop = () => {
      while (t < ctx.currentTime + 4) {
        const ch = chords[i++ % chords.length];
        for (const f of ch) {
          const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
          o.type = 'triangle'; o.frequency.value = f / 2; fl.type = 'lowpass'; fl.frequency.value = 900;
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 3.9);
          o.connect(fl); fl.connect(g); g.connect(this.musicGain); o.start(t); o.stop(t + 4);
        }
        t += 4;
      }
      setTimeout(loop, 1500);
    };
    loop();
  }
  setMusic(on) { this.music = on; if (this.musicGain) this.musicGain.gain.value = on ? 0.05 : 0; }
  setSfx(on) { this.sfx = on; if (this.master) this.master.gain.value = on ? 0.7 : 0.0; if (on && this.musicGain) this.musicGain.gain.value = this.music ? 0.05 : 0; }
  engine(on, rpm, throttle, loud = 1, ev = false) {
    if (!this.ctx) return;
    const f = ev ? 220 + rpm * 900 : 38 + rpm * 160 + throttle * 12;
    this.engOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.08);
    this.engOsc2.frequency.setTargetAtTime(f * 0.5, this.ctx.currentTime, 0.08);
    this.engFilt.frequency.setTargetAtTime(300 + rpm * 1400 + throttle * 300, this.ctx.currentTime, 0.1);
    this.engGain.gain.setTargetAtTime(on ? (ev ? 0.012 + throttle * 0.012 : (0.05 + throttle * 0.05) * loud) : 0, this.ctx.currentTime, 0.12);
  }
  tone(freq, dur = 0.12, type = 'sine', vol = 0.2, when = 0) {
    if (!this.ctx || !this.sfx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  click() { this.tone(880, 0.05, 'triangle', 0.12); }
  cash() { this.tone(1318, 0.12, 'sine', 0.18); this.tone(1760, 0.25, 'sine', 0.15, 0.08); }
  level() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.18, i * 0.1)); }
  horn(dist = 0) { const v = Math.max(0.02, 0.2 - dist * 0.004); this.tone(392, 0.4, 'square', v * 0.5); this.tone(494, 0.4, 'square', v * 0.4); }
  crash(sp) { if (!this.ctx) return; const v = Math.min(0.4, sp / 60); this.tone(80, 0.3, 'sawtooth', v); this.tone(140, 0.2, 'square', v * 0.6); }
  siren(vol) {
    if (!this.ctx) return;
    if (!this.sir) {
      if (vol <= 0) return;
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = 980; f.type = 'lowpass'; f.frequency.value = 2400; g.gain.value = 0;
      l.type = 'triangle'; l.frequency.value = 0.42; lg.gain.value = 360; l.connect(lg).connect(o.frequency);
      o.connect(f).connect(g).connect(this.master); o.start(); l.start(); this.sir = { o, g, l };
    }
    this.sir.g.gain.setTargetAtTime(Math.max(0, vol) * 0.05, this.ctx.currentTime, 0.15);
  }
  error() { this.tone(220, 0.15, 'square', 0.1); }
}
