// Birds coming apart: torn pieces, chunks, flying drops, splats on whatever they land on, and drifting feathers.
// Everything has a fixed limit and fades away, so a long game never slows down. With gore turned off only feathers fly.
import { sculpt, paint, merge } from './sculpt.js';
import { limb, ellipsoid, noise, mix3, smoothstep, smin } from './math.js';
import { actorMaterial, toGeometry } from './materials.js';
import { LEAF_PIVOT, JAW_PIVOT, ARM } from './bird.js';

const DROPS = 420, SPLATS = 170, RIM = 40, FEATHERS = 130, PIECES = 30, STAY = 30, rnd = (a, b) => a + Math.random() * (b - a), BLOOD = [[0.2, 0.004, 0.006], [0.13, 0.002, 0.004], [0.3, 0.01, 0.01]];
const meat = (x, y, z) => mix3(mix3([0.56, 0.05, 0.06], [0.3, 0.015, 0.03], smoothstep(0.35, 0.65, noise(x * 40, y * 40, z * 40))), [0.74, 0.3, 0.27], smoothstep(0.7, 0.85, noise(x * 70 + 5, y * 70, z * 70)) * 0.7), bone = [0.86, 0.8, 0.66];
let shapes = null;
function makeShapes() {
  const lump = (x, y, z) => (noise(x * 30, y * 30, z * 30) - 0.5) * 0.03;
  const side = sculpt((x, y, z) => { let d = ellipsoid(x, y, z, 0, 0, 0, 0.034, 0.135, 0.19) + lump(x, y, z); for (let i = 0; i < 4; i++) d = smin(d, limb(x, y, z, [0, 0.03 - i * 0.03, -0.1 + i * 0.07], [0.02, -0.13 - (i % 2) * 0.05, -0.12 + i * 0.075], 0.014, 0.004), 0.012); return d; }, { min: [-0.07, -0.22, -0.23], max: [0.08, 0.17, 0.23] }, 0.0125);
  const ribs = sculpt((x, y, z) => { let d = 9; for (let i = 0; i < 3; i++) d = Math.min(d, limb(x, y, z, [-0.03, 0.05 - i * 0.045, -0.07], [0.05, 0.04 - i * 0.045, -0.02 + i * 0.015], 0.0095, 0.005)); return Math.min(d, limb(x, y, z, [0.0, 0.0, 0.1], [0.035, 0.05, 0.1], 0.016, 0.012)); }, { min: [-0.05, -0.08, -0.1], max: [0.08, 0.1, 0.14] }, 0.009);
  const stump = (r, long) => merge([paint(sculpt((x, y, z) => { let d = ellipsoid(x, y, z, 0, 0, 0, r, r * 0.5, r) + lump(x, y, z) * 0.6; for (let i = 0; i < 4; i++) d = smin(d, limb(x, y, z, [Math.sin(i * 1.7) * r * 0.5, 0, Math.cos(i * 1.7) * r * 0.5], [Math.sin(i * 1.7) * r * 0.7, -long * (0.6 + (i % 2) * 0.4), Math.cos(i * 1.7) * r * 0.7], 0.011, 0.003), 0.01); return d; }, { min: [-r * 1.5, -long - 0.03, -r * 1.5], max: [r * 1.5, r, r * 1.5] }, 0.0105), meat), paint(sculpt((x, y, z) => limb(x, y, z, [0, 0, 0], [0.004, -long * 0.5, 0], 0.015, 0.018), { min: [-0.04, -long * 0.5 - 0.04, -0.04], max: [0.04, 0.04, 0.04] }, 0.009), () => bone)]);
  const chunk = s => paint(sculpt((x, y, z) => ellipsoid(x, y, z, 0, 0, 0, 0.032, 0.02, 0.026) + (noise(x * 50 + s, y * 50, z * 50) - 0.5) * 0.03, { min: [-0.06, -0.05, -0.06], max: [0.06, 0.05, 0.06] }, 0.0095), meat);
  shapes = { side: toGeometry(merge([paint(side, meat), paint(ribs, () => bone)])), neck: toGeometry(stump(0.085, 0.09)), arm: toGeometry(stump(0.04, 0.06)), chunks: [0, 3, 7].map(s => toGeometry(chunk(s))) };
}
/** One half of a body: the same points, but only the triangles on that side. */
function half(g, side) { const at = g.attributes.position.array, from = g.index.array, keep = []; for (let i = 0; i < from.length; i += 3) if ((at[from[i] * 3] + at[from[i + 1] * 3] + at[from[i + 2] * 3]) * side > 0) keep.push(from[i], from[i + 1], from[i + 2]); const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) n.setAttribute(k, g.attributes[k]); n.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1)); return n; }

