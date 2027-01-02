// Damage that a bird carries around with it: punched-open wounds, and the stump where an arm used to be.
// Wounds from other birds are only for show. They close up by themselves.
import { sculpt, paint, merge } from './sculpt.js';
import { limb, ellipsoid, noise, mix3, smoothstep, smin } from './math.js';
import { toGeometry } from './materials.js';
import { ARM } from './bird.js';

export const MOST_WOUNDS = 4, HEAL = 45;
const BONE = [0.86, 0.8, 0.66], rnd = (a, b) => a + Math.random() * (b - a);
export const meat = (x, y, z) => mix3(mix3([0.56, 0.05, 0.06], [0.3, 0.015, 0.03], smoothstep(0.35, 0.65, noise(x * 40, y * 40, z * 40))), [0.74, 0.3, 0.27], smoothstep(0.7, 0.85, noise(x * 70 + 5, y * 70, z * 70)) * 0.7);
const gut = (x, y, z) => mix3(mix3([0.8, 0.36, 0.33], [0.55, 0.12, 0.13], smoothstep(0.3, 0.7, noise(x * 26, y * 26, z * 26))), [0.36, 0.05, 0.1], Math.pow(Math.abs(Math.sin(noise(x * 9, y * 9, z * 9) * 30)), 9) * 0.6);
const chain = (x, y, z, p, r) => { let d = 9; for (let i = 0; i < p.length - 1; i++) d = Math.min(d, limb(x, y, z, p[i], p[i + 1], r, r)); return d; };
const aged = (x, y, z) => mix3(BONE, [0.5, 0.06, 0.05], smoothstep(0.5, 0.75, noise(x * 34, y * 34, z * 34)) * 0.85);

/** A loop of intestine hanging from where it is fixed (the origin). */
const coil = points => paint(sculpt((x, y, z) => chain(x, y, z, points, 0.0185) + (Math.sin(y * 150 + x * 90) * 0.5 + noise(x * 40, y * 40, z * 40) - 0.5) * 0.004, { min: [-0.13, -0.36, -0.07], max: [0.13, 0.04, 0.07] }, 0.0095), gut);
const LOOPS = [[[-0.07, 0, 0.02], [-0.085, -0.09, -0.01], [-0.06, -0.17, -0.015], [-0.025, -0.13, -0.02], [-0.02, -0.03, 0], [0.01, -0.11, 0.005], [0.02, -0.24, 0], [0.055, -0.275, -0.01], [0.075, -0.19, -0.01], [0.06, -0.06, 0.01], [0.08, 0.0, 0.03]], [[-0.03, 0, 0.02], [-0.045, -0.12, 0.03], [-0.03, -0.25, 0.02], [-0.045, -0.32, 0.01]]];
/** Ribs across the front of the body, curved like the body is, with a broken one. */
const cage = () => paint(sculpt((x, y, z) => { let d = limb(x, y, z, [0, -0.255, -0.19], [0, -0.35, -0.242], 0.013, 0.011); const front = (a, b) => -Math.sqrt(Math.max(1 - (a / 0.252) ** 2 - ((b + 0.355) / 0.157) ** 2, 0.02)) * 0.236 - 0.004; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { if (i === 2 && s > 0) { d = Math.min(d, limb(x, y, z, [0.07, -0.335, front(0.07, -0.335) - 0.03], [0.115, -0.345, front(0.115, -0.345)], 0.004, 0.009)); continue; } const at = u => { const a = s * u * 0.135, b = -0.268 - i * 0.03 - u * u * 0.02; return [a, b, front(a, b)]; }; for (let k = 0; k < 4; k++) d = smin(d, limb(x, y, z, at(k / 4), at((k + 1) / 4), 0.0108, 0.0098), 0.003); } return d; }, { min: [-0.17, -0.41, -0.28], max: [0.17, -0.23, -0.04] }, 0.0088), aged);
/** The backbone that comes out with the head: hangs down from the neck. */
function backbone() {
  const at = t => [Math.sin(t * 5) * 0.012, -t * 0.46, Math.sin(t * 4.2) * 0.035]; const bones = (x, y, z) => { let d = 9; for (let i = 0; i < 13; i++) { const t = i / 12, [a, b, c] = at(t), r = 0.021 - t * 0.008; if (Math.abs(y - b) > 0.06) continue; d = Math.min(d, ellipsoid(x, y, z, a, b, c, r, 0.0125, r), limb(x, y, z, [a, b, c], [a, b - 0.012, c + r * 2.3], 0.0065, 0.003)); for (const s of [-1, 1]) d = Math.min(d, limb(x, y, z, [a, b, c], [a + s * r * 1.9, b + 0.004, c + 0.008], 0.006, 0.0035)); if (i > 1 && i < 6) for (const s of [-1, 1]) d = Math.min(d, limb(x, y, z, [a + s * 0.02, b, c], [a + s * (0.055 + (i % 3) * 0.012), b - 0.022, c - 0.03], 0.006, 0.0035)); } return d; };
  const cord = (x, y, z) => { let d = 9; for (let i = 0; i < 8; i++) d = Math.min(d, limb(x, y, z, at(i / 8), at((i + 1) / 8), 0.0125, 0.0115)); for (let i = 0; i < 5; i++) { const a = at(0.1 + i * 0.19), q = i * 2.3; d = smin(d, limb(x, y, z, a, [a[0] + Math.sin(q) * 0.035, a[1] - 0.085, a[2] + Math.cos(q) * 0.03], 0.008, 0.002), 0.008); } return d; }, box = { min: [-0.11, -0.55, -0.07], max: [0.11, 0.03, 0.12] };
  return merge([paint(sculpt(bones, box, 0.0082), aged), paint(sculpt(cord, box, 0.0088), meat)]);
}
const organ = (r, colour) => paint(sculpt((x, y, z) => smin(ellipsoid(x, y, z, 0, 0, 0, r, r * 1.25, r * 0.9), limb(x, y, z, [0, r, 0], [r * 0.5, r * 2, 0], r * 0.35, r * 0.2), r * 0.4) + (noise(x * 60, y * 60, z * 60) - 0.5) * 0.008, { min: [-r * 1.5, -r * 1.7, -r * 1.5], max: [r * 1.5, r * 2.5, r * 1.5] }, r * 0.28), colour);
let made = null;
/** The raw shapes. worker.js makes these in the background, so that the first drop of blood never freezes your view. */
export const rawInsides = () => ({ gut0: coil(LOOPS[0]), gut1: coil(LOOPS[1]), cage: cage(), spine: backbone(), heart: organ(0.034, (x, y, z) => mix3([0.42, 0.02, 0.04], [0.2, 0.01, 0.06], noise(x * 50, y * 50, z * 50))), liver: organ(0.045, () => [0.24, 0.035, 0.03]) });
export function giveInsides(raw) { if (made) return; const g = Object.fromEntries(Object.entries(raw).map(([k, m]) => [k, toGeometry(m)])); made = { ...g, guts: [g.gut0, g.gut1] }; }
export function insides() { if (!made) giveInsides(rawInsides()); return made; }

