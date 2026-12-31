// Synthesised rink sound with WebAudio — no audio files. A low granite rumble
// while a stone slides, a sharp clack on contact, brush swishes while
// sweeping, and a small chime when an end is scored.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
    this.master = null;
    this.musicTimer = null;
    this.step = 0;
    this.nextNoteAt = 0;
    this.intensity = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    const noise = this.noiseBuffer();
    this.startMusic();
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
    src.connect(filter).connect(g).connect(this.master);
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
    osc.connect(g).connect(this.master);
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
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  toggleMute() {
    this.ensure();
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    return this.muted;
  }

  // A little 8-bit rink tune: square-wave lead over a triangle bass,
  // scheduled a few notes ahead so it loops without gaps.
  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    const lead = [
      523, 0, 659, 784, 0, 659, 523, 0, 587, 0, 659, 587, 523, 0, 0, 0,
      440, 0, 523, 659, 0, 523, 440, 0, 392, 0, 494, 587, 523, 0, 0, 0,
      523, 0, 659, 784, 880, 0, 784, 659, 698, 0, 659, 587, 659, 0, 0, 0,
      587, 0, 523, 494, 523, 0, 392, 0, 440, 0, 494, 0, 523, 0, 0, 0,
    ];
    const bass = [131, 196, 131, 196, 147, 220, 147, 220, 110, 165, 110, 165, 98, 147, 98, 147];
    const stepDur = () => 0.21 / (1 + this.intensity * 0.45); // music pushes harder as you sweep
    this.nextNoteAt = this.ctx.currentTime + 0.1;
    const tick = () => {
      while (this.nextNoteAt < this.ctx.currentTime + 0.35) {
        const i = this.step % lead.length;
        if (lead[i]) this.note(lead[i], this.nextNoteAt, stepDur() * 0.92, 'square', 0.045 + this.intensity * 0.03);
        if (i % 4 === 0) this.note(bass[(i / 4) % bass.length], this.nextNoteAt, stepDur() * 3.6, 'triangle', 0.09);
        this.nextNoteAt += stepDur();
        this.step++;
      }
    };
    tick();
    this.musicTimer = setInterval(tick, 120);
  }

  setIntensity(v) {
    this.intensity = Math.max(0, Math.min(1, v || 0));
  }

  cheer() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [659, 784, 988, 1319].forEach((freq, i) => {
      this.note(freq, t + i * 0.07, 0.22, 'square', 0.06);
    });
  }

  note(freq, at, dur, type, vol) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(g).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }
}
