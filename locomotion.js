// Arm-powered movement. Pure physics: it only knows distances, not graphics.
// Press a hand on any surface and the world holds it still, so your BODY moves
// the opposite way. Let go while moving fast and you keep that speed.
import { gradient, clamp } from './math.js';

export class Locomotion {
  constructor(solid, settings, boost = 1) {
    this.solid = solid; this.s = settings; this.boost = boost; // boost: how much further you go than your hands do
    this.rig = [0, 0, 0]; this.yaw = 0;
    this.velocity = [0, 0, 0]; this.grounded = false; this.airTime = 0;
    this.hands = [0, 1].map(() => ({ pos: [0, 0, 0], target: [0, 0, 0], touching: false, impact: 0, active: false, normal: [0, 1, 0] }));
    this.flight = null; // optional: see flight.js
    this.swim = null; this.waterAt = null; this.buoyancy = 0; // optional: see swim.js. waterAt(head) -> height of the surface, or null
    this.arms = 1; this.tallArms = false; this.float = false; this.ghost = false; this.thrust = 13; this.topSpeed = 6; this.clearAt = null; this.still = false; // changed by mods.js
    this.carry = null; // speed along the surface while a hand is planted
    this.head = [0, 0, 0]; this.samples = []; this.n = [0, 0, 0];
  }