/** A torn patch copied from the surface of a part, so that it fits whatever it lies on. at = where, in the part's own space. */
function patch(geo, at, radius, kind) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index.array, pos = [], nor = [], col = [], idx = [], seen = new Map(), seed = Math.random() * 50, away = i => Math.hypot(P[i * 3] - at[0], P[i * 3 + 1] - at[1], P[i * 3 + 2] - at[2]) / radius;
  const put = i => { if (seen.has(i)) return seen.get(i); const k = away(i), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], rim = Math.exp(-(((k - 0.8) / 0.22) ** 2)), lift = 0.0035 + rim * 0.01, n = seen.size; seen.set(i, n); pos.push(x + N[i * 3] * lift, y + N[i * 3 + 1] * lift, z + N[i * 3 + 2] * lift); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); const deep = kind === 'torso' ? [0.045, 0.002, 0.006] : aged(x, y, z); col.push(...mix3(mix3(deep, meat(x, y, z), smoothstep(0.42, 0.7, k)), [0.2, 0.005, 0.01], smoothstep(0.9, 1.15, k))); return n; };
  for (let i = 0; i < I.length; i += 3) { const k = (away(I[i]) + away(I[i + 1]) + away(I[i + 2])) / 3, j = I[i]; if (k < 1 + (noise(P[j * 3] * 30 + seed, P[j * 3 + 1] * 30, P[j * 3 + 2] * 30) - 0.5) * 0.7) idx.push(put(I[i]), put(I[i + 1]), put(I[i + 2])); }
  if (!idx.length) return null; const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
}
const nearest = (geo, p) => { const P = geo.attributes.position.array; let best = 9, at = p; for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - p[0], P[i + 1] - p[1], P[i + 2] - p[2]); if (d < best) { best = d; at = [P[i], P[i + 1], P[i + 2]]; } } return at; };

