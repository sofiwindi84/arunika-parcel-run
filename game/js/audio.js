// Procedural WebAudio: engine hum, wind, chimes, splashes. No audio files.
export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.wind = null;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Twin-oscillator propeller engine through a low-pass filter.
    const engGain = ctx.createGain();
    engGain.gain.value = 0.0;
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = "lowpass";
    engFilter.frequency.value = 420;
    const saw = ctx.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.value = 62;
    const square = ctx.createOscillator();
    square.type = "square";
    square.frequency.value = 31;
    const squareGain = ctx.createGain();
    squareGain.gain.value = 0.6;
    saw.connect(engFilter);
    square.connect(squareGain).connect(engFilter);
    engFilter.connect(engGain).connect(this.master);
    saw.start();
    square.start();
    this.engine = { saw, square, engGain, engFilter };

    // Looping filtered noise for wind over the wings.
    const noise = this.noiseSource();
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    noise.connect(windFilter).connect(windGain).connect(this.master);
    noise.start();
    this.wind = { windGain, windFilter };
  }

  noiseSource() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // soften into a rumble
      data[i] = last * 2.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    return src;
  }

  update(throttle, speed, flying) {
    if (!this.ctx || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 0.35 + throttle * 0.85 : 0.12;
    this.engine.saw.frequency.setTargetAtTime(46 + rpm * 88, t, 0.08);
    this.engine.square.frequency.setTargetAtTime(23 + rpm * 44, t, 0.08);
    this.engine.engFilter.frequency.setTargetAtTime(300 + rpm * 900, t, 0.1);
    this.engine.engGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0.012, t, 0.12);
    this.wind.windGain.gain.setTargetAtTime(Math.min(0.14, speed * 0.0011), t, 0.2);
    this.wind.windFilter.frequency.setTargetAtTime(420 + speed * 7, t, 0.2);
  }

  tone(freq, at, dur, gain, type = "sine") {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  chime(perfect) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.35, 0.16);
    this.tone(1318, t + 0.09, 0.45, 0.15);
    if (perfect) this.tone(1760, t + 0.18, 0.6, 0.14);
  }

  refuel() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784].forEach((f, i) => this.tone(f, t + i * 0.1, 0.3, 0.12, "triangle"));
  }

  splash(hard) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = this.noiseSource();
    src.loop = false;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(hard ? 2400 : 1200, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(240, ctx.currentTime + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(hard ? 0.5 : 0.25, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    src.stop(ctx.currentTime + 0.9);
  }

  alarm() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(1180, t, 0.14, 0.07, "square");
    this.tone(1180, t + 0.2, 0.14, 0.07, "square");
  }

  fanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [659, 784, 988, 1319].forEach((f, i) => this.tone(f, t + i * 0.14, 0.55, 0.15, "triangle"));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }
}
