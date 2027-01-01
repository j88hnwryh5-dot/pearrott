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
  burst({ type = 'lowpass', from, to, q = 0.8, level, attack = 0.004, length, pan = 0 }) {
    const c = this.context, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack); g.gain.setTargetAtTime(0, t + attack, length * 0.3); p.pan.value = pan;
    s.connect(f); f.connect(g); g.connect(p); p.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + attack + length * 2);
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
