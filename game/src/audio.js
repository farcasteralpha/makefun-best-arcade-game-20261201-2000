// NOVA BLOOM — every sound is synthesised with WebAudio, so the game
// ships no audio files and plays the same offline. The context is built
// lazily on the first user gesture (browsers demand that).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastShotAt = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.32;
    this.master.connect(this.ctx.destination);
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.02);
    }
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  shoot() {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastShotAt < 45) return; // keep rapid fire from clipping
    this.lastShotAt = now;
    this.tone(880, 0.07, 'square', 0.10, 420);
  }

  boom(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1600);
    this.tone(big ? 120 : 180, big ? 0.4 : 0.2, 'sine', 0.35, 40);
  }

  hit() {
    this.noise(0.25, 0.4, 700);
    this.tone(220, 0.3, 'sawtooth', 0.25, 55);
  }

  graze() {
    this.tone(1560, 0.05, 'sine', 0.12, 1900);
  }

  dash() {
    this.noise(0.14, 0.18, 3200);
    this.tone(300, 0.14, 'sine', 0.14, 900);
  }

  power() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      window.setTimeout(() => this.tone(freq, 0.12, 'triangle', 0.2), i * 55);
    });
  }

  wave() {
    this.tone(392, 0.16, 'triangle', 0.22);
    window.setTimeout(() => this.tone(587, 0.22, 'triangle', 0.22), 130);
  }

  bossWarn() {
    this.tone(98, 0.5, 'sawtooth', 0.3, 65);
    window.setTimeout(() => this.tone(98, 0.5, 'sawtooth', 0.3, 65), 420);
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((freq, i) => {
      window.setTimeout(() => this.tone(freq, 0.34, 'triangle', 0.24), i * 190);
    });
  }
}
