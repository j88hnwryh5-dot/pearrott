// Sculpts the player: a pear-bodied, flightless, legless bird. Every part faces -Z.
import { smin, lerp, smoothstep, mix3, noise, ellipsoid, ball, limb, clamp } from './math.js';
import { sculpt, paint, merge, lathe, place } from './sculpt.js';

const C = {
  green: [0.47, 0.63, 0.2], deep: [0.25, 0.42, 0.17], butter: [0.95, 0.87, 0.55], blush: [0.86, 0.42, 0.2],
  cream: [0.98, 0.94, 0.8], beak: [0.95, 0.56, 0.16], beakDark: [0.55, 0.24, 0.1], leaf: [0.34, 0.68, 0.16], stem: [0.38, 0.25, 0.14],
};
export const ARM = { shoulder: [0.185, -0.245, 0.01], upper: 0.27, fore: 0.27 };
export const LEAF_PIVOT = [0.026, 0.268, 0.03];

const freckle = (x, y, z) => smoothstep(0.72, 0.84, noise(x * 46, y * 46, z * 46)) * 0.35;
const feathery = (c, x, y, z) => { const v = 0.9 + 0.2 * noise(x * 60, y * 16, z * 60); return [c[0] * v, c[1] * v, c[2] * v]; };

/** Body: origin at the eyes, so it hangs below the head. */
export const bodyShape = (x, y, z) => {
  let d = smin(ellipsoid(x, y, z, 0, -0.355, 0.03, 0.252, 0.155, 0.235), ellipsoid(x, y, z, 0, -0.235, 0.02, 0.15, 0.1, 0.14), 0.12);
  d = smin(d, ellipsoid(x, y, z, 0, -0.35, -0.07, 0.17, 0.14, 0.16), 0.1);
  const ax = Math.abs(x);
  d = smin(d, ball(ax, y, z, 0.145, -0.25, 0.01, 0.062), 0.08);
  for (const [tx, ty] of [[0, -0.36], [0.075, -0.385]]) d = smin(d, limb(ax, y, z, [tx * 0.5, ty - 0.06, 0.2], [tx * 1.5, ty + 0.06, 0.37], 0.055, 0.03), 0.04);
  // Ragged ruff that hides the neck joint.
  const a = Math.atan2(x, -z), ruff = -0.2 - 0.03 * Math.abs(Math.sin(a * 5));
  return smin(d, ellipsoid(x, y, z, 0, ruff, 0.015, 0.148, 0.06, 0.14), 0.02);
};
function makeBody() {
  const f = bodyShape;
  const m = sculpt(f, { min: [-0.34, -0.58, -0.32], max: [0.34, -0.1, 0.46] }, 0.019);
  return paint(m, (x, y, z, n) => {
    const belly = smoothstep(0.1, -0.5, n[2] + Math.abs(x) * 1.2 + noise(x * 14, y * 14, 2) * 0.25 - 0.1);
    let c = mix3(mix3(C.green, C.deep, smoothstep(0.1, 0.4, z)), C.butter, belly);
    c = mix3(c, C.blush, smoothstep(0.35, 0.95, n[0] * 0.8 - n[2] * 0.3 - y * 0.35) * 0.5);
    c = mix3(c, C.cream, 0.75 * smoothstep(-0.235, -0.205, y));
    return feathery(mix3(c, C.blush, freckle(x, y, z)), x, y, z);
  });
}

