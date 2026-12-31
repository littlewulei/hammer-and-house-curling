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
    // Driving chiptune: minor-key arpeggio, pumping bass, noise drums.
    // Sweeping hard adds the hat layer and pushes the tempo.
    const arp = [
      440, 523, 659, 880, 659, 523, 440, 523, 349, 440, 523, 698, 523, 440, 349, 440,
      262, 330, 392, 523, 392, 330, 262, 330, 294, 370, 440, 587, 440, 370, 294, 370,
    ];
    const bass = [110, 87, 65, 73];
    const stepDur = () => 0.135 / (1 + this.intensity * 0.35);
    this.nextNoteAt = this.ctx.currentTime + 0.1;
    const tick = () => {
      while (this.nextNoteAt < this.ctx.currentTime + 0.35) {
        const i = this.step % arp.length;
        const at = this.nextNoteAt;
        this.note(arp[i], at, stepDur() * 0.9, 'square', 0.032 + this.intensity * 0.025);
        if (i % 2 === 0) this.note(bass[Math.floor(i / 8) % 4], at, stepDur() * 1.8, 'triangle', 0.11);
        if (i % 8 === 0 || i % 8 === 4) this.drum(at, 150, 0.12, 0.16); // kick
        if (i % 8 === 4) this.drum(at, 1800, 0.07, 0.05); // snare-ish
        if (this.intensity > 0.45 && i % 2 === 1) this.drum(at, 6000, 0.03, 0.028); // hats when sweeping hard
        this.nextNoteAt += stepDur();
        this.step++;
      }
    };
    tick();
    this.musicTimer = setInterval(tick, 100);
  }

  drum(at, cutoff, dur, vol) {
    if (!this.noiseBuf) this.noiseBuf = this.noiseBuffer();
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = cutoff < 500 ? 'lowpass' : 'highpass';
    filter.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(at);
    src.stop(at + dur + 0.02);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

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