/** Many copies of one small shape in a single draw call, moved by hand. */
class Swarm {
  constructor(scene, material, pos, nor, idx, count) {
    this.p0 = pos; this.n0 = nor; this.v = pos.length / 3; const n = this.v * count, g = (this.g = new THREE.BufferGeometry()), ix = new Uint32Array(idx.length * count); for (let i = 0; i < count; i++) for (let k = 0; k < idx.length; k++) ix[i * idx.length + k] = idx[k] + i * this.v; this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3).fill(0.577); this.C = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.C, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  colour(i, c) { for (let k = i * this.v * 3, e = k + this.v * 3; k < e; k++) this.C[k] = c[k % 3]; this.g.attributes.color.needsUpdate = true; }
  /** x, y, z = three directions, already scaled. */
  set(i, at, x, y, z) { let o = i * this.v * 3; const p = this.p0, n = this.n0; for (let k = 0; k < p.length; k += 3, o += 3) for (let a = 0; a < 3; a++) { this.P[o + a] = at[a] + x[a] * p[k] + y[a] * p[k + 1] + z[a] * p[k + 2]; this.N[o + a] = (x[a] * n[k] + y[a] * n[k + 1] + z[a] * n[k + 2]) * 40; } }
  hide(i) { this.P.fill(0, i * this.v * 3, (i + 1) * this.v * 3); }
  send() { this.g.attributes.position.needsUpdate = true; this.g.attributes.normal.needsUpdate = true; }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, across = n => unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));

export class Gore {
  /** solid(x, y, z) = distance to the nearest wall. sound(name, options) plays something. */
  constructor(scene, lamp, solid, sound = () => {}) {
    this.scene = scene; this.solid = solid; this.sound = sound; this.pieces = []; this.skin = actorMaterial(lamp); this.down = actorMaterial(lamp, { down: true }); this.wet = actorMaterial(lamp, { roughness: 0.2 }); const O = [0, 1, 0, 1, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, -1, 0, -1, 0], oi = [0, 2, 1, 0, 1, 4, 0, 4, 3, 0, 3, 2, 5, 1, 2, 5, 4, 1, 5, 3, 4, 5, 2, 3];
    this.drops = new Swarm(scene, this.wet, O, O, oi, DROPS); this.d = Array.from({ length: DROPS }, () => ({ t: 0 })); this.nextDrop = 0;
    const rim = [0, 0, 0], rn = [0, 1, 0], ri = []; for (let i = 0; i < RIM; i++) { const a = (i / RIM) * 6.28319; rim.push(Math.sin(a), 0, Math.cos(a)); rn.push(0, 1, 0); ri.push(0, i + 1, ((i + 1) % RIM) + 1); } this.splats = new Swarm(scene, actorMaterial(lamp, { roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, depthWrite: false }), rim, rn, ri, SPLATS); this.s = Array.from({ length: SPLATS }, () => ({ t: 0 })); this.nextSplat = 0;
    const F = [], fn = [], fi = []; for (let k = 0; k < 2; k++) for (let i = 0; i <= 5; i++) for (const s of [-1, 0, 1]) { const u = i / 5; F.push(s * 0.17 * Math.sqrt(Math.sin(Math.min(u * 0.94 + 0.04, 1) * 3.14159)), 0.2 * u * u + (s ? 0.03 : 0) + k * 0.004, u - 0.5); fn.push(0, k ? 1 : -1, 0); } for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const a = k * 18 + i * 3 + j, b = a + 3; k ? fi.push(a, b, a + 1, a + 1, b, b + 1) : fi.push(a, a + 1, b, a + 1, b + 1, b); }
    this.feathers = new Swarm(scene, this.skin, F, fn, fi, FEATHERS); this.f = Array.from({ length: FEATHERS }, () => ({ t: 0 })); this.nextFeather = 0; this.q = new THREE.Quaternion(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.e = new THREE.Euler(0, 0, 0, 'YXZ');
  }
  normal(p) { const e = 0.02, s = this.solid; return unit([s(p[0] + e, p[1], p[2]) - s(p[0] - e, p[1], p[2]), s(p[0], p[1] + e, p[2]) - s(p[0], p[1] - e, p[2]), s(p[0], p[1], p[2] + e) - s(p[0], p[1], p[2] - e)]); }