function makeEye(side) {
  const r = 0.056, rows = 22, profile = [];
  for (let i = 0; i <= rows; i++) { const a = (i / rows) * Math.PI; profile.push([Math.sin(a) * r, -Math.cos(a) * r]); }
  const m = lathe(profile, 28), yaw = side * 0.42, cs = Math.cos(yaw), sn = Math.sin(yaw);
  for (const key of ['pos', 'nor']) for (let i = 0; i < m[key].length; i += 3) { // turn the pole to face forwards and outwards
    const x = m[key][i], y = m[key][i + 1], z = m[key][i + 2];
    m[key][i] = x * cs + y * sn; m[key][i + 1] = z; m[key][i + 2] = x * sn - y * cs;
  }
  const look = [sn * 0.75, 0, -cs], ll = Math.hypot(...look);
  paint(m, (x, y, z, n) => {
    const a = Math.acos(clamp((n[0] * look[0] + n[2] * look[2]) / ll, -1, 1));
    const glint = Math.hypot(n[0] - look[0] / ll - 0.17, n[1] - 0.24) < 0.13 && n[2] < 0;
    if (glint) return [1, 1, 1];
    if (a < 0.4) return [0.03, 0.03, 0.04];
    if (a < 0.72) return mix3([0.98, 0.72, 0.14], [0.72, 0.34, 0.05], smoothstep(0.45, 0.72, a));
    return a < 0.8 ? [0.16, 0.09, 0.05] : [0.96, 0.94, 0.86];
  });
  return place(m, [side * 0.08, 0.03, -0.108]);
}

/** Head: origin at the eyes. Includes beak, eyes, brows and pear stem. */
function makeHead() {
  const skull = (x, y, z) => {
    const ax = Math.abs(x);
    let d = smin(ellipsoid(x, y, z, 0, 0.035, 0.02, 0.172, 0.175, 0.165), ellipsoid(ax, y, z, 0.085, -0.07, -0.03, 0.09, 0.085, 0.1), 0.09);
    d = Math.max(d, -ball(ax, y, z, 0.085, 0.03, -0.126, 0.058));                                     // eye sockets
    d = smin(d, limb(ax, y, z, [0.026, 0.083, -0.156], [0.128, 0.094, -0.108], 0.014, 0.014), 0.025);         // heavy, worried brows
    return smin(d, limb(ax, y, z, [0.04, -0.03, -0.155], [0.14, -0.018, -0.115], 0.013, 0.015), 0.022); // lower lids
  };
  const box = { min: [-0.23, -0.2, -0.24], max: [0.23, 0.26, 0.24] };
  const head = paint(sculpt(skull, box, 0.0148), (x, y, z, n) => {
    const mask = smoothstep(0.02, -0.06, Math.hypot(Math.abs(x) * 0.95 - 0.07, (y + 0.015) * 0.9) - 0.115) * smoothstep(-0.02, -0.08, z);
    let c = mix3(mix3(C.green, C.deep, smoothstep(0.02, 0.17, z)), C.cream, mask);
    c = mix3(c, C.blush, smoothstep(0.045, 0.01, Math.hypot(Math.abs(x) - 0.12, y + 0.072)) * 0.7 * smoothstep(0, -0.05, z));
    if (z < -0.08) c = mix3(c, C.deep, smoothstep(0.074, 0.088, y) * smoothstep(0.135, 0.11, y) * 0.9);
    return feathery(mix3(c, C.blush, freckle(x, y, z) * (1 - mask)), x, y, z);
  });
  const beakShape = (x, y, z) => {
    return smin(smin(ellipsoid(x, y, z, 0, -0.03, -0.165, 0.042, 0.037, 0.06), ellipsoid(x, y, z, 0, -0.045, -0.212, 0.027, 0.032, 0.035), 0.03), limb(x, y, z, [0, -0.055, -0.232], [0, -0.088, -0.23], 0.016, 0.005), 0.025);
  };
  const beak = paint(sculpt(beakShape, { min: [-0.07, -0.13, -0.28], max: [0.07, 0.03, -0.08] }, 0.0075), (x, y, z) =>
    mix3(C.beak, C.beakDark, Math.max(smoothstep(-0.06, -0.1, y), smoothstep(0.008, 0.003, Math.hypot(Math.abs(x) - 0.017, (y + 0.012), (z + 0.2) * 0.4)))));
  const stem = paint(sculpt((x, y, z) => smin(limb(x, y, z, [0, 0.19, 0.02], [0.012, 0.25, 0.028], 0.018, 0.011), limb(x, y, z, [0.012, 0.25, 0.028], [0.03, 0.272, 0.03], 0.011, 0.014), 0.01),
    { min: [-0.04, 0.16, -0.02], max: [0.07, 0.3, 0.07] }, 0.007), () => C.stem);
  return { head, face: merge([beak, stem, makeEye(-1), makeEye(1)]) };
}