/** Everything wrong with one bird. avatar = its body, wet = a shiny material, stump = the torn end of an arm. */
export class Damage {
  constructor(avatar, wet, stump) { this.a = avatar; this.wet = wet; this.list = []; this.lost = [false, false]; this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.stumps = [-1, 1].map(s => { const m = this.mesh(stump); m.visible = false; m.userData.side = s; return m; }); }
  mesh(g) { const a = this.a, m = new THREE.Mesh(g, this.wet); m.frustumCulled = false; m.castShadow = true; a.scene.add(m); a.parts.push(m); if (a.mirrors.length) a.reflect(m); return m; }
  drop(m) { const a = this.a, i = a.parts.indexOf(m); if (i < 0) return; a.parts.splice(i, 1); a.scene.remove(m); if (a.twinParts[i]) { a.twin.remove(a.twinParts[i]); a.twinParts.splice(i, 1); } }
  /** Opens a wound near a place in the world. part = 'torso', 'head', 'arm0' or 'arm1'. */
  open(part, at) {
    const a = this.a, host = part === 'torso' ? a.body : part === 'head' ? a.head : a.arms[part === 'arm1' ? 1 : 0].fore, geo = host.geometry, p = this.v.set(...at).sub(host.position).applyQuaternion(this.q.copy(host.quaternion).invert()); p.x /= host.scale.x; p.z /= host.scale.z; const near = part === 'torso' ? [0, -0.33, 0] : null, c = nearest(geo, near ? this.outward(p, near) : [p.x, p.y, p.z]), same = this.list.find(w => w.part === part && Math.hypot(...w.c.map((v, i) => v - c[i])) < 0.09); if (same) { same.t = HEAL; same.kick = 1; return; }
    const g = patch(geo, c, part === 'torso' ? 0.15 : part === 'head' ? 0.075 : 0.06, part); if (!g) return; const w = { part, c, t: HEAL, host, kick: 1, swing: rnd(0, 6), own: g, meshes: [{ m: this.mesh(g), at: [0, 0, 0], turn: 0 }] };
    if (part === 'torso') { const yaw = Math.atan2(-c[0], -c[2]), s = Math.sin(yaw), k = Math.cos(yaw), I = insides(), out = Math.hypot(c[0], c[2]) - 0.232; w.meshes.push({ m: this.mesh(I.cage), at: [-s * out, 0, -k * out], turn: yaw }); I.guts.forEach((q, i) => w.meshes.push({ m: this.mesh(q), at: [-s * (0.215 + out - i * 0.02) + k * (i ? 0.05 : -0.01), -0.4, -k * (0.215 + out - i * 0.02) - s * (i ? 0.05 : -0.01)], turn: yaw, hang: true })); }
    this.list.push(w); while (this.list.length > MOST_WOUNDS) this.close(this.list[0]);
  }
  /** A punch to the torso always opens the side it came from. */
  outward(p, c) { const l = Math.hypot(p.x, p.z) || 1; return [p.x / l * 0.24, c[1], p.z / l * 0.24]; }
  close(w) { for (const { m } of w.meshes) this.drop(m); if (w.own.dispose) w.own.dispose(); this.list = this.list.filter(q => q !== w); }
  clear() { for (const w of [...this.list]) this.close(w); this.lost = [false, false]; for (const m of this.stumps) m.visible = false; }
  /** Call after the bird has been posed. bloody = may any of this be seen? Returns the wounds that have just closed. */
  update(dt, bloody) {
    const a = this.a, up = a.body.visible && bloody && !a.off, healed = []; for (const w of [...this.list]) {
      if ((w.t -= dt) <= 0) { healed.push(w); this.close(w); continue; } w.kick *= Math.exp(-2.5 * dt); w.swing += dt * (2.2 + w.kick * 9); const h = w.host, size = Math.min(w.t / 1.5, 1);
      for (const q of w.meshes) { const m = q.m; m.visible = up && h.visible && !(w.part === 'head' && a.bare) && !(w.part === 'head' && !a.other); m.position.set(...q.at).multiply(h.scale).applyQuaternion(h.quaternion).add(h.position); m.quaternion.copy(h.quaternion); if (q.hang) m.quaternion.setFromEuler(this.e.set(0, a.bodyYaw + q.turn, 0)).multiply(this.q.setFromEuler(this.e.set(Math.sin(w.swing) * (0.05 + w.kick * 0.4) - a.tilt.x * 0.8, 0, Math.cos(w.swing * 0.8) * (0.05 + w.kick * 0.3) - a.tilt.y * 0.8))); else if (q.turn) m.quaternion.multiply(this.q.setFromAxisAngle(this.v.set(0, 1, 0), q.turn)); m.scale.copy(h.scale); if (q.hang) m.scale.set(1, size, 1); }
    }
    this.stumps.forEach((m, i) => { m.visible = up && this.lost[i]; if (!m.visible) return; const s = m.userData.side; m.position.set((ARM.shoulder[0] + 0.022) * s, ARM.shoulder[1] - 0.005, ARM.shoulder[2]).applyQuaternion(a.body.quaternion).add(a.body.position); m.quaternion.copy(a.body.quaternion).multiply(this.q.setFromEuler(this.e.set(0, 0, s * 1.25))); m.scale.setScalar(1.35); });
    return healed;
  }
  /** Where blood comes out of a missing arm, and which way. */
  spout(i) { const m = this.stumps[i], v = this.v.set(0, -1, 0).applyQuaternion(m.quaternion); return [[m.position.x, m.position.y, m.position.z], [v.x, v.y + 0.2, v.z]]; }
}
