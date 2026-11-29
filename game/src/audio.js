// Tumbleworks — a tiny synth sound bank. No audio files anywhere: every
// sound is built from oscillators and filtered noise at play time, so the
// game ships nothing but code. The context is created on the first user
// gesture (unlock) and every method is a silent no-op before that, so
// headless runs and autoplay policies never break the game.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  // Create (or resume) the audio context. Call from any user gesture —
  // the demo buttons and the first pointer press both do this.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.45;
    this.master.connect(this.ctx.destination);
  }

  // A short oscillator note that slides from `from` Hz to `to` Hz.
  tone(from, to, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // A burst of white noise through a low-pass filter — the raw material
  // for cracks, thuds and booms.
  noise(dur, cutoff, vol) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // A stick snapping: a bright, very short noise crack.
  crack() {
    this.noise(0.07, 3200, 0.5);
  }

  // Something heavy landing. `v` is 0..1 from the impact speed.
  thud(v) {
    if (v <= 0.05) return;
    this.tone(120, 45, 0.14, 'sine', 0.35 + 0.55 * v);
    this.noise(0.08, 500, 0.25 * v);
  }

  // A bomb going off: a deep falling tone under a wide noise blast.
  boom() {
    this.tone(160, 28, 0.6, 'sine', 0.9);
    this.noise(0.55, 900, 0.9);
  }

  // A gold star knocked down: two bright notes, a little arpeggio.
  chime() {
    this.tone(880, 880, 0.16, 'sine', 0.4);
    window.setTimeout(() => this.tone(1318, 1318, 0.22, 'sine', 0.35), 70);
  }

  // Silence everything (the M key calls this). The context stays alive,
  // so unmuting is instant.
  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.45;
  }
}
