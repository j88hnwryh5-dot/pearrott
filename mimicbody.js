// The Mimic's two bodies. Disguised, it wears exactly the same model and arm movement as a real
// player, in someone else's colours. Unmasked, its face splits open on machine and meat.
import { smin, limb, ellipsoid, ball, noise, mix3, smoothstep, clamp } from './math.js';
import { sculpt, paint, lathe, merge, place } from './sculpt.js';
import { makeBirdParts } from './bird.js';
import { toGeometry, actorMaterial, worldMaterial } from './materials.js';
import { finish, steel, blades, makeEyeball } from './hunterbody.js';
import { Avatar } from './avatar.js';

/** Believable players. Each: how red, green and blue are mixed from the original bird, then what it wears. */
const OUTFITS = [
  { mix: [[0.2, 0.15, 0.75], [0.25, 0.7, 0.1], [0.5, 0.75, 0]], wears: null },          // blue
  { mix: [[0.9, 0.4, 0], [0.15, 0.45, 0.1], [0.1, 0.1, 0.6]], wears: 'glasses' },        // rust red
  { mix: [[0.5, 0.45, 0.1], [0.45, 0.45, 0.1], [0.35, 0.4, 0.3]], wears: 'hat' },         // grey
  { mix: [[0.55, 0.6, 0], [0.1, 0.9, 0], [0, 0.1, 0.8]], wears: 'headphones' },           // gold green
  { mix: [[0.75, 0.3, 0.1], [0.3, 0.3, 0.2], [0.4, 0.45, 0.3]], wears: 'glasses' },       // plum
  { mix: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], wears: null },                                // just like you
];
const FLESH = [0.26, 0.085, 0.075], MEAT = [0.17, 0.03, 0.03], DARK = [0.03, 0.01, 0.01], DEAD = [0.2, 0.22, 0.12];

// ---- What it wears, placed around a player's head ----
function makeHat() { const cloth = () => [0.16, 0.14, 0.17], band = (x, y) => (y > 0.03 && y < 0.058 ? [0.5, 0.13, 0.1] : [0.14, 0.12, 0.15]); return place(merge([paint(lathe([[0.001, 0.008], [0.172, 0], [0.176, 0.01], [0.17, 0.018], [0.112, 0.022]], 32), cloth), paint(lathe([[0.112, 0.016], [0.106, 0.06], [0.11, 0.155], [0.104, 0.165], [0.001, 0.168]], 32), band)]), [0, 0.172, 0.02]); }
function makeGlasses() {
  const f = (x, y, z) => { const ax = Math.abs(x), c = z + 0.192 - ax * 0.3, r = Math.hypot(ax - 0.087, y - 0.03); let d = Math.hypot(r - 0.063, c) - 0.0085; d = Math.min(d, limb(ax, y, z, [0, 0.038, -0.198], [0.028, 0.036, -0.187], 0.0075, 0.0075)); return Math.min(d, limb(ax, y, z, [0.148, 0.035, -0.147], [0.181, 0.04, 0.02], 0.0075, 0.0075)); };
  return paint(sculpt(f, { min: [-0.2, -0.06, -0.23], max: [0.2, 0.12, 0.05] }, 0.0062), () => [0.12, 0.1, 0.1]);
}
function makeHeadphones() {
  const f = (x, y, z) => { const ax = Math.abs(x); let d = Math.max(Math.hypot(Math.hypot(x, y - 0.03) - 0.196, (z - 0.02) * 0.6) - 0.0115, 0.03 - y); return smin(d, Math.max(Math.hypot(y - 0.02, z - 0.02) - 0.064, Math.abs(ax - 0.183) - 0.022), 0.012); };
  return paint(sculpt(f, { min: [-0.23, -0.07, -0.07], max: [0.23, 0.25, 0.11] }, 0.0105), (x, y, z) => (Math.abs(x) > 0.198 && Math.hypot(y - 0.02, z - 0.02) < 0.045 ? [0.75, 0.33, 0.12] : [0.13, 0.14, 0.16]));
}