/** The lower half of the beak, with a tongue in a dark mouth. Origin at its hinge, so it can open and close as you talk. */
export const JAW_PIVOT = [0, -0.074, -0.122];
function makeJaw() {
  const P = JAW_PIVOT, shell = (x, y, z) => { let d = smin(ellipsoid(x, y, z, 0, -0.084, -0.172, 0.033, 0.019, 0.05), ellipsoid(x, y, z, 0, -0.083, -0.14, 0.04, 0.021, 0.034), 0.02); return Math.max(d, -ellipsoid(x, y, z, 0, -0.07, -0.165, 0.026, 0.013, 0.045)); }, tongue = (x, y, z) => ellipsoid(x, y, z, 0, -0.0795, -0.168, 0.016, 0.0055, 0.034), gullet = (x, y, z) => ellipsoid(x, y, z, 0, -0.073, -0.137, 0.029, 0.011, 0.017);
  return place(paint(sculpt((x, y, z) => Math.min(shell(x, y, z), tongue(x, y, z), gullet(x, y, z)), { min: [-0.055, -0.12, -0.235], max: [0.055, -0.045, -0.09] }, 0.0058), (x, y, z) => (gullet(x, y, z) < 0.002 ? [0.16, 0.03, 0.035] : tongue(x, y, z) < 0.002 ? [0.85, 0.36, 0.34] : mix3(C.beak, C.beakDark, smoothstep(-0.085, -0.103, y) * 0.6))), P.map(v => -v));
}

/** The single pear leaf. Origin at its base so it can sway. */
function makeLeaf() {
  const pos = [], nor = [], idx = [], col = [], rows = 14, cols = 8, L = 0.165, W = 0.047;
  const point = (u, v) => { // u along the leaf, v across (-1..1)
    const w = W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.8), fold = Math.abs(v);
    return [-u * L * 0.86, Math.sin(u * 2.1) * 0.062 + fold * w * 0.45, v * w + Math.sin(u * 3) * 0.008];
  };
  for (let face = 0; face < 2; face++) for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = lerp(0.015, 0.985, i / rows), v = (j / cols) * 2 - 1, p = point(u, v), a = point(u + 0.01, v), b = point(u, v + 0.02);
    const e = a.map((q, k) => q - p[k]), f = b.map((q, k) => q - p[k]);
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1;
    const s = (n[1] < 0 ? -1 : 1) * (face ? -1 : 1); n = n.map(q => (q / l) * s);
    pos.push(...p.map((q, k) => q + n[k] * 0.0016)); nor.push(...n);
    const vein = Math.max(smoothstep(0.14, 0.03, Math.abs(v)), 0.45 * smoothstep(0.75, 1, Math.cos((u * 9 - Math.abs(v) * 1.3) * 6.283)));
    col.push(...mix3(mix3(C.leaf, C.deep, 0.35 * Math.abs(v)), [0.72, 0.88, 0.42], vein * 0.7).map(c => Math.pow(c, 2.2)));
    if (i < rows && j < cols) {
      const q = face * (rows + 1) * (cols + 1) + i * (cols + 1) + j, w = q + cols + 1;
      face ? idx.push(q, w, q + 1, q + 1, w, w + 1) : idx.push(q, q + 1, w, q + 1, w + 1, w);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), idx: new Uint32Array(idx) };
}

/**
 * One flat feather lying in the XZ plane. angle 0 points forwards (-Z), positive
 * turns towards +X. droop bends the tip down, so wings look cupped, not like cards.
 */
