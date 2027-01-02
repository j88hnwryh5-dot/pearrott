// Physical pears: they fall, roll, bump each other, and can be pushed, held and thrown.
import { gradient } from './math.js';
const R = 0.07;

export class PearPhysics {
  constructor(solid, spots, settings) {
    this.solid = solid; this.s = settings; this.n = [0, 0, 0];
    this.impacts = []; this.list = spots.map(p => ({ home: p, pos: [...p], vel: [0, 0, 0], spin: [0, 0, 0], heldBy: -1, still: 0 }));
    this.hands = [0, 1].map(() => ({ last: null, speed: [0, 0, 0], held: null, gripped: false }));
  }

  /** hands = [{ pos, grip 0..1, active }] in world space. Returns pears hit this frame, for haptics. */
  step(dt, hands) {
    const bumps = [false, false]; this.impacts = []; dt = Math.min(dt, 1 / 30);
    hands.forEach((h, i) => {
      const m = this.hands[i];
      if (m.last && h.active) for (let a = 0; a < 3; a++) m.speed[a] += ((h.pos[a] - m.last[a]) / dt - m.speed[a]) * 0.35;
      m.last = h.active ? [...h.pos] : null;
      const gripping = h.active && h.grip > (m.gripped ? 0.35 : 0.6);
      if (gripping && !m.gripped) {
        let best = this.s.grabDistance;
        for (const p of this.list) { const d = Math.hypot(...p.pos.map((v, a) => v - h.pos[a])); if (d < best && p.heldBy < 0 && !(p.away > 0)) { best = d; m.held = p; } }
        if (m.held) { m.held.heldBy = i; bumps[i] = true; }
      }
      if (!gripping && m.held) { m.held.vel = m.speed.map(v => v * this.s.throwBoost); m.held.heldBy = -1; m.held.still = 0; m.held.fresh = 0.25; m.held.mine = 3; m.held = null; }
      m.gripped = gripping;
    });
    for (const p of this.list) {
      if (p.away > 0) { p.away -= dt; if (p.carried) continue; } // somebody else has hold of it
      if (p.heldBy >= 0) { p.pos = [...(hands[p.heldBy].grab || hands[p.heldBy].pos)]; p.spin.fill(0); continue; }
      p.fresh = Math.max((p.fresh || 0) - dt, 0);
      hands.forEach((h, i) => { // open hands shove pears
        if (!h.active || p.fresh || Math.abs(p.pos[0] - h.pos[0]) > 0.3 || Math.abs(p.pos[2] - h.pos[2]) > 0.3) return;
        const d = p.pos.map((v, a) => v - h.pos[a]), l = Math.hypot(...d) || 1, gap = l - R - 0.05;
        if (gap > 0) return;
        const n = d.map(v => v / l), v = this.hands[i].speed, rel = (v[0] - p.vel[0]) * n[0] + (v[1] - p.vel[1]) * n[1] + (v[2] - p.vel[2]) * n[2];
        for (let a = 0; a < 3; a++) { p.pos[a] -= n[a] * gap; if (rel > 0) p.vel[a] += n[a] * rel * 1.1; }
        p.still = 0; if (rel > 0.4) bumps[i] = true;
      });
      if (p.still > 0.6) continue; // asleep: costs nothing
      p.vel[1] -= 9.8 * dt;
      const travel = Math.hypot(...p.vel) * dt, steps = Math.min(Math.ceil(travel / 0.05) || 1, 8);
      for (let k = 0; k < steps; k++) {
        for (let a = 0; a < 3; a++) p.pos[a] += (p.vel[a] * dt) / steps;
        const d = this.solid(...p.pos) - R, slow = Math.hypot(...p.vel) < 0.4;
        if (d >= 0) continue;
        const n = gradient(this.solid, ...p.pos, 0.03, this.n), into = p.vel[0] * n[0] + p.vel[1] * n[1] + p.vel[2] * n[2], drag = Math.exp(-(slow && n[1] > 0.7 ? 14 : 1.6) * dt);
        if (into < -1.6) this.impacts.push({ pos: [...p.pos], speed: -into });
        for (let a = 0; a < 3; a++) { p.pos[a] -= n[a] * d; if (into < 0) p.vel[a] -= n[a] * into * (into < -0.7 ? 1.38 : 1); p.vel[a] *= drag; }
        p.spin = [(n[1] * p.vel[2] - n[2] * p.vel[1]) / R, (n[2] * p.vel[0] - n[0] * p.vel[2]) / R, (n[0] * p.vel[1] - n[1] * p.vel[0]) / R];
      }
      p.still = Math.hypot(...p.vel) < 0.12 ? p.still + dt : 0;
      if (p.still > 0.6) { p.vel.fill(0); p.spin.fill(0); }
      if (p.pos[1] < -3) { p.pos = [...p.home]; p.vel.fill(0); }
    }
    // Pears knocking together. Only a pear that is moving can start it, so sleeping ones cost nothing.
    for (let i = 0; i < this.list.length; i++) { const a = this.list[i]; if (a.still > 0.6) continue; for (let j = 0; j < this.list.length; j++) {
      const b = this.list[j]; if (j === i || (j < i && !(b.still > 0.6)) || Math.abs(a.pos[0] - b.pos[0]) > 0.3 || Math.abs(a.pos[2] - b.pos[2]) > 0.3) continue; const d = b.pos.map((v, k) => v - a.pos[k]), l = Math.hypot(...d) || 1;
      if (l >= R * 2 || a.heldBy >= 0 || b.heldBy >= 0) continue;
      const rel = d.reduce((t, v, k) => t + (v / l) * (b.vel[k] - a.vel[k]), 0);
      for (let k = 0; k < 3; k++) { const n = d[k] / l, fix = (R * 2 - l) / 2; a.pos[k] -= n * fix; b.pos[k] += n * fix; if (rel < 0) { a.vel[k] += n * rel * 0.7; b.vel[k] -= n * rel * 0.7; } }
      if (rel < -0.05) a.still = b.still = 0;
    } }
    return bumps;
  }
}
