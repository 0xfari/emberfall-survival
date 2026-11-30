// Every sound in Emberfall is made, not shipped: a few oscillators and
// filtered noise through the Web Audio API. Nothing is loaded from a
// file, so the game stays silent until the player first clicks, and
// the M key mutes it all.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.fireGain = null;
    this.fireSource = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    } catch {
      return false;
    }
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.fireGain) this.fireGain.gain.value = muted ? 0 : 0.05;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
  }

  chop() {
    this.noise(0.08, 0.22, 900);
    this.tone(140, 0.09, 'triangle', 0.14, 70);
  }

  pickup() {
    this.tone(660, 0.09, 'sine', 0.1, 990);
  }

  eat() {
    this.tone(300, 0.12, 'sine', 0.12, 180);
    this.noise(0.1, 0.08, 600);
  }

  hurt() {
    this.tone(220, 0.25, 'sawtooth', 0.1, 90);
  }

  wolfDown() {
    this.tone(180, 0.4, 'sawtooth', 0.1, 50);
    this.noise(0.25, 0.1, 500);
  }

  growl() {
    this.tone(85, 0.7, 'sawtooth', 0.07, 60);
  }

  build() {
    this.noise(0.18, 0.16, 700);
    this.tone(220, 0.15, 'triangle', 0.1, 330);
  }

  craft() {
    this.tone(520, 0.12, 'sine', 0.1, 780);
  }

  cook() {
    this.noise(0.3, 0.1, 2400);
  }

  sting() {
    this.tone(196, 0.9, 'sine', 0.09, 185);
    this.tone(294, 0.9, 'sine', 0.06, 277);
  }

  victory() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.35, 'triangle', 0.12), i * 140);
    });
  }

  // The fire's crackle follows the nearest campfire: close is loud.
  updateFire(distance) {
    if (!this.ctx) return;
    if (!this.fireSource) {
      const len = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.fireSource = this.ctx.createBufferSource();
      this.fireSource.buffer = buffer;
      this.fireSource.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      this.fireGain = this.ctx.createGain();
      this.fireGain.gain.value = 0;
      this.fireSource.connect(filter).connect(this.fireGain).connect(this.ctx.destination);
      this.fireSource.start();
    }
    const target = this.muted ? 0 : Math.max(0, 0.06 * (1 - distance / 420));
    this.fireGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
  }
}