function feather({ x = 0, y = 0, z = 0, angle, length, width, droop = 0.02, from, to, tip = to }) {
  const rows = length > 0.16 ? 7 : 4, cols = length > 0.16 ? 4 : 2, mesh = { pos: [], nor: [], col: [], idx: [] }, s = Math.sin(angle), c = Math.cos(angle);
  const point = (u, v) => {
    const w = width * Math.min(1, Math.sqrt(u * 7 + 0.12)) * Math.sqrt(Math.max(1 - Math.pow(u, 5), 0)) * (v > 0 ? 1.12 : 0.88), side = v * w;
    return [x + s * u * length + c * side, y - droop * u * u - v * v * w * 0.16, z - c * u * length + s * side];
  };
  for (let face = 0; face < 2; face++) for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const u = lerp(0, 0.985, i / rows), v = (j / cols) * 2 - 1, p = point(u, v), a = point(u + 0.01, v), b = point(u, v + 0.05), e = a.map((q, k) => q - p[k]), f = b.map((q, k) => q - p[k]);
    let n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]]; const l = Math.hypot(...n) || 1, flip = (n[1] < 0 ? -1 : 1) * (face ? -1 : 1); n = n.map(q => (q / l) * flip);
    mesh.pos.push(...p.map((q, k) => q + n[k] * 0.0011)); mesh.nor.push(...n);
    let tone = mix3(mix3(from, to, smoothstep(0.1, 0.75, u)), tip, smoothstep(0.78, 0.96, u));
    tone = mix3(tone, C.butter, smoothstep(0.3, 0.02, Math.abs(v)) * 0.45);                       // pale shaft down the middle
    const barb = (0.93 + 0.1 * Math.cos((u * 15 - Math.abs(v) * 1.2) * 6.283)) * (1 - 0.22 * Math.abs(v)) * (face ? 1.12 : 1);
    mesh.col.push(...tone.map(q => Math.pow(clamp(q * barb, 0, 1), 2.2)));
    if (i < rows && j < cols) { const q = face * (rows + 1) * (cols + 1) + i * (cols + 1) + j, w = q + cols + 1; face ? mesh.idx.push(q, w, q + 1, q + 1, w, w + 1) : mesh.idx.push(q, q + 1, w, q + 1, w + 1, w); }
  }
  return { pos: new Float32Array(mesh.pos), nor: new Float32Array(mesh.nor), col: new Float32Array(mesh.col), idx: new Uint32Array(mesh.idx) };
}

/** A row of overlapping feathers, blending every property from first to last. */
function featherRow(count, first, last) {
  return Array.from({ length: count }, (_, i) => { const t = count > 1 ? i / (count - 1) : 0, f = {}; for (const k in first) f[k] = typeof first[k] === 'number' ? lerp(first[k], last[k], t) : first[k]; return feather(f); });
}

/** Turns a flat wing so its trailing edge (+X) hangs along -Y, to suit the arm pieces. */
function hang(mesh) {
  for (const key of ['pos', 'nor']) for (let i = 0; i < mesh[key].length; i += 3) { const x = mesh[key][i]; mesh[key][i] = mesh[key][i + 1]; mesh[key][i + 1] = -x; }
  return mesh;
}