  /** Real-world tracking space -> game world. */
  toWorld(p, out = [0, 0, 0]) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    out[0] = this.rig[0] + p[0] * c + p[2] * s; out[1] = this.rig[1] + p[1]; out[2] = this.rig[2] - p[0] * s + p[2] * c;
    return out;
  }

  /** Puts the player's head at a world position. */
  teleport(head, yaw, trackedHead) {
    this.yaw = yaw; this.rig = [0, 0, 0];
    const h = this.toWorld(trackedHead); this.rig = head.map((v, i) => v - h[i]);
    this.velocity.fill(0); this.samples.length = 0; this.head = [...head];
    for (const h of this.hands) h.active = false;
    if (this.flight) this.flight.reset();
  }

  /** Turns around the player's head rather than the play-space centre. */
  turn(angle, trackedHead, smooth = false) {
    const before = this.toWorld(trackedHead); this.yaw += angle; const after = this.toWorld(trackedHead);
    for (let a = 0; a < 3; a++) this.rig[a] += before[a] - after[a];
    if (!smooth) { for (const h of this.hands) h.active = false; return; }
    const c = Math.cos(angle), s = Math.sin(angle), o = before; for (const h of this.hands) for (const p of [h.pos, h.target]) { const x = p[0] - o[0], z = p[2] - o[2]; p[0] = o[0] + x * c + z * s; p[2] = o[2] - x * s + z * c; } // planted hands swing round with you
  }

  /** Slides a hand from a to b, stopping at the first surface. Returns true on contact. */
  castHand(a, b, out, normal) {
    const r = this.s.handRadius, f = this.solid;
    let x = a[0], y = a[1], z = a[2], d = f(x, y, z) - r;
    if (d < -0.004) { gradient(f, x, y, z, 0.02, this.n); x -= this.n[0] * d; y -= this.n[1] * d; z -= this.n[2] * d; }
    let dx = b[0] - x, dy = b[1] - y, dz = b[2] - z; const length = Math.hypot(dx, dy, dz);
    if (length < 1e-7) { out[0] = x; out[1] = y; out[2] = z; return false; }
    dx /= length; dy /= length; dz /= length;
    let t = 0;
    for (let i = 0; i < 48 && t < length; i++) {
      d = f(x + dx * t, y + dy * t, z + dz * t) - r;
      const next = Math.min(t + Math.max(d * 0.7, 0.012), length);
      if (f(x + dx * next, y + dy * next, z + dz * next) - r < -0.0015) {
        let lo = t, hi = next;
        for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; f(x + dx * m, y + dy * m, z + dz * m) - r < 0 ? (hi = m) : (lo = m); }
        x += dx * lo; y += dy * lo; z += dz * lo;
        gradient(f, x, y, z, 0.03, normal);
        const rest = length - lo, into = dx * normal[0] + dy * normal[1] + dz * normal[2], k = rest * this.s.slip;
        out[0] = x + (dx - normal[0] * into) * k; out[1] = y + (dy - normal[1] * into) * k; out[2] = z + (dz - normal[2] * into) * k;
        return true;
      }
      t = next;
    }
    out[0] = b[0]; out[1] = b[1]; out[2] = b[2];
    return false;
  }

  /** Moves the whole player, pushing the head and body out of anything solid. */
  moveBody(dx, dy, dz, head, dt, held) {
    const s = this.s, steps = Math.min(Math.ceil(Math.hypot(dx, dy, dz) / 0.09) || 1, 12), n = this.n;
    for (let i = 0; i < steps; i++) {
      head[0] += dx / steps; head[1] += dy / steps; head[2] += dz / steps;
      for (let pass = 0; pass < 3; pass++) {
        let clear = true;
        for (let part = 0; part < 2; part++) {
          const y = head[1] - (part ? s.bodyDrop : 0), r = part ? s.bodyRadius : s.headRadius, d = this.solid(head[0], y, head[2]) - r;
          if (d >= 0) continue;
          clear = false; gradient(this.solid, head[0], y, head[2], 0.05, n);
          if (n[1] > 0.7 && !held && this.velocity[1] <= 0) { // walkable ground: ride over it without losing or gaining speed
            head[1] -= d / n[1]; this.velocity[1] = 0; this.grounded = true; if (Math.hypot(this.velocity[0], this.velocity[2]) < 0.05) this.velocity.fill(0); continue;
          }
          for (let a = 0; a < 3; a++) head[a] -= n[a] * d;
          const into = this.velocity[0] * n[0] + this.velocity[1] * n[1] + this.velocity[2] * n[2];
          if (into < 0) for (let a = 0; a < 3; a++) this.velocity[a] -= n[a] * into;
          if (n[1] > 0.55) this.grounded = true;
        }
        if (clear) break;
      }
    }
    if (this.grounded && !held) { const k = Math.exp(-s.bodyFriction * dt); this.velocity[0] *= k; this.velocity[2] *= k; }
  }

  /**
   * One frame. tracked = { head:[x,y,z], hands:[[x,y,z]|null, ...] } in tracking space.
   */
  step(dt, tracked) {
    const s = this.s, start = [...this.rig]; dt = clamp(dt, 0.001, 1 / 30);
    this.buoyancy = 0; const wet = this.swim && !this.ghost && this.swim.update(dt, tracked, this, this.waterAt);
    if (this.float) this.jets(dt, tracked); else if (this.flight) { if (wet) this.flight.reset(); else this.flight.update(dt, tracked, this); }
    if (this.dropWant !== undefined) { const gap = this.dropWant - s.bodyDrop; if (gap < 0 || this.solid(this.head[0], this.head[1] + 0.3, this.head[2]) > 0.06) { const by = clamp(gap, -2.2 * dt, 2.4 * dt); s.bodyDrop += by; if (by > 0) { this.rig[1] += by; this.head[1] += by; start[1] += by; } } } // monsters stand taller
    if (this.still) { this.velocity.fill(0); this.drift(dt, tracked); this.stuck = false; if (this.settle) this.stand(dt); return; } // held in place: before a hunt, or during a meeting
    if (this.ghost) { this.drift(dt, tracked); return; } if (this.stuck) this.backOut(tracked.head);
    this.velocity[1] -= this.float ? 0 : s.gravity * (this.flight ? this.flight.weight : 1) * (1 - this.buoyancy) * dt;
    const held = this.hands.some(h => h.touching), pre = held ? [0, 0, 0] : [...this.velocity]; // pre: speed already applied this frame
    if (held) this.rig[1] -= 2 * s.gravity * dt * dt; // hanging: just enough weight to keep hands pressed
    else for (let a = 0; a < 3; a++) this.rig[a] += this.velocity[a] * dt;

    // 1. Where do the real hands want to be, and what stops them?
    const head = this.toWorld(tracked.head), push = [0, 0, 0], tmp = [0, 0, 0], extra = [0, 0, 0]; let contacts = 0;
    this.hands.forEach((h, i) => {
      const t = tracked.hands[i], was = h.touching; h.impact = 0;
      if (!t) { h.active = h.touching = false; return; }
      this.reach(h, t, head);
      if (!h.active) { this.castHand(head, h.target, h.pos, h.normal); h.active = true; h.touching = false; return; }
      h.touching = this.castHand(h.pos, h.target, tmp, h.normal);
      if (h.touching) {
        contacts++; const p = tmp.map((v, a) => v - h.target[a]), n = h.normal, out = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
        // Only movement ALONG the surface is boosted, so hands stay firmly planted.
        for (let a = 0; a < 3; a++) { push[a] += p[a]; extra[a] += (p[a] - n[a] * out) * (this.boost - 1); }
        if (!was) h.impact = Math.hypot(h.target[0] - h.pos[0], h.target[1] - h.pos[1], h.target[2] - h.pos[2]) / dt;
      }
    });
    if (contacts === 2) for (let a = 0; a < 3; a++) { push[a] /= 2; extra[a] /= 2; }

    if (contacts) { // ease into the new speed over a few frames instead of stopping dead when a hand lands
      const n = [0, 0, 0]; for (const h of this.hands) if (h.touching) for (let a = 0; a < 3; a++) n[a] += h.normal[a]; const l = Math.hypot(...n) || 1; for (let a = 0; a < 3; a++) n[a] /= l;
      const along = v => { const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2]; return v.map((q, a) => q - n[a] * d); }, want = along(push.map((v, a) => (v + extra[a]) / dt + pre[a])), k = 1 - Math.exp(-s.planting * dt);
      if (!this.carry) this.carry = along(this.velocity); this.carry = along(this.carry).map((v, a) => v + (want[a] - v) * k);
      for (let a = 0; a < 3; a++) extra[a] += (this.carry[a] - want[a]) * dt;
    } else { this.carry = null; if (held) for (let a = 0; a < 3; a++) extra[a] = this.velocity[a] * dt; } // just let go: carry straight on, with no frozen frame
    for (const h of this.hands) if (h.touching) for (let a = 0; a < 3; a++) h.pos[a] += extra[a]; // the planted hand glides along with you

    // 2. Blocked hands push the body, and the body collides with the world.
    this.grounded = false;
    const wanted = [...head], from = this.head, delta = head.map((v, a) => v + push[a] + extra[a] - from[a]), moved = [...from];
    if (Math.hypot(...delta) > 1.5) { moved[0] = head[0]; moved[1] = head[1]; moved[2] = head[2]; delta.fill(0); }
    this.moveBody(delta[0], delta[1], delta[2], moved, dt, contacts > 0);
    for (let a = 0; a < 3; a++) this.rig[a] += moved[a] - wanted[a];
    this.head = moved;

    // 3. Settle the visible hands against the surface from the new position.
    this.hands.forEach((h, i) => {
      if (!h.active) return;
      this.reach(h, tracked.hands[i], moved);
      const hit = this.castHand(h.pos, h.target, tmp, h.normal);
      for (let a = 0; a < 3; a++) h.pos[a] = tmp[a];
      h.touching = h.touching || hit;
      const gap = Math.hypot(h.target[0] - h.pos[0], h.target[1] - h.pos[1], h.target[2] - h.pos[2]);
      if (gap > 0.6 && this.solid(...h.target) > s.handRadius) { h.pos = [...h.target]; h.touching = false; } // free a snagged hand
    });

    // 4. Remember recent speed; that is what launches you when you let go.
    this.samples.push(this.rig.map((v, a) => { const along = this.carry ? this.carry[a] * dt : 0; return (v - start[a] - along + along / this.boost) / dt; }));
    if (this.samples.length > s.velocitySamples) this.samples.shift();
    if (contacts) {
      const avg = [0, 1, 2].map(a => this.samples.reduce((t, v) => t + v[a], 0) / this.samples.length), speed = Math.hypot(...avg);
      const k = speed > s.launchThreshold ? this.boost * Math.min(s.jumpMultiplier, s.maxJumpSpeed / speed) : 0;
      this.velocity = avg.map(v => v * k);
    }
    this.airTime = contacts || this.grounded ? 0 : this.airTime + dt;
  }

  // ---- Only used by the mod menu ----
  /** No weight: squeezing pushes you the way that wing points. tracked.push = [[x, y, z] * squeeze, ...] in the world. */
  jets(dt, tracked) {
    const v = this.velocity, k = Math.exp(-((tracked.push || []).some(Boolean) ? 1.6 : 3.5) * dt); if (this.flight) this.flight.reset(); for (const p of tracked.push || []) if (p) for (let a = 0; a < 3; a++) v[a] += p[a] * this.thrust * dt; for (let a = 0; a < 3; a++) v[a] *= k; const l = Math.hypot(...v); if (l > this.topSpeed) for (let a = 0; a < 3; a++) v[a] *= this.topSpeed / l;
  }
  /** Held in place, but still standing ON the floor: bending down or sitting does not push you into it. */
  stand(dt) {
    const s = this.s; for (let i = 0; i < 4; i++) { const gap = this.solid(this.head[0], this.head[1] - s.bodyDrop, this.head[2]) - s.bodyRadius; if (Math.abs(gap) < 0.004) return; const by = gap < 0 ? -gap : -Math.min(gap, 1.5 * dt); this.rig[1] += by; this.head[1] += by; for (const h of this.hands) { h.pos[1] += by; h.target[1] += by; } if (gap > 0) return; }
  }
  /** Moves you with nothing solid, and remembers the last place you would fit. */
  drift(dt, tracked) {
    for (let a = 0; a < 3; a++) this.rig[a] += this.velocity[a] * dt; this.head = this.toWorld(tracked.head); this.stuck = true; this.grounded = false; this.airTime = 0; this.carry = null; this.samples.length = 0;
    this.hands.forEach((h, i) => { const t = tracked.hands[i]; h.touching = false; h.impact = 0; h.active = !!t; if (t) { this.reach(h, t, this.head); h.pos = [...h.target]; } }); if (this.fits(this.head)) this.clearAt = [...this.head];
  }
  fits(p) { return this.solid(p[0], p[1], p[2]) > this.s.headRadius - 0.05 && this.solid(p[0], p[1] - this.s.bodyDrop, p[2]) > this.s.bodyRadius - 0.05; }
  /** Walls are solid again. If you are inside one, you go back to the last open place. */
  backOut(trackedHead) { this.stuck = false; const h = this.toWorld(trackedHead); if (!this.fits(h) && this.clearAt) this.teleport(this.clearAt, this.yaw, trackedHead); else for (const q of this.hands) q.active = false; }

  reach(h, tracked, head) {
    const t = this.toWorld(tracked, h.target), cy = head[1] - 0.2; if (this.arms !== 1) { t[0] = head[0] + (t[0] - head[0]) * this.arms; t[1] = cy + (t[1] - cy) * (this.tallArms && t[1] < cy ? (this.s.bodyDrop + 0.02) / 0.32 : this.arms); /* however tall you are, the floor is as easy to reach as it is for a bird */ t[2] = head[2] + (t[2] - head[2]) * this.arms; } const dx = t[0] - head[0], dy = t[1] - cy, dz = t[2] - head[2], l = Math.hypot(dx, dy, dz);
    const most = this.s.maxArmLength * this.arms * (this.tallArms ? 1.2 : 1); if (l > most) { const k = most / l; t[0] = head[0] + dx * k; t[1] = cy + dy * k; t[2] = head[2] + dz * k; }
  }
}
