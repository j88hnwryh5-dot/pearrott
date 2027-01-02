// Swimming: water holds you up and slows you down, and pulling your arms through it pushes you along.
// Pure physics, like flight.js. It only ever changes the player's velocity.
import { clamp, smoothstep } from './math.js';

export class Swim {
  constructor(settings, boost = 1) { this.s = settings; this.boost = boost; this.depth = 0; this.under = false; this.entered = 0; this.stroke = 0; this.last = [null, null]; this.level = null; }

  /** level(head) -> height of the water surface where you are, or null on dry land. tall = how far your belly hangs below your eyes. */
  update(dt, tracked, body, level) {
    const s = this.s, v = body.velocity, top = level ? level(body.head) : null, was = this.depth; this.level = top; this.entered = 0; this.stroke = 0;
    this.depth = top === null ? 0 : smoothstep(-0.28, 0.14, top - body.head[1]); this.under = top !== null && body.head[1] < top - 0.02;
    const hands = tracked.hands.map((h, i) => { const now = h ? h.map((q, a) => q - tracked.head[a]) : null, old = this.last[i]; this.last[i] = now; return now && old ? now.map((q, a) => clamp((q - old[a]) / dt, -6, 6)) : null; });
    if (this.depth > 0.25 && was <= 0.25 && v[1] < -0.6) this.entered = Math.min(-v[1] / 5, 1); if (this.depth < 0.02) return false;
    // You float with your eyes just above the surface. Let go of everything deeper down and you drift gently back up.
    const held = body.hands.some(h => h.touching); body.buoyancy = Math.min(this.depth * 3, 1 + s.floatUp);
    // Each hand pushes back against the water, harder the faster it moves. Reaching forward for the next stroke costs you little.
    const c = Math.cos(body.yaw), q = Math.sin(body.yaw); if (!held) hands.forEach((h, i) => {
      if (!h) return; const p = body.hands[i].pos; if (top - p[1] < -0.04) return; const speed = Math.hypot(...h); if (speed < s.slow) return; const look = tracked.look || [0, 0, -1], ahead = h[0] * look[0] + h[1] * look[1] + h[2] * look[2], k = s.pull * (speed - s.slow) * (ahead > 0 ? 1 - 0.8 * ahead / speed : 1) * dt, w = [h[0] * c + h[2] * q, h[1], -h[0] * q + h[2] * c];
      for (let a = 0; a < 3; a++) v[a] -= w[a] * k * (a === 1 && w[1] > 0 ? 0.6 : 1); this.stroke = Math.max(this.stroke, Math.min(speed / 3, 1));
    });
    const drag = Math.exp(-s.drag * this.depth * dt), most = s.topSpeed * this.boost, l = Math.hypot(...v); for (let a = 0; a < 3; a++) v[a] *= drag; if (l * drag > most) { const f = 1 - (1 - most / (l * drag)) * (1 - Math.exp(-8 * dt)); for (let a = 0; a < 3; a++) v[a] *= f; }
    return this.depth > 0.5;
  }
}
