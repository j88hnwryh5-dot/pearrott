// All sound is synthesised here from filtered noise, so there are no audio files to
// download and nothing with someone else's copyright. Starts when you press Enter VR.
import { clamp, makeRandom } from './math.js';

export class Sound {
  constructor(context, volume) {
    const c = (this.context = context), rnd = makeRandom(21), n = c.sampleRate * 3, buffer = c.createBuffer(1, n, c.sampleRate), d = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
    const blend = Math.floor(c.sampleRate * 0.1); for (let i = 0; i < blend; i++) { const t = i / blend; d[i] = d[i] * Math.sqrt(t) + d[n - blend + i] * Math.sqrt(1 - t); } // hides the loop join
    this.noise = buffer; this.loopEnd = (n - blend) / c.sampleRate;
    const limiter = c.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 8; limiter.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = volume; this.master.connect(limiter);

    this.wind = this.bed('lowpass', 320, 0.7, 0.1); this.gust = this.bed('bandpass', 620, 3.5, 0.02); // night wind in the hollow
    this.rush = this.bed('bandpass', 700, 0.6, 0);                                                      // air over your wings
    this.drone = c.createGain(); this.drone.gain.value = 0.035; this.drone.connect(this.master);        // barely-there unease
    for (const f of [48, 50.6, 72.3]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = f > 60 ? 0.35 : 1; o.connect(g); g.connect(this.drone); o.start(); }
    this.flapReady = true; this.time = 0;
  }

  bed(type, frequency, q, level) {
    const c = this.context, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; s.loopEnd = this.loopEnd; f.type = type; f.frequency.value = frequency; f.Q.value = q; g.gain.value = level;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); return { f, g };
  }

  /** A short burst of filtered noise: every touch, flap and grab is one of these. */
  burst({ type = 'lowpass', from, to, q = 0.8, level, attack = 0.004, length, pan = 0, at = null }) {
    const c = this.context, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = at ? this.place(at) : c.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, length * 0.3); if (!at) p.pan.value = pan;
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + attack + length * 2);
  }

  /** Makes a sound come from a point in the world. */
  place(at) { const p = this.context.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 1.1; this.move(p, at); return p; }
  move(p, at) { if (p.positionX) { p.positionX.value = at[0]; p.positionY.value = at[1]; p.positionZ.value = at[2]; } else p.setPosition(...at); }
  listen(at, forward, up) {
    const l = this.context.listener; this.move(l, at);
    if (l.forwardX) { l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z; } else l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
  }
  tone({ type = 'sine', from, to = from, level, attack = 0.01, length, at = null, delay = 0, cutoff = 0 }) {
    const c = this.context, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, length * 0.35); let end = o;
    if (cutoff) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); end = f; } end.connect(g); if (at) { const p = this.place(at); g.connect(p); p.connect(this.master); } else g.connect(this.master); o.start(t); o.stop(t + attack + length * 2);
  }
  step(at) { this.burst({ from: 420, to: 80, level: 5, length: 0.11, at }); if (Math.random() < 0.3) this.burst({ type: 'bandpass', from: 620, to: 330, q: 14, level: 14, attack: 0.05, length: 0.3, at }); }
  growl(at, level = 1) { for (const f of [71, 74.5, 107]) this.tone({ type: 'sawtooth', from: f, to: f * 0.55, level: 0.5 * level, attack: 0.12, length: 1.3, at, cutoff: 520 }); this.burst({ type: 'bandpass', from: 500, to: 180, q: 1.2, level: 4 * level, attack: 0.15, length: 1.1, at }); }
  roar() { for (const f of [58, 61, 92, 139]) this.tone({ type: 'sawtooth', from: f * 1.5, to: f * 0.6, level: 0.2, attack: 0.03, length: 1, cutoff: 900 }); this.burst({ type: 'bandpass', from: 1300, to: 260, q: 0.8, level: 1.6, attack: 0.02, length: 0.8 }); }
  chime(n) { [0, 4, 7, 12].forEach((k, i) => this.tone({ from: 392 * Math.pow(2, (n * 2 + k) / 12), level: 0.16, length: 0.5, delay: i * 0.085 })); }
  victory() { [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => this.tone({ from: 262 * Math.pow(2, k / 12), level: 0.13, attack: 0.05, length: 1.6, delay: i * 0.16 })); }

  /** Heartbeat quickens with danger; the hunter's rattling breath follows it around. */
  dread(dt, danger, at) {
    if (!this.breath) { const b = this.bed('bandpass', 260, 2.2, 0), p = this.place(at || [0, 0, 0]); b.g.disconnect(); b.g.connect(p); p.connect(this.master); this.breath = { ...b, p }; this.beat = 1; }
    if (at) this.move(this.breath.p, at); this.breath.g.gain.setTargetAtTime(at ? 0.9 * (0.55 + 0.45 * Math.sin(this.time * 2.6)) : 0, this.context.currentTime, 0.12);
    if (danger > 0.12 && (this.beat -= dt) <= 0) { this.beat = 1.15 - danger * 0.65; for (const d of [0, 0.17]) this.tone({ from: 62, to: 40, level: 0.15 + danger * 0.5, length: 0.13, delay: d }); }
  }

  touch(side, strength) { const k = clamp(strength / 4, 0.12, 1); this.burst({ from: 260 + k * 500, to: 70, level: 4.5 * k, length: 0.1 + k * 0.07, pan: side * 0.55 }); }
  grab(side) { this.burst({ type: 'bandpass', from: 900, to: 420, q: 1.2, level: 6, length: 0.12, pan: side * 0.5 }); }

  /** Call every frame with the player's motion. */
  update(dt, { velocity, glide, flap, airborne }) {
    this.time += dt; const c = this.context, now = c.currentTime, speed = Math.hypot(...velocity), t = this.time;
    const air = airborne ? clamp((speed - 1) / 6, 0, 1) : 0, ease = (param, value, slow = 0.12) => param.setTargetAtTime(value, now, slow);
    ease(this.rush.g.gain, air * 0.34 + glide * 0.05); ease(this.rush.f.frequency, 380 + air * 1100);
    ease(this.gust.g.gain, 0.012 + 0.022 * Math.max(0, Math.sin(t * 0.31) + Math.sin(t * 0.137 + 2)), 0.5); ease(this.gust.f.frequency, 560 + 190 * Math.sin(t * 0.21), 0.5);
    if (flap > 0.55 && this.flapReady) { this.flapReady = false; this.burst({ type: 'bandpass', from: 820, to: 190, q: 0.7, level: clamp(1.9 * flap, 1, 3.2), attack: 0.06, length: 0.34 }); }
    if (flap < 0.15) this.flapReady = true;
  }
}