// ---- What is underneath ----
/** The split face: a bird's head torn open down the beak, one machine eye, one human. Origin = middle of the head. */
function makeTrueHead() {
  const fangs = []; for (const [n, scale, back, long] of [[13, 1, 0, 1], [11, 0.9, 0.035, 0.8], [8, 0.78, 0.066, 0.6]]) for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = (i + 0.5) / n, a = t * 3.1416, y = -0.035 + Math.cos(a) * 0.118 * scale, x = s * (0.014 + Math.sin(a) * 0.07) * scale, z = -0.142 + Math.pow(t - 0.45, 2) * 0.12 + back, l = (0.036 + ((i * 5) % 4) * 0.009) * long; fangs.push([[x, y, z], [x - s * l * (0.35 + Math.sin(a) * 0.65), y - Math.cos(a) * l * 0.8, z - 0.02 * long]]); } // three rows, pointing inwards all the way round
  const split = (x, y, z) => ellipsoid(x, y, z, 0, -0.035, -0.17, 0.083 * (0.8 + noise(y * 24, 2, 5) * 0.4), 0.125, 0.14);
  const skull = (x, y, z) => { const ax = Math.abs(x); let d = smin(ellipsoid(x, y, z, 0, 0.055, 0.02, 0.165, 0.205, 0.165), ellipsoid(ax, y, z, 0.085, -0.09, -0.03, 0.083, 0.1, 0.098), 0.08); d = smin(d, limb(ax, y, z, [0.06, 0.13, -0.14], [0.15, 0.075, -0.1], 0.018, 0.015), 0.03); d += (noise(x * 21, y * 21, z * 21) - 0.5) * 0.017; d = Math.max(d, -split(x, y, z), -ball(ax, y, z, 0.1, 0.055, -0.14, 0.049)); return Math.max(d, -Math.max(ellipsoid(x, y, z, 0.15, -0.03, 0.03, 0.07, 0.09, 0.08), -x)); };
  const beak = (x, y, z) => { const ax = Math.abs(x); return Math.max(smin(limb(ax, y, z, [0.085, -0.01, -0.14], [0.118, -0.045, -0.25], 0.03, 0.011), limb(ax, y, z, [0.118, -0.045, -0.25], [0.1, -0.085, -0.285], 0.012, 0.003), 0.015), 0.06 - ax); }; // each half of the beak, peeled aside
  const metal = (x, y, z) => { let d = Math.max(Math.hypot(y + 0.03, z - 0.03) - 0.052, Math.abs(x - 0.115) - 0.016); for (const a of [0, 2.1, 4.2]) d = Math.min(d, limb(x, y, z, [0.13, -0.03 + Math.sin(a) * 0.03, 0.03 + Math.cos(a) * 0.03], [0.05, -0.12, 0.06 + a * 0.01], 0.0085, 0.0085)); return Math.min(d, Math.max(Math.abs(Math.hypot(x - 0.1, y - 0.055) - 0.046) - 0.008, Math.abs(z + 0.14) - 0.02)); };
  const gullet = (x, y, z) => ellipsoid(x, y, z, 0, -0.03, -0.045, 0.085, 0.115, 0.03);
  return merge([blades(fangs, 0.0115), finish(sculpt((x, y, z) => Math.min(skull(x, y, z), beak(x, y, z), metal(x, y, z), gullet(x, y, z)), { min: [-0.21, -0.23, -0.31], max: [0.21, 0.29, 0.21] }, 0.0112), (x, y, z) => {
    if (gullet(x, y, z) < 0.006) return DARK; if (metal(x, y, z) < 0.005) return steel(x, y, z); if (beak(x, y, z) < 0.006) return mix3([0.38, 0.2, 0.07], MEAT, smoothstep(-0.21, -0.14, z) * 0.8 + noise(x * 40, y * 40, z * 40) * 0.3);
    const torn = Math.max(smoothstep(0.05, 0.004, split(x, y, z)), smoothstep(0.04, 0.005, ball(Math.abs(x), y, z, 0.1, 0.055, -0.14, 0.049)), smoothstep(0.56, 0.68, noise(x * 9 + 2, y * 9, z * 9))); const c = mix3(DEAD, [0.1, 0.13, 0.07], noise(x * 50, y * 15, z * 50)); return mix3(c, mix3(FLESH, MEAT, noise(x * 34, y * 12, z * 34)), torn);
  })]);
}
/** A stretched throat of cords and hose, running along -Z. */
const THROAT = 0.5;
function makeThroat() {
  const f = (x, y, z) => { const t = clamp(-z / THROAT, 0, 1); let d = limb(x, y, z, [0, 0, 0.02], [0, 0, -THROAT], 0.034, 0.03); for (let i = 0; i < 5; i++) { const a = i * 1.257 + t * 1.6, r = 0.043 - 0.012 * Math.sin(t * 3.14); d = smin(d, Math.hypot(x - Math.cos(a) * r, y - Math.sin(a) * r) * 0.9 - (i % 2 ? 0.0135 : 0.009), 0.006); } return Math.max(d, z - 0.05, -z - THROAT - 0.02); };
  return finish(sculpt(f, { min: [-0.08, -0.08, -THROAT - 0.03], max: [0.08, 0.08, 0.06] }, 0.0115), (x, y, z) => (noise(x * 30, y * 30, z * 5) > 0.56 ? steel(x, y, z, 0.2) : mix3(FLESH, MEAT, noise(x * 50, y * 50, z * 6))));
}
/** A second mouth, splitting the breast from collar to belly. Sits on the player-shaped body. */
function makeWound() {
  const gash = (x, y, z) => ellipsoid(x + Math.sin(y * 30) * 0.008, y, z, 0, -0.345, -0.185, 0.052 + (noise(y * 40, 1, 2) - 0.5) * 0.02, 0.112, 0.068), lips = (x, y, z) => Math.max(Math.abs(gash(x, y, z) - 0.006) - 0.008, 0.022 - Math.abs(x)), fangs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * 3.1416, y = -0.345 + Math.cos(a) * 0.098, x = s * (0.01 + Math.sin(a) * 0.046); fangs.push([[x, y, -0.208 - Math.sin(a) * 0.03], [x * 0.25, y - Math.cos(a) * 0.014, -0.232 - Math.sin(a) * 0.034]]); }
  return merge([blades(fangs, 0.0085), finish(sculpt((x, y, z) => Math.min(gash(x, y, z), lips(x, y, z)), { min: [-0.1, -0.48, -0.29], max: [0.1, -0.21, -0.1] }, 0.008), (x, y, z) => (lips(x, y, z) < gash(x, y, z) - 0.002 ? mix3(FLESH, MEAT, noise(x * 50, y * 50, z * 50)) : mix3(DARK, MEAT, noise(x * 60, y * 20, z * 60) * 0.5)))]);
}
export const mimicParts = () => ({ trueHead: makeTrueHead(), throat: makeThroat(), wound: makeWound(), eye: makeEyeball(0.046, [0.34, 0.3, 0.16], 0.13), hat: makeHat(), glasses: makeGlasses(), headphones: makeHeadphones() });

