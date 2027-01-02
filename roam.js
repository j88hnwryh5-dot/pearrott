// Draws the computer-run monsters. The first one has a body of its own (hunterbody.js); the others borrow the bodies
// players can wear (beasts.js), moved by the brain in hunter.js instead of by somebody's real head and hands.
import { HunterBody } from './hunterbody.js';
import { makeBeast, bodyReady, toolTip } from './beasts.js';
import { worldMaterial } from './materials.js';
import { clamp } from './math.js';

/** One of the newer monsters, walking about by itself. */
export class Roamer {
  constructor(scene, kind) {
    this.kind = kind; this.beast = makeBeast(scene, kind); this.group = this.beast.group; this.close = worldMaterial({ light: { value: 2.6 } }); this.close.transparent = true; this.close.fog = false; this.fade = 1; this.time = 0; this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.v = new THREE.Vector3();
    this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], mouth: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0.1, visible: true })) };
  }
  /** h = the brain, player = where you are, both in the area's own coordinates. */
  update(dt, h, player) {
    this.time += h.frozen ? 0 : dt; const p = this.pose, T = this.time, shown = h.state !== 'buried'; this.fade += ((h.gone ? 0.03 : 1) - this.fade) * (1 - Math.exp(-3.5 * dt)); if (!shown) { this.group.visible = false; return; }
    const hunt = h.state === 'hunt', s = Math.sin(h.yaw), c = Math.cos(h.yaw), E = h.head, look = (hunt || h.sees) && player ? player : null, scan = h.yaw + (h.frozen ? 0 : Math.sin(T * 0.7) * 0.7), dx = look ? look[0] - E[0] : -Math.sin(scan), dy = look ? look[1] - E[1] : -0.25, dz = look ? look[2] - E[2] : -Math.cos(scan);
    p.head = [...E]; p.still = h.frozen; p.velocity = [h.vel[0], 0, h.vel[1]]; this.q.setFromEuler(this.e.set(clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.8, 0.8), Math.atan2(-dx, -dz), h.stun > 0 ? Math.sin(h.stun * 9) * 0.5 : 0)); p.headQuat.slerp(this.q, h.frozen ? 0 : 1 - Math.exp(-8 * dt));
    const fury = h.fury, want = fury > 0 ? 1 : hunt ? 0.45 + Math.sin(T * 8) * 0.12 : Math.max(0, Math.sin(T * 0.9)) * 0.12; p.mouth = h.frozen ? p.mouth : want; const big = this.kind === 'rotten' ? 0.55 : this.kind === 'spider' ? 0.2 : 0.34, low = this.kind === 'rotten' ? 0.45 : this.kind === 'spider' ? 0.36 : 0.62;
    p.hands.forEach((q, i) => { // arms swing as it walks, rise when it hunts, and one reaches for you
      const side = i ? 1 : -1, swing = h.frozen ? 0 : Math.sin(T * 4 + i * 3.14) * Math.min(Math.hypot(...h.vel), 2) * 0.09, up = hunt ? 0.32 : 0, out = hunt ? 0.42 : 0.16, at = [E[0] + side * c * big - s * (out + swing), E[1] - low + up + (fury < 0 ? -fury * 0.6 : 0), E[2] - side * s * big - c * (out + swing)], k = h.frozen ? 0 : 1 - Math.exp(-9 * dt);
      if (i && h.charge >= 0) this.tool(h, E, s, c, at, look);
      if (!i && h.grab > 0.05) for (let a = 0; a < 3; a++) at[a] += (h.claw[a] - at[a]) * h.grab; for (let a = 0; a < 3; a++) q.pos[a] = Math.abs(q.pos[a] - at[a]) > 3 ? at[a] : q.pos[a] + (at[a] - q.pos[a]) * k; this.q.setFromEuler(this.e.set(i && this.kind === 'reaper' ? (hunt ? 0.35 : 1.2) : hunt ? -0.15 : -1.1, h.yaw, 0)); if (i && h.charge >= 0) { this.e.set(this.pitch, this.turn, 0); this.q.setFromEuler(this.e); } q.quat.slerp(this.q, k); q.grip = hunt ? 0.1 : 0.35; });
    this.beast.update(dt, p, { fade: this.fade, ground: (x, y, z) => h.surface(x, z, y) });
  }
  /** Where the tool hand goes while it is being used: aimed, drawn back, swung or brought down. */
  tool(h, E, s, c, at, look) {
    const t = h.charge, k = Math.min(t, 1), done = t > 1 ? Math.min((t - 1) * 5, 1) : 0, to = h.mark || look || [E[0] - s * 3, E[1], E[2] - c * 3], put = (side, up, out) => { at[0] = E[0] + c * side - s * out; at[1] = E[1] + up; at[2] = E[2] - s * side - c * out; }; this.turn = h.yaw; this.pitch = 0;
    if (this.kind === 'gunner' || this.kind === 'plumber') { const kick = t > 1 ? Math.max(1 - (t - 1) * 3, 0) : 0; put(0.24, -0.24 + kick * 0.12, 0.34 - kick * 0.2); const d = [to[0] - at[0], to[1] - 0.12 - at[1], to[2] - at[2]]; this.turn = Math.atan2(-d[0], -d[2]); this.pitch = clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])), -1.2, 1.2) + kick * 0.5; }
    if (this.kind === 'cook') { put(0.3, -0.75 + done * 0.85, 0.2 + k * 0.1 + done * 0.25); this.pitch = -0.75 * k + done * 1.9; }
    if (this.kind === 'spider') { put(0.12, -0.3 + k * 0.35 - done * 0.1, 0.25 + done * 0.35); this.pitch = 0.6 - done; }
    if (this.kind === 'logger') { const j = Math.sin(this.time * 70) * 0.006; put(0.42 - done * 0.5 + j, -0.35 + k * 0.35 - done * 0.25, 0.25 + done * 0.5); this.turn = h.yaw - 0.9 * k + done * 1.5 + (t > 1 ? Math.sin((t - 1) * 9) * 0.5 : 0); this.pitch = 0.15 * k; }
    if (this.kind === 'stoker' || this.kind === 'keeper') { const j = t > 1 ? Math.sin(this.time * 40) * 0.01 : 0; put(0.25, -0.3 + k * 0.08 + j, 0.3); const d = [to[0] - at[0], to[1] - 0.2 - at[1], to[2] - at[2]]; this.turn = Math.atan2(-d[0], -d[2]) + (this.kind === 'stoker' && t > 1 ? Math.sin((t - 1) * 7) * 0.22 : 0); this.pitch = clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])), -1, 1) - (1 - k) * 0.5; }
    if (this.kind === 'matron') { put(0.28 - done * 0.2, -0.2 + k * 0.12 - done * 0.12, 0.3 - k * 0.3 + done * 0.95); this.pitch = -0.1; } // drawn back, then stabbed forwards
    if (this.kind === 'drowned') { const u = Math.sin(k * 14) * 0.12 * (1 - done); put(0.34, -0.1 + k * 0.45 + u - done * 0.3, 0.1 + done * 0.6); this.pitch = k * 1.2 - done * 1.3; }
    if (this.kind === 'reaper') { put(0.55 - done * 1.0, 0.05 - done * 0.3, 0.15 + done * 0.45); this.turn = h.yaw - 1.1 * k + done * 2.3; this.pitch = 0.3 - done * 0.3; } // a wide sweep from its right to its left
    if (this.kind === 'joiner') { put(0.2 - done * 0.15, -0.35 + k * 0.7 - done * 1.25, 0.3 - k * 0.25 + done * 0.5); this.pitch = k * 1.9 - done * 2.7; }
  }
  /** The end of its gun or plunger, in the area's own coordinates. */
  tip() { return toolTip(this.kind, this.pose.hands[1]); }
  get parts() { const b = this.beast; return [b.head, b.jaw, b.neck, ...b.cords.map(q => q.m), b.arms[0].end, b.arms[0].fore, b.arms[1].end, b.arms[1].fore].filter(Boolean); }
  dress(scare) { if (scare === this.scaring) return; this.scaring = scare; const shown = this.parts; for (const m of this.group.children) { if (!m.geometry) continue; m.material = scare && shown.includes(m) ? this.close : this.beast.skin; m.renderOrder = scare ? 57 : 0; m.castShadow = !scare; } }
  /** The moment it gets you: see HunterBody.lunge(). */
  lunge(t, eye, q) {
    const p = this.pose, view = (x, y, z) => { const v = this.v.set(x, y, z).applyQuaternion(q).add(eye); return [v.x, v.y, v.z]; }, rush = 1 - Math.pow(1 - clamp(t / 0.22, 0, 1), 3), shake = clamp((t - 0.15) * 6, 0, 1) * 0.014, j = k => Math.sin(t * k) * shake, far = this.kind === 'rotten' ? 0.76 : 0.39, wide = this.kind === 'rotten' ? 0.85 : 0.62; this.group.visible = true; this.dress(true);
    p.head = view(j(150), -0.5 * (1 - rush) - 0.02 + j(173), -(far + 1.0 * (1 - rush))); p.velocity = [0, 0, 0]; p.headQuat.copy(q).multiply(this.q.setFromEuler(this.e.set(0, Math.PI, 0.3 * (1 - rush) + 0.08 + j(97) * 4))); p.mouth = clamp((t - 0.08) / 0.2, 0, 1);
    const g = clamp((t - 0.12) / 0.3, 0, 1), close = g * g * (3 - 2 * g); p.hands.forEach((h, i) => { const side = i ? -1 : 1; /* it faces you, so its right hand is on your left */ h.pos = view(side * (wide - 0.3 * close), -0.42 + 0.24 * close + j(120), -far + 0.02 - 0.12 * (1 - close)); h.quat.copy(p.headQuat).multiply(this.q.setFromEuler(this.e.set(0.75, side * -0.25, 0))); });
    this.beast.yaw = Math.atan2(-this.v.set(0, 0, 1).applyQuaternion(p.headQuat).x, -this.v.z) + Math.PI; this.beast.open = p.mouth; this.beast.update(0.001, p, { fade: 1 }); const shown = this.parts; for (const m of this.group.children) if (m.geometry) m.visible = shown.includes(m);
  }
  endLunge() { this.dress(false); this.group.visible = false; for (const m of this.group.children) m.visible = true; }
}

/** Every body a wild monster can have. Each is made the first time it is needed. */
export class Wardrobe {
  constructor(scene) { this.scene = scene; this.list = { hunter: new HunterBody(scene) }; }
  /** Kinds that can appear without making you wait. */
  ready(kinds) { return kinds.filter(bodyReady); }
  get(kind) { return this.list[kind] || (this.list[kind] = new Roamer(this.scene, kind)); }
  /** Shows one of them and hides the rest. Returns it. */
  only(kind) { for (const k in this.list) if (k !== kind) this.list[k].group.visible = false; return kind ? this.get(kind) : null; }
  get all() { return Object.values(this.list); }
}
