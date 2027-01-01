// Sculpts the player: a pear-bodied, flightless, legless bird. Every part faces -Z.
import { smin, lerp, smoothstep, mix3, noise, ellipsoid, ball, limb, clamp } from './math.js';
import { sculpt, paint, merge, lathe, place } from './sculpt.js';

const C = {
  green: [0.47, 0.63, 0.2], deep: [0.25, 0.42, 0.17], butter: [0.95, 0.87, 0.55], blush: [0.86, 0.42, 0.2],
  cream: [0.98, 0.94, 0.8], beak: [0.95, 0.56, 0.16], beakDark: [0.55, 0.24, 0.1], leaf: [0.34, 0.68, 0.16], stem: [0.38, 0.25, 0.14],
};
export const ARM = { shoulder: [0.2, -0.27, 0.01], upper: 0.31, fore: 0.31 };
export const LEAF_PIVOT = [0, 0.215, 0.02];

const freckle = (x, y, z) => smoothstep(0.72, 0.84, noise(x * 46, y * 46, z * 46)) * 0.35;
const feathery = (c, x, y, z) => { const v = 0.9 + 0.2 * noise(x * 60, y * 16, z * 60); return [c[0] * v, c[1] * v, c[2] * v]; };

/** Body: origin at the eyes, so it hangs below the head. */
function makeBody() {
  const f = (x, y, z) => {
    let d = smin(ellipsoid(x, y, z, 0, -0.515, 0.03, 0.272, 0.212, 0.25), ellipsoid(x, y, z, 0, -0.31, 0.02, 0.152, 0.16, 0.142), 0.16);
    d = smin(d, ellipsoid(x, y, z, 0, -0.5, -0.07, 0.18, 0.18, 0.17), 0.1);
    const ax = Math.abs(x);
    d = smin(d, ball(ax, y, z, 0.15, -0.28, 0.01, 0.068), 0.08);
    for (const [tx, ty] of [[0, -0.5], [0.075, -0.53]]) d = smin(d, limb(ax, y, z, [tx * 0.5, ty - 0.06, 0.2], [tx * 1.5, ty + 0.06, 0.37], 0.055, 0.03), 0.04);
    // Ragged ruff that hides the neck joint.
    const a = Math.atan2(x, -z), ruff = -0.2 - 0.03 * Math.abs(Math.sin(a * 5));
    return smin(d, ellipsoid(x, y, z, 0, ruff, 0.015, 0.148, 0.06, 0.14), 0.02);
  };
  const m = sculpt(f, { min: [-0.34, -0.8, -0.32], max: [0.34, -0.1, 0.46] }, 0.019);
  return paint(m, (x, y, z, n) => {
    const belly = smoothstep(0.1, -0.5, n[2] + Math.abs(x) * 1.2 + noise(x * 14, y * 14, 2) * 0.25 - 0.1);
    let c = mix3(mix3(C.green, C.deep, smoothstep(0.1, 0.4, z)), C.butter, belly);
    c = mix3(c, C.blush, smoothstep(0.35, 0.95, n[0] * 0.8 - n[2] * 0.3 - y * 0.35) * 0.5);
    if (y > -0.262) c = mix3(c, C.cream, 0.75 * smoothstep(-0.262, -0.24, y));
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
    const upper = smin(smin(ellipsoid(x, y, z, 0, -0.03, -0.165, 0.042, 0.037, 0.06), ellipsoid(x, y, z, 0, -0.045, -0.212, 0.027, 0.032, 0.035), 0.03), limb(x, y, z, [0, -0.055, -0.232], [0, -0.095, -0.226], 0.017, 0.006), 0.025);
    return Math.min(upper, ellipsoid(x, y, z, 0, -0.082, -0.172, 0.028, 0.016, 0.042));
  };
  const beak = paint(sculpt(beakShape, { min: [-0.07, -0.13, -0.28], max: [0.07, 0.03, -0.08] }, 0.0075), (x, y, z) =>
    mix3(C.beak, C.beakDark, Math.max(smoothstep(-0.06, -0.1, y), smoothstep(0.008, 0.003, Math.hypot(Math.abs(x) - 0.017, (y + 0.012), (z + 0.2) * 0.4)))));
  const stem = paint(sculpt((x, y, z) => smin(limb(x, y, z, [0, 0.19, 0.02], [0.012, 0.25, 0.028], 0.018, 0.011), limb(x, y, z, [0.012, 0.25, 0.028], [0.03, 0.272, 0.03], 0.011, 0.014), 0.01),
    { min: [-0.04, 0.16, -0.02], max: [0.07, 0.3, 0.07] }, 0.007), () => C.stem);
  return merge([head, beak, stem, makeEye(-1), makeEye(1)]);
}

/** The single pear leaf. Origin at its base so it can sway. */
function makeLeaf() {
  const pos = [], nor = [], idx = [], col = [], rows = 14, cols = 8, L = 0.165, W = 0.047;
  const point = (u, v) => { // u along the leaf, v across (-1..1)
    const w = W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.8), fold = Math.abs(v);
    return [-0.01 - u * L * 0.86, 0.03 + Math.sin(u * 2.1) * 0.062 + fold * w * 0.45, v * w + Math.sin(u * 3) * 0.008];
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

/** Wing-arm pieces run from the origin along -Z. */
function makeArm(length, fore) {
  const r0 = fore ? 0.046 : 0.06, r1 = fore ? 0.034 : 0.05;
  const f = (x, y, z) => {
    let d = limb(x, y, z, [0, 0, 0], [0, 0, -length], r0, r1);
    for (let i = 0; i < (fore ? 4 : 3); i++) { // trailing wing feathers
      const s = -length * (0.14 + i * 0.24);
      d = smin(d, limb(x, y, z, [0, -0.01, s], [0, -(fore ? 0.085 : 0.075) + i * 0.008, s + 0.075], 0.03, 0.013), 0.018);
    }
    return d;
  };
  const m = sculpt(f, { min: [-0.09, -0.13, -length - 0.07], max: [0.09, 0.09, 0.1] }, 0.0115);
  return paint(m, (x, y, z) => feathery(mix3(mix3(C.green, C.deep, smoothstep(-0.03, -0.085, y)), C.deep, fore ? smoothstep(-0.16, -length, z) * 0.6 : 0), x, y, z));
}

/** Right hand, palm down (-Y), feather-fingers forward (-Z), thumb towards -X. */
function makePalm() {
  const f = (x, y, z) => smin(smin(ellipsoid(x, y, z, 0, 0, 0, 0.047, 0.027, 0.053), limb(x, y, z, [0, 0, 0.03], [0, 0, 0.075], 0.03, 0.036), 0.03),
    limb(x, y, z, [-0.03, -0.004, 0.012], [-0.074, -0.014, -0.034], 0.018, 0.015), 0.02);
  return paint(sculpt(f, { min: [-0.11, -0.055, -0.08], max: [0.07, 0.055, 0.125] }, 0.0085), (x, y, z, n) =>
    feathery(mix3(mix3(C.deep, C.butter, smoothstep(0.1, -0.5, n[1])), C.butter, smoothstep(-0.045, -0.085, x)), x, y, z));
}
function makeFingers() { // origin at the knuckles so the fingers can curl
  const f = (x, y, z) => { let d = 9; for (const [a, b, l] of [[-0.03, -0.043, 0.068], [0, 0, 0.084], [0.03, 0.042, 0.066]]) d = smin(d, limb(x, y, z, [a, 0, 0.006], [b, -0.005, -l], 0.0175, 0.015), 0.009); return d; };
  return paint(sculpt(f, { min: [-0.075, -0.04, -0.12], max: [0.075, 0.04, 0.045] }, 0.0075), (x, y, z, n) =>
    feathery(mix3(mix3(C.deep, C.butter, smoothstep(0.1, -0.5, n[1])), C.butter, smoothstep(-0.05, -0.085, z)), x, y, z));
}

export const makeBirdParts = () => ({ body: makeBody(), head: makeHead(), leaf: makeLeaf(), upper: makeArm(ARM.upper, false), fore: makeArm(ARM.fore, true), palm: makePalm(), fingers: makeFingers() });

/** Throwable pear, and the same silhouette reused as a lantern. */
export function makePear() {
  const f = (x, y, z) => smin(smin(ball(x, y, z, 0, -0.012, 0, 0.062), ball(x, y, z, 0, 0.055, 0, 0.03), 0.055), limb(x, y, z, [0, 0.08, 0], [0.008, 0.115, 0], 0.006, 0.0055), 0.006);
  return paint(sculpt(f, { min: [-0.085, -0.1, -0.085], max: [0.085, 0.14, 0.085] }, 0.0095), (x, y, z, n) =>
    y > 0.09 ? C.stem : mix3(mix3([0.72, 0.74, 0.24], C.blush, smoothstep(0.1, 0.9, n[0]) * 0.75), C.stem, freckle(x, y, z) * 0.8));
}