export class MimicBody {
  constructor(scene, lamp) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const geo = {}; for (const [k, m] of Object.entries({ ...makeBirdParts(), ...mimicParts() })) geo[k] = toGeometry(m); this.base = {};
    this.avatar = new Avatar(this.group, lamp, { other: true, geo }); for (const m of this.avatar.parts) if (!this.base[m.geometry.uuid || (m.geometry.uuid = Math.random())]) this.base[m.geometry.uuid] = { g: m.geometry, from: m.geometry.attributes.color.array.slice() };
    const wear = actorMaterial(lamp, { roughness: 0.5 }); this.wears = {}; for (const k of ['hat', 'glasses', 'headphones']) { const m = (this.wears[k] = new THREE.Mesh(geo[k], wear)); m.castShadow = true; m.frustumCulled = false; m.visible = false; this.group.add(m); }
    this.skin = worldMaterial({ grain: false, light: { value: 1.5 } }); this.close = worldMaterial({ grain: false, light: { value: 2.8 } }); this.close.transparent = true; this.close.fog = false;
    const add = k => { const m = new THREE.Mesh(geo[k], this.skin); m.castShadow = true; m.frustumCulled = false; m.visible = false; this.group.add(m); return m; }; this.head = add('trueHead'); this.throat = add('throat'); this.wound = add('wound'); this.eye = add('eye');
    this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], glide: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: true, touching: false, normal: [0, 1, 0] })) };
    this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.q = new THREE.Quaternion(); this.m = new THREE.Matrix4(); this.v = Array.from({ length: 7 }, () => new THREE.Vector3()); this.worn = -1;
  }

  /** New colours and a new hat each time it comes back. Only the colours are rewritten; the shapes are shared. */
  dress(n) {
    if (n === this.worn) return; this.worn = n; const o = (this.outfit = OUTFITS[(n - 1 + OUTFITS.length) % OUTFITS.length]);
    for (const { g, from } of Object.values(this.base)) { const a = g.attributes.color, to = a.array; for (let i = 0; i < to.length; i += 3) { const [r, g2, b] = [from[i], from[i + 1], from[i + 2]], beak = r > 0.02 && g2 < r * 0.45 && b < r * 0.12; for (let c = 0; c < 3; c++) to[i + c] = beak ? from[i + c] : clamp(r * o.mix[c][0] + g2 * o.mix[c][1] + b * o.mix[c][2], 0, 1); } /* beaks stay orange */ a.needsUpdate = true; }
  }

  update(dt, mind, player) {
    this.group.visible = mind.here; if (!mind.here) return; this.dress(mind.outfit); const p = this.pose, r = mind.reveal, bare = r > 0.45;
    p.head = mind.head; p.velocity = mind.velocity || p.velocity; p.headQuat.setFromEuler(this.e.set(mind.pitch, mind.face, mind.tilt));
    mind.hands.forEach((h, i) => { const g = p.hands[i], side = i ? 1 : -1; g.pos = h.pos; g.touching = h.touching; g.grip = h.grip; const up = h.pos[1] > mind.head[1] - 0.12; g.quat.setFromEuler(this.e.set(up ? 1.15 : -0.35, mind.yaw - side * 0.12, side * (up ? 0.1 : -0.55))); });
    p.drop = 0.3 * clamp((r - 0.45) / 0.55, 0, 1); this.avatar.update(dt, p); // unmasked, its neck is far too long
    // Unmasking: the friendly head is gone, a longer one rises out of the collar.
    this.avatar.head.visible = !bare; this.avatar.leaf.visible = !bare && this.outfit.wears !== 'hat'; for (const [k, m] of Object.entries(this.wears)) { m.visible = !bare && this.outfit.wears === k; if (m.visible) { m.position.copy(this.avatar.head.position); m.quaternion.copy(p.headQuat); } }
    for (const m of [this.head, this.throat, this.wound, this.eye]) m.visible = bare; const b = this.avatar.body; if (!bare) return; this.wound.position.copy(b.position); this.wound.quaternion.copy(b.quaternion);
    this.setFace(this.v[0].copy(this.avatar.head.position), p.headQuat, player); this.link(this.v[1].set(0, -0.2, 0.02).applyQuaternion(b.quaternion).add(b.position), this.v[2].set(0, -0.12, 0.05).applyQuaternion(p.headQuat).add(this.head.position));
  }
  setFace(at, quat, player) { this.head.position.copy(at); this.head.quaternion.copy(quat); const d = this.v[3]; this.eye.position.copy(d.set(-0.1, 0.055, -0.128).applyQuaternion(quat).add(at)); d.set(...player).sub(this.eye.position); this.eye.quaternion.setFromEuler(this.e.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0)); }
  link(from, to) { const [, , , , x, y, z] = this.v; z.copy(from).sub(to); const l = Math.max(z.length(), 0.001); z.divideScalar(l); x.set(1, 0, 0.1).addScaledVector(z, -z.x - z.z * 0.1).normalize(); y.crossVectors(z, x); this.throat.position.copy(from); this.throat.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); this.throat.scale.set(1, 1, l / THROAT); }

  /** Jumpscare. t runs 0..1. It starts as a friendly bird at arm's length; then it is not. */
  lunge(t, eye, q) {
    this.group.visible = true; this.avatar.parts.forEach(m => { m.visible = false; }); Object.values(this.wears).forEach(m => { m.visible = false; }); this.wound.visible = false; for (const m of [this.head, this.throat, this.eye]) { m.visible = true; m.material = this.close; m.renderOrder = 57; m.castShadow = false; }
    const rush = 1 - Math.pow(1 - clamp(t / 0.2, 0, 1), 3), shake = clamp((t - 0.12) * 6, 0, 1) * 0.013, a = this.v[0].set(Math.sin(t * 161) * shake - 0.25 * (1 - rush), -0.02 + Math.sin(t * 133) * shake, -(1.3 - 0.86 * rush) + 0.07 * clamp((t - 0.6) * 2.5, 0, 1)).applyQuaternion(q).add(eye);
    const look = this.q.copy(q).multiply(new THREE.Quaternion().setFromEuler(this.e.set(0, Math.PI, 0.5 - 0.65 * rush + Math.sin(t * 90) * shake * 5))); this.setFace(a, look, [eye.x, eye.y, eye.z]); this.link(this.v[1].set(0.1, -1.1, -1).applyQuaternion(q).add(eye), this.v[2].set(0, -0.12, 0.06).applyQuaternion(look).add(a));
  }
  endLunge() { for (const m of [this.head, this.throat, this.eye]) { m.material = this.skin; m.renderOrder = 0; m.castShadow = true; } this.avatar.parts.forEach(m => { m.visible = true; }); this.group.visible = false; }
}