  spray(at, dir, count, speed, spread) { for (let i = 0; i < count; i++) { const n = this.nextDrop; this.nextDrop = (n + 1) % DROPS; const k = speed * rnd(0.25, 1); Object.assign(this.d[n], { t: 2.5, at: at.map(v => v + rnd(-0.05, 0.05)), v: dir.map((v, a) => v * k + rnd(-spread, spread) * k + (a === 1 ? rnd(0.3, 1.6) : 0)), r: Math.pow(Math.random(), 2.2) * 0.016 + 0.004 }); this.drops.colour(n, BLOOD[n % 3]); } this.drops.mesh.visible = true; }
  /** A splat lying on a surface. It never hangs over an edge. */
  splat(at, n, size) {
    const x = across(n), z = cross(x, n), spin = rnd(0, 6.28), c = Math.cos(spin), s = Math.sin(spin), X = x.map((v, a) => v * c + z[a] * s), Z = z.map((v, a) => v * c - x[a] * s), on = k => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([u, w]) => Math.abs(this.solid(at[0] + (X[0] * u + Z[0] * w) * k, at[1] + (X[1] * u + Z[1] * w) * k, at[2] + (X[2] * u + Z[2] * w) * k)) < 0.022); for (let i = 0; i < 4 && !on(size); i++) size *= 0.55; if (size < 0.012) return;
    const i = this.nextSplat, seed = Math.random() * 99, o = i * (RIM + 1) * 3; this.nextSplat = (i + 1) % SPLATS; this.s[i] = { t: STAY + 15 }; const long = rnd(1, 1.5), lift = 0.003 + (i % 7) * 0.0004, P = this.splats.P; this.splats.set(i, at.map((v, a) => v + n[a] * lift), X.map(v => v * size), n.map(v => v * 0.02), Z.map(v => v * size)); const mid = [P[o], P[o + 1], P[o + 2]];
    for (let k = 1; k <= RIM; k++) { const w = (k / RIM) * 6.28319, r = 0.42 + 0.34 * noise(Math.sin(w) * 1.7 + seed, Math.cos(w) * 1.7, seed) + 0.42 * Math.pow(Math.max(Math.sin(w * 5 + seed + Math.sin(w * 2 + seed * 3) * 1.6), 0), 5) * noise(seed, w * 0.8, 3), q = o + k * 3; for (let a = 0; a < 3; a++) P[q + a] = mid[a] + (P[q + a] - mid[a]) * Math.min(r * (Math.abs(Math.cos(w)) > 0.7 ? long : 1), 1.25); } this.splats.colour(i, BLOOD[i % 2].map(v => v * 0.75)); this.fresh = true; this.splats.mesh.visible = true;
  }
  /** A few little feathers blown out of a beak. dir = the way it points. */
  puff(at, dir, count, geo, speed = 1.6) { const c = geo.body.attributes.color.array; for (let i = 0; i < count; i++) { const n = this.nextFeather, k = Math.floor(rnd(0, c.length / 3)) * 3, v = speed * rnd(0.6, 1.2); this.nextFeather = (n + 1) % FEATHERS; this.f[n] = { t: rnd(1.8, 3.2), at: at.map(q => q + rnd(-0.015, 0.015)), v: dir.map((q, a) => q * v + rnd(-0.35, 0.35) + (a === 1 ? 0.35 : 0)), w: rnd(0, 6.28), s: rnd(0.05, 0.095), rest: false }; this.feathers.colour(n, [c[k], c[k + 1], c[k + 2]]); } this.feathers.mesh.visible = true; }
  plume(at, count, geo) { const c = geo.body.attributes.color.array; for (let i = 0; i < count; i++) { const n = this.nextFeather, k = Math.floor(rnd(0, c.length / 3)) * 3; this.nextFeather = (n + 1) % FEATHERS; this.f[n] = { t: rnd(9, 15), at: at.map(v => v + rnd(-0.12, 0.12)), v: [rnd(-1.6, 1.6), rnd(0.4, 2.6), rnd(-1.6, 1.6)], w: rnd(0, 6.28), s: rnd(0.07, 0.16), rest: false }; this.feathers.colour(n, [c[k], c[k + 1], c[k + 2]]); } this.feathers.mesh.visible = true; }

  /** The separate parts of a torn bird, each in its own group, with its place relative to the eyes. */
  parts(avatar) {
    if (!shapes) makeShapes(); const geo = avatar.geo, out = [], part = (c, r, list) => { const group = new THREE.Group(); for (const [g, m, p = [0, 0, 0], s = [1, 1, 1], turn = null] of list) { const q = new THREE.Mesh(g, m); q.castShadow = m !== W && !group.children.length; q.receiveShadow = true; q.position.set(...p); q.scale.set(...s); if (turn) q.rotation.set(...turn); group.add(q); } out.push({ group, c, r }); }, S = this.skin, W = this.wet;
    for (const s of [-1, 1]) part([s * 0.1, -0.34, 0.04], 0.12, [[half(geo.body, s), this.down, [-s * 0.1, 0.34, -0.04]], [shapes.side, W, [-s * 0.1, 0.0, -0.01], [-s, 1, 1]]]);
    const hat = avatar.extras.filter(e => e.slot === 'head' || e.slot === 'face').map(e => [e.mesh.geometry, S, [0, -0.03, -0.02]]); part([0, 0.03, 0.02], 0.15, [[geo.head, this.down, [0, -0.03, -0.02]], [geo.face, S, [0, -0.03, -0.02]], [geo.jaw, S, [0, JAW_PIVOT[1] - 0.03, JAW_PIVOT[2] - 0.02], [1, 1, 1], [-0.45, 0, 0]], [shapes.neck, W, [0, -0.155, 0]], ...hat, ...(avatar.leafShown === false ? [] : [[geo.leaf, S, [LEAF_PIVOT[0], LEAF_PIVOT[1] - 0.03, LEAF_PIVOT[2] - 0.02]]])]);
    for (const s of [-1, 1]) { const k = [s, 1, 1]; part([s * 0.34, -0.3, 0], 0.075, [[geo.upper, S, [0, 0, ARM.upper], k], [geo.fore, S, [0, 0, 0], k], [geo.wrist, S, [0, 0, -ARM.fore - 0.05], k], [geo.flight, S, [0, 0, -ARM.fore - 0.08], k], [shapes.arm, W, [0, 0, ARM.upper + 0.01], [1, 1, 1], [-1.5708, 0, 0]]]); }
    for (let i = 0; i < 5; i++) part([rnd(-0.1, 0.1), -0.3, 0], 0.022, [[shapes.chunks[i % 3], W, [0, 0, 0], [1.3, 1.3, 1.3].map(v => v * rnd(0.7, 1.2))]]); return out;
  }
  /** at = the bird's eyes, yaw = the way it faced, dir = the way it was hit. how = 'rip' (pulled in two) or 'cut'. whole = the body stays where it is. */
  tear(avatar, at, yaw, dir, how, gory, whole = false) {
    const mid = [at[0], at[1] - 0.28, at[2]]; this.plume(mid, gory ? 30 : 45, avatar.geo); this.sound('flap', { at: mid, level: 1.2, rate: 0.8 }); if (!gory) return;
    this.spray(mid, dir, 110, 3.8, 0.6); this.spray(mid, [0, 1, 0], 100, 2.8, 0.9); this.sound('bones', { at: mid, level: 2 }); this.sound('bones', { at: mid, level: 1.8, rate: 0.7, delay: 0.14 }); this.sound('hurt', { at: mid, level: 1.3, rate: 1.5 }); this.sound('hard', { at: mid, level: 1.6, rate: 0.6, delay: 0.1 }); this.sound('cloth', { at: mid, level: 1.4, rate: 0.6 });
    let y = mid[1]; for (let i = 0; i < 30; i++) { const d = this.solid(mid[0], y, mid[2]); if (d < 0.01 || y < mid[1] - 2) break; y -= Math.max(d * 0.9, 0.01); } if (y > mid[1] - 2) for (let i = 0; i < 12; i++) { const w = i < 3 ? 0.12 : 0.55, p = [mid[0] + rnd(-w, w), y, mid[2] + rnd(-w, w)]; p[1] += -this.solid(...p); this.splat(p, this.normal(p), i < 3 ? rnd(0.3, 0.5) : rnd(0.07, 0.22)); }
    if (whole) return; const s = Math.sin(yaw), c = Math.cos(yaw), turn = v => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
    for (const p of this.parts(avatar)) { const o = turn(p.c), out = turn([p.c[0], 0, 0]), k = how === 'rip' ? 9 : 4; p.at = at.map((v, a) => v + o[a]); p.v = out.map((v, a) => v * k * rnd(0.8, 1.2) + dir[a] * (how === 'cut' ? 2.2 : 0.5) + rnd(-0.5, 0.5)); p.v[1] += rnd(1.2, 2.6) + (p.c[1] > 0 ? 1.4 : 0); p.spin = [rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)]; p.t = STAY; p.drip = 0; p.group.quaternion.setFromEuler(this.e.set(0, yaw, 0)); p.group.position.set(...p.at); this.scene.add(p.group); this.pieces.push(p); }
    while (this.pieces.length > PIECES) this.scene.remove(this.pieces.shift().group);
  }
  /** A torn bird that stays put, to be found. Returns its group. */
  pile(avatar, floorAt, seed) {
    const g = new THREE.Group(), lay = [[-0.2, 0.12, 0.02, 0, 0.3, 1.25], [0.2, 0.12, -0.05, 0, -0.5, -1.2], [0.06, 0.15, -0.42, -0.5, 0.7, 1.3], [-0.46, 0.05, -0.12, 0, 1.0, 0.3], [0.5, 0.05, 0.2, 0, -2.2, 0.3], [0.14, 0.02, 0.3, 0, 1, 0], [-0.2, 0.02, -0.34, 0, 2, 0], [0.33, 0.02, -0.3, 0, 0, 0], [-0.3, 0.02, 0.25, 0, 4, 0], [0.02, 0.02, 0.05, 0, 5, 0]]; this.parts(avatar).forEach((p, i) => { const [x, y, z, a, b, c] = lay[i]; p.group.position.set(x, y, z); p.group.rotation.set(a, b, c); g.add(p.group); }); g.position.set(...floorAt); g.rotation.set(0, seed * 1.7, 0); return g;
  }

  update(dt) {
    this.beat = (this.beat || 0) ^ 1; for (const p of this.pieces) {
      p.t -= dt; const near = this.solid(...p.at), speed = Math.hypot(...p.v); if (!p.still) {
        p.v[1] -= 9.8 * dt; for (let a = 0; a < 3; a++) p.at[a] += p.v[a] * dt; const d = this.solid(...p.at) - p.r; if (d < 0) { const n = this.normal(p.at); for (let a = 0; a < 3; a++) p.at[a] -= n[a] * d; const into = p.v[0] * n[0] + p.v[1] * n[1] + p.v[2] * n[2]; if (into < 0) { if (into < -1) { const spot = p.at.map((v, a) => v - n[a] * p.r); this.splat(spot, n, Math.min(0.08 + -into * 0.06, 0.3)); this.sound('soft', { at: [...p.at], level: 1.2, rate: 0.6 }); this.spray(spot.map((v, a) => v + n[a] * 0.03), n, 5, 1.6, 0.8); } for (let a = 0; a < 3; a++) { p.v[a] -= n[a] * into * 1.28; p.v[a] *= 0.72; } p.spin = p.spin.map(v => v * 0.6); } if (speed < 0.25 && n[1] > 0.6) { p.rest = (p.rest || 0) + dt; if (p.rest > 0.25) p.still = true; } }
        if ((p.drip -= dt) < 0 && speed > 1) { p.drip = 0.05; this.spray(p.at, [0, 0, 0], 1, 1, 0.5); } const w = Math.hypot(...p.spin); if (w > 0.1) p.group.quaternion.premultiply(this.q.setFromAxisAngle(this.a.set(p.spin[0] / w, p.spin[1] / w, p.spin[2] / w), w * dt));
      } void near; p.group.position.set(...p.at); if (p.t < 1.5) p.group.scale.setScalar(Math.max(p.t / 1.5, 0.01)); if (p.at[1] < -12) p.t = 0;
    }
    this.pieces = this.pieces.filter(p => p.t > 0 || (this.scene.remove(p.group), false));
    if (this.drops.mesh.visible) { let any = false; this.d.forEach((d, i) => { if (d.t <= 0) return; any = true; d.t -= dt; d.v[1] -= 9.8 * dt; const was = d.at; d.at = d.at.map((v, a) => v + d.v[a] * dt); if ((i + this.beat) % 2 && this.solid(...d.at) < 0.008) { d.t = 0; const n = this.normal(was), p = d.at, k = this.solid(...p); if (d.r > 0.006) this.splat(p.map((v, a) => v - n[a] * k), n, d.r * rnd(3, 7)); } if (d.t <= 0) return this.drops.hide(i); const l = Math.hypot(...d.v), y = l > 0.1 ? d.v.map(v => v / l) : [0, 1, 0], x = across(y), z = cross(x, y), k = 1 + Math.min(l * 0.55, 3); this.drops.set(i, d.at, x.map(v => v * d.r), y.map(v => v * d.r * k), z.map(v => v * d.r)); }); this.drops.send(); this.drops.mesh.visible = any; }
    if (this.splats.mesh.visible) { let any = false, gone = false; this.s.forEach((s, i) => { if (s.t <= 0) return; any = true; if ((s.t -= dt) <= 0) { this.splats.hide(i); gone = true; } }); if (gone || this.fresh) this.fresh = false, this.splats.send(); this.splats.mesh.visible = any; }
    if (this.feathers.mesh.visible) { let any = false; this.f.forEach((f, i) => { if (f.t <= 0) return; any = true; f.t -= dt; if (f.t <= 0) return this.feathers.hide(i); if (f.rest) return; f.w += dt * 2.6; const k = Math.exp(-3.2 * dt); f.v = [f.v[0] * k + Math.sin(f.w) * 0.9 * dt * 3, f.v[1] * k - 1.5 * dt, f.v[2] * k + Math.cos(f.w * 0.8 + i) * 0.9 * dt * 3]; const p = f.at.map((v, a) => v + f.v[a] * dt); if (this.solid(...p) < 0.012) { const n = this.normal(f.at); if (n[1] > 0.5) f.rest = true; f.v = f.v.map((v, a) => v * 0.3 + n[a] * 0.1); } else f.at = p; this.e.set(f.rest ? 0 : Math.sin(f.w) * 0.8, f.w * 0.5 + i, f.rest ? 0 : Math.cos(f.w) * 0.7); this.q.setFromEuler(this.e); const ax = (x, y, z) => { this.a.set(x, y, z).applyQuaternion(this.q).multiplyScalar(f.s); return [this.a.x, this.a.y, this.a.z]; }; this.feathers.set(i, f.at, ax(1, 0, 0), ax(0, 1, 0), ax(0, 0, 1)); }); this.feathers.send(); this.feathers.mesh.visible = any; }
  }
  clear() { for (const p of this.pieces) this.scene.remove(p.group); this.pieces = []; for (const [s, l] of [[this.drops, this.d], [this.splats, this.s], [this.feathers, this.f]]) { l.forEach(q => { q.t = 0; }); s.P.fill(0); s.send(); s.mesh.visible = false; } }
}