/** Arm pieces run from the origin along -Z, with flight feathers on the trailing edge. */
function makeArm(length, fore) {
  const bone = sculpt((x, y, z) => limb(x, y, z, [0, 0, 0], [0, 0, -length], fore ? 0.031 : 0.04, fore ? 0.025 : 0.031), { min: [-0.08, -0.08, -length - 0.07], max: [0.08, 0.08, 0.08] }, 0.0125);
  paint(bone, (x, y, z) => feathery(mix3(C.green, C.deep, smoothstep(0.02, -0.05, y) * 0.5), x, y, z));
  const n = fore ? 8 : 6, colours = { from: C.green, to: C.green, tip: C.deep };
  const long = featherRow(n, { x: 0.004, y: -0.004, z: -length * 0.98, angle: fore ? 1.2 : 1.7, length: fore ? 0.25 : 0.19, width: 0.036, droop: 0.024, from: C.deep, to: C.deep, tip: C.butter },
    { x: 0.004, y: 0.005, z: -length * 0.03, angle: 2.05, length: fore ? 0.2 : 0.15, width: 0.036, droop: 0.024 });
  // Two layers of small feathers wrap over each side of the arm, hiding the bone.
  const coverts = [-1, 1].flatMap(side => [[0.01, 0.15, 0.022], [-0.022, 0.085, 0.03]].flatMap(([x, size, lift]) =>
    featherRow(n, { x, y: side * lift, z: -length * 0.96, angle: fore ? 1.3 : 1.7, length: size, width: 0.032, droop: side * (lift * 0.85), ...colours }, { x, y: side * (lift + 0.004), z: -length * 0.04, angle: 2.1, length: size * 0.9, width: 0.032, droop: side * (lift * 0.85) })));
  return merge([bone, ...[...long, ...coverts].map(hang)]);
}

/** Right wing tip. Top is +Y, tips point -Z, leading edge faces -X. */
function makeWrist() {
  const bone = sculpt((x, y, z) => smin(ellipsoid(x, y, z, 0, 0, 0, 0.036, 0.02, 0.05), limb(x, y, z, [0, 0, 0.03], [0, 0, 0.075], 0.025, 0.032), 0.03), { min: [-0.06, -0.05, -0.07], max: [0.06, 0.05, 0.125] }, 0.0095);
  paint(bone, (x, y, z) => feathery(C.green, x, y, z));
  const top = featherRow(6, { x: -0.022, y: 0.013, z: 0.008, angle: -0.12, length: 0.13, width: 0.027, droop: 0.014, from: C.green, to: C.green, tip: C.deep }, { x: 0.022, y: 0.018, z: 0.055, angle: 1.3, length: 0.125, width: 0.031, droop: 0.014 });
  const under = featherRow(5, { x: -0.018, y: -0.012, z: 0.008, angle: -0.08, length: 0.085, width: 0.021, droop: -0.006, from: C.butter, to: C.butter, tip: C.green }, { x: 0.02, y: -0.014, z: 0.05, angle: 1.25, length: 0.08, width: 0.022, droop: -0.006 });
  const leading = feather({ x: -0.028, y: 0.004, z: 0.03, angle: -0.5, length: 0.085, width: 0.014, droop: 0.008, from: C.green, to: C.deep, tip: C.butter });
  return merge([bone, ...top, ...under, leading]);
}

/** The long flight feathers. Origin at the hinge, so they can fold round a pear. */
const makeFlightFeathers = () => merge(featherRow(9, { x: -0.022, y: -0.005, z: 0.03, angle: -0.1, length: 0.27, width: 0.029, droop: 0.022, from: C.green, to: C.deep, tip: C.butter }, { x: 0.02, y: 0.006, z: 0.085, angle: 1.15, length: 0.25, width: 0.036, droop: 0.02 }));

export const makeBirdParts = () => ({ body: makeBody(), ...makeHead(), jaw: makeJaw(), leaf: makeLeaf(), upper: makeArm(ARM.upper, false), fore: makeArm(ARM.fore, true), wrist: makeWrist(), flight: makeFlightFeathers() });

/** Throwable pear, and the same silhouette reused as a lantern. */
export function makePear() {
  const f = (x, y, z) => smin(smin(ball(x, y, z, 0, -0.012, 0, 0.062), ball(x, y, z, 0, 0.055, 0, 0.03), 0.055), limb(x, y, z, [0, 0.08, 0], [0.008, 0.115, 0], 0.006, 0.0055), 0.006);
  return paint(sculpt(f, { min: [-0.085, -0.1, -0.085], max: [0.085, 0.14, 0.085] }, 0.0095), (x, y, z, n) =>
    y > 0.09 ? C.stem : mix3(mix3([0.72, 0.74, 0.24], C.blush, smoothstep(0.1, 0.9, n[0]) * 0.75), C.stem, freckle(x, y, z) * 0.8));
}
