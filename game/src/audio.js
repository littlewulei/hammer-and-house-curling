// Synthesised rink sound with WebAudio — no audio files. A low granite rumble
// while a stone slides, a sharp clack on contact, brush swishes while
// sweeping, and a small chime when an end is scored.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const noise = this.noiseBuffer();
    // Sliding granite: looped brown-ish noise through a low filter.
    this.slideGain = this.loopNoise(noise, 240, 0);
    // Brush on ice: brighter noise, gated by sweeping.
    this.sweepGain = this.loopNoise(noise, 2600, 0);
  }

  noiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brown the noise
      data[i] = last * 3.2;
    }
    return buf;
  }

  loopNoise(buffer, cutoff, gain) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start();
    return g;
  }

  setSlide(speed) {
    if (!this.ctx || !this.slideGain) return;
    const target = this.muted ? 0 : Math.min(0.16, speed * 0.022);
    this.slideGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  setSweep(on) {
    if (!this.ctx || !this.sweepGain) return;
    const target = on && !this.muted ? 0.05 : 0;
    this.sweepGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  clack(impact) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + impact * 220, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.5, 0.1 + impact * 0.09), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  chime(good = true) {
    if (!this.ctx || this.muted) return;
    const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) { this.setSlide(0); this.setSweep(false); }
    return this.muted;
  }
}
