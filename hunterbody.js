// The hunter's look, built from the project's own concept drawing: a cracked skull with
// jagged jaws, a body half torn skin and half bare ribs, rags instead of legs, one arm
// ending in a blade and the other in long bony claws. Half old machine, half flesh: the bare
// side is a steel ribcage with a pump for a heart, and the eyes are human. It hauls itself along on its arms.
// It faces -Z. +X is its blade side, -X its ribs and claw side.
import { smin, limb, ellipsoid, ball, noise, mix3, smoothstep, clamp } from './math.js';
import { sculpt, paint, lathe, merge } from './sculpt.js';
import { toGeometry, worldMaterial } from './materials.js';
import { glowTexture } from './sky.js';

const BONE = [0.35, 0.325, 0.285], OLD = [0.19, 0.165, 0.145], INK = [0.2, 0.022, 0.022], SKIN = [0.18, 0.14, 0.128], DARK = [0.045, 0.012, 0.012], STEEL = [0.2, 0.215, 0.225], RUST = [0.24, 0.1, 0.045];
const UPPER = 0.78, FORE = 0.78, BLADE = 0.74, HAND = 0.5;
const hyp = Math.hypot;

/** glow(x,y,z) -> how brightly that point burns from within, 0..1 */
export function finish(mesh, painter, glow = () => 0) {
  paint(mesh, painter); mesh.bake = new Float32Array((mesh.pos.length / 3) * 4);
  for (let i = 0; i < mesh.pos.length / 3; i++) { const g = glow(mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]); mesh.bake.set([0.07 + g * 5, 0.07 + g * 1.5, 0.08 + g * 0.8, 1 - g], i * 4); }
  const n = mesh.pos.length / 3; mesh.kind = new Float32Array(n).fill(0.55 * 0.45); mesh.skin = new Float32Array(n).fill(10); // damp, leathery
  return mesh;
}
/** Old bone with red scratched into it, like the pen strokes of the drawing. */
function bone(x, y, z, red = 0) {
  let c = mix3(BONE, OLD, smoothstep(0.35, 0.75, noise(x * 11, y * 11, z * 11)));
  c = mix3(c, INK, smoothstep(0.66, 0.78, noise(x * 42, y * 9, z * 42)) * 0.55); return mix3(c, INK, clamp(red, 0, 1));
}
/** Old machine metal: cold grey, blooming with rust and oil. */
export function steel(x, y, z, dirt = 0) { const c = mix3(STEEL, RUST, smoothstep(0.48, 0.72, noise(x * 17, y * 17, z * 17) + dirt * 0.4)); const v = 0.75 + noise(x * 60, y * 60, z * 60) * 0.5; return mix3([c[0] * v, c[1] * v, c[2] * v], DARK, smoothstep(0.6, 0.8, noise(x * 9 + 4, y * 9, z * 9)) * 0.6); }
/** Thin curved razor teeth as real geometry, so every edge stays sharp. list = [[root, tip], ...]. */
export function blades(list, width = 0.0135, seed = 1) {
  const pos = [], nor = [], idx = [], deep = []; list.forEach(([a, b], n) => {
    const d = b.map((v, i) => v - a[i]), l = hyp(...d) || 1, u = d.map(v => v / l), out = hyp(a[0], a[2] + 0.02) || 1, f = [a[0] / out, 0, (a[2] + 0.02) / out], s = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], k = 0.75 + 0.5 * Math.abs(Math.sin((n + seed) * 7.7)), rows = 5;
    for (let face = 0; face < 4; face++) { const base = pos.length / 3, A = (face / 4) * 6.28319, B = ((face + 1) / 4) * 6.28319, m = (A + B) / 2, N = [0, 1, 2].map(i => s[i] * Math.cos(m) * 0.55 + f[i] * Math.sin(m)); const nl = hyp(...N) || 1;
      for (let r = 0; r <= rows; r++) { const t = r / rows, w = width * k * Math.pow(1 - t, 0.75), bend = -0.16 * l * t * t; for (const q of [A, B]) { for (let i = 0; i < 3; i++) pos.push(a[i] + d[i] * t + f[i] * bend + s[i] * Math.cos(q) * w + f[i] * Math.sin(q) * w * 0.42); nor.push(...N.map(v => v / nl)); deep.push(t); } if (r < rows) { const q = base + r * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3); } } }
  }); let i = 0; return finish({ pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }, (x, y, z) => { const t = deep[i++], c = mix3([0.24, 0.05, 0.035], [0.5, 0.44, 0.33], smoothstep(0, 0.35, t)); return mix3(c, [0.33, 0.05, 0.04], smoothstep(0.62, 0.8, noise(x * 70, y * 30, z * 70)) * 0.7); });
}
const arc = (i, n) => { const a = ((i / (n - 1)) * 2 - 1) * 1.05; return [Math.sin(a) * 0.125, -Math.cos(a) * 0.15 + 0.005]; };

// ---- Head. Origin is the middle of the skull; the jaw hinges separately. ----
const CRACK = [[0.02, 0.235, -0.02], [0.05, 0.19, -0.12], [0.035, 0.14, -0.155], [0.085, 0.1, -0.16]];
const EYE = [0.08, 0.034, -0.118], EYE_SIZE = 0.0345;
/** Torn lids, half closed over the eye. Fixed to the skull while the eye turns underneath. */
function makeLids() {
  return [-1, 1].map(s => { const c = [s * EYE[0], EYE[1] + (s < 0 ? 0.006 : 0), EYE[2]], f = (x, y, z) => { const r = hyp(x - c[0], y - c[1], z - c[2]), rag = (noise(x * 120, 3, z * 120) - 0.5) * 0.008, tilt = (x - c[0]) * s * 0.36, top = y - c[1] - 0.0095 - tilt + rag, low = -(y - c[1]) - 0.0185 + rag; return Math.max(Math.abs(r - EYE_SIZE - 0.0055) - 0.0034, -Math.max(top, low), z - c[2] - 0.012); };
    return finish(sculpt(f, { min: c.map(v => v - 0.05), max: c.map(v => v + 0.05) }, 0.0042), (x, y, z) => mix3([0.17, 0.075, 0.062], [0.07, 0.016, 0.016], noise(x * 90, y * 40, z * 90))); });
}
/** Rows of razor teeth, each tucked behind the last. way: -1 hangs down, 1 stands up. */
export function toothRows(rows, way) { const list = []; rows.forEach(([n, scale, y, long, back], k) => { for (let i = 0; i < n; i++) { const [x, z] = arc(i + (k % 2) * 0.5, n + (k % 2)), l = long * [0.75, 1, 0.68, 0.95, 0.62][(i + k) % 5]; list.push([[x * scale, y, z * scale + back], [x * scale * 0.97, y + way * l, z * scale + back + way * 0.004]]); } }); return list; }
function makeSkull() {
  const upper = toothRows([[11, 1, -0.095, 0.1, 0], [10, 0.76, -0.092, 0.075, 0.006], [7, 0.54, -0.088, 0.055, 0.012]], -1);
  const plate = (x, y, z) => Math.max(ellipsoid(x, y, z, 0, 0.075, 0.025, 0.186, 0.173, 0.208), 0.045 - x, 0.085 - y - z * 0.25, -ellipsoid(x, y, z, 0, 0.075, 0.025, 0.165, 0.15, 0.187)); // a steel patch bolted over half the dome
  const bolts = (x, y, z) => { let d = 9; for (const [a, b, c] of [[0.07, 0.205, -0.085], [0.135, 0.145, -0.085], [0.06, 0.24, 0.03], [0.15, 0.155, 0.03], [0.17, 0.11, -0.02]]) d = Math.min(d, ball(x, y, z, a, b, c, 0.0125)); return d; };
  const crack = (x, y, z) => { let d = 9; for (let i = 0; i < 3; i++) d = Math.min(d, limb(x, y, z, CRACK[i], CRACK[i + 1], 0.007, 0.007)); return d; };
  const socket = (x, y, z) => { const ax = Math.abs(x); return ellipsoid(x, y, z, x < 0 ? -0.08 : 0.08, 0.035 + (x < 0 ? 0.008 : 0), -0.165, 0.052 + (x < 0 ? 0 : 0.008), 0.056 - ax * 0.05, 0.085); };
  const nose = (x, y, z) => limb(Math.abs(x), y, z, [0.006, -0.015, -0.17], [0.019, -0.055, -0.185], 0.008, 0.015);
  const throat = (x, y, z) => ellipsoid(x, y, z, 0, -0.16, 0.03, 0.125, 0.135, 0.035); // darkness behind the teeth
  const shape = (x, y, z) => {
    const ax = Math.abs(x); let d = smin(ellipsoid(x, y, z, 0, 0.075, 0.025, 0.178, 0.165, 0.2), ellipsoid(ax, y, z, 0.07, 0.085, -0.09, 0.095, 0.05, 0.075), 0.06);      // dome and heavy brow
    d = smin(d, ellipsoid(x, y, z, 0, -0.055, -0.07, 0.125, 0.065, 0.095), 0.06);                                                                                 // upper jaw
    d = smin(d, limb(ax, y, z, [0.14, -0.005, -0.085], [0.145, -0.03, 0.05], 0.022, 0.02), 0.035);                                                                 // cheekbones
    d += (noise(x * 16, y * 16, z * 16) - 0.5) * 0.014;
    d = Math.max(d, -socket(x, y, z), -nose(x, y, z), -crack(x, y, z)); d = Math.max(d, -ellipsoid(x, y, z, 0, -0.16, -0.04, 0.095, 0.1, 0.1));
    return Math.min(d, throat(x, y, z), plate(x, y, z), bolts(x, y, z));
  };
  return merge([blades(upper), ...makeLids(), finish(sculpt(shape, { min: [-0.23, -0.32, -0.25], max: [0.23, 0.28, 0.27] }, 0.0122), (x, y, z) => {
    if (plate(x, y, z) < 0.006 || bolts(x, y, z) < 0.006) return steel(x, y, z, smoothstep(0.02, 0, bolts(x, y, z))); if (throat(x, y, z) < 0.006) return DARK; if (y < -0.11) return bone(x, y, z, smoothstep(-0.15, -0.1, y) * 0.75);
    const hollow = Math.max(smoothstep(0.016, 0, socket(x, y, z)), smoothstep(0.012, 0, nose(x, y, z))), c = bone(x, y, z, smoothstep(0.022, 0.004, crack(x, y, z)) + smoothstep(0.045, 0.012, socket(x, y, z)) * 0.5); return mix3(c, DARK, hollow);
  })]);
}
const JAW_HINGE = [0, -0.055, 0.03];
function makeJaw() { // origin at the hinge
  const lower = toothRows([[10, 0.92, -0.125, 0.098, -0.03], [9, 0.7, -0.122, 0.07, -0.026], [6, 0.48, -0.12, 0.05, -0.02]], 1);
  const shape = (x, y, z) => { const ax = Math.abs(x); let d = smin(limb(ax, y, z, [0.135, 0, 0], [0.112, -0.13, -0.05], 0.022, 0.026), limb(ax, y, z, [0.112, -0.13, -0.05], [0, -0.15, -0.185], 0.026, 0.034), 0.03); d = smin(d, ellipsoid(x, y, z, 0, -0.165, -0.1, 0.085, 0.022, 0.09), 0.03); return d + (noise(x * 18, y * 18, z * 18) - 0.5) * 0.01; };
  return merge([blades(lower, 0.0135, 5), finish(sculpt(shape, { min: [-0.19, -0.23, -0.26], max: [0.19, 0.05, 0.06] }, 0.0115), (x, y, z) => mix3(bone(x, y, z, smoothstep(0.03, 0.008, Math.abs(y + 0.115)) * 0.5), DARK, smoothstep(0.02, 0.006, ellipsoid(x, y, z, 0, -0.15, -0.085, 0.07, 0.02, 0.075))))]);
}

/** A wet human eyeball looking along -Z. iris = its colour; a pinprick pupil. */
export function makeEyeball(r, iris = [0.3, 0.42, 0.46], pin = 0.17) {
  const rows = 26, out = []; for (let i = 0; i <= rows; i++) { const a = (i / rows) * Math.PI, bulge = 1 + 0.07 * smoothstep(0.55, 0, a); out.push([Math.sin(a) * r * bulge + 1e-5, Math.cos(a) * r * bulge]); } out.reverse(); const m = lathe(out, 30);
  for (const k of ['pos', 'nor']) for (let i = 0; i < m[k].length; i += 3) { const y = m[k][i + 1]; m[k][i + 1] = m[k][i + 2]; m[k][i + 2] = -y; }
  const done = finish(m, (x, y, z) => { const a = Math.atan2(hyp(x, y), -z), t = Math.atan2(y, x); if (a < pin) return [0.008, 0.006, 0.008]; if (hyp(x + r * 0.17, y - r * 0.2) < r * 0.065 && z < 0) return [0.9, 0.92, 0.9]; if (a < 0.52) return mix3(mix3(iris, [0.6, 0.66, 0.55], smoothstep(0.34, pin, a) * 0.5), [0.03, 0.05, 0.06], Math.max(smoothstep(0.42, 0.52, a), 0.35 * Math.pow(Math.abs(Math.sin(t * 17)), 3)));
    const vein = Math.pow(1 - Math.abs(Math.sin(t * 6.5 + noise(x * 90, y * 90, z * 90) * 3.2)), 7) * smoothstep(0.55, 1.5, a); return mix3(mix3([0.6, 0.56, 0.47], [0.42, 0.13, 0.1], smoothstep(0.55, 1.5, a) * 0.8), [0.34, 0.015, 0.015], clamp(vein * 1.5, 0, 0.95)); });
  for (let i = 0; i < done.bake.length; i += 4) { done.bake[i] = 0.24; done.bake[i + 1] = 0.22; done.bake[i + 2] = 0.19; done.bake[i + 3] = 0.8; } return done; // wet: catches a little more light than bone does
}

// ---- Body. Origin is the middle of the chest. ----
function makeTorso() {
  const ribs = []; for (let i = 0; i < 8; i++) { const y = 0.36 - i * 0.087, w = [0.2, 0.245, 0.265, 0.27, 0.262, 0.245, 0.215, 0.18][i], end = i < 6 ? -0.02 : -0.12; const p = [[0, y, 0.12], [-w * 0.75, y + 0.02, 0.1], [-w, y - 0.025, -0.01], [-w * 0.72, y - 0.065, -0.125], [end, y - 0.085 + (i > 5 ? 0.03 : 0), -0.155]]; for (let k = 0; k < 4; k++) ribs.push([p[k], p[k + 1], y]); }
  const spikes = [[[-0.1, 0.42, 0.02], [-0.17, 0.68, 0.0]], [[-0.17, 0.4, 0.02], [-0.33, 0.66, 0.03]], [[-0.22, 0.38, 0.03], [-0.42, 0.55, 0.06]], [[0.2, 0.41, 0.03], [0.36, 0.52, 0.03]], [[-0.06, 0.42, 0.08], [-0.05, 0.6, 0.15]]];
  const wound = (x, y, z) => ellipsoid(x, y, z, 0.13, 0.2, -0.17, 0.062, 0.075, 0.07), slash = (x, y, z) => limb(x, y, z, [0.075, -0.03, -0.175], [0.13, -0.12, -0.17], 0.018, 0.008);
  const tornEdge = (x, y, z) => x + 0.015 - 0.05 * (noise(3, y * 9, z * 5) - 0.5) - Math.max(-y - 0.1, 0) * -0.35; // skin stops raggedly where the ribs begin, sweeping across lower down
  const hem = (x, z) => -0.44 - 0.1 * Math.abs(((x * 7 + z * 3 + 9) % 1) - 0.5) - 0.06 * noise(x * 20, 1, z * 20);
  const hide = (x, y, z) => { let d = smin(ellipsoid(x, y, z, 0.01, 0.12, -0.01, 0.262, 0.33, 0.168), ellipsoid(x, y, z, 0.03, -0.26, 0, 0.2, 0.3, 0.14), 0.12) + (noise(x * 34, y * 4, z * 34) - 0.5) * 0.028; return Math.max(d, -tornEdge(x, y, z) * 0.8, (hem(x, z) - y) * 0.7, -wound(x, y, z), -slash(x, y, z)); };
  const bones = (x, y, z) => {
    let d = 9; if (x < 0.06) for (const [a, b, ry] of ribs) if (Math.abs(y - ry) < 0.2) d = Math.min(d, limb(x, y, z, a, b, 0.0175, 0.0165));
    const v = clamp(Math.round((y + 0.5) / 0.072), 0, 13) * 0.072 - 0.5; d = smin(d, Math.min(ellipsoid(x, y, z, 0, v, 0.125, 0.043, 0.027, 0.036), limb(x, y, z, [0, v, 0.14], [0, v - 0.02, 0.205], 0.014, 0.006)), 0.012); d = smin(d, limb(x, y, z, [0, -0.5, 0.12], [0, 0.45, 0.12], 0.021, 0.021), 0.01);
    d = smin(d, limb(x, y, z, [-0.02, 0.3, -0.155], [-0.03, -0.16, -0.162], 0.026, 0.017), 0.015);                                                        // breastbone
    d = smin(d, limb(Math.abs(x), y, z, [0.02, 0.35, -0.12], [0.29, 0.4, 0.02], 0.022, 0.03), 0.02);                                                        // collarbones
    for (const [a, b] of spikes) d = smin(d, limb(x, y, z, a, b, 0.03, 0.004), 0.015); return d;
  };
  // The machine inside: a pump where a heart should be, two pistons, a cog, hoses running under the skin.
  const machine = (x, y, z) => {
    if (x > 0.12) return 9; let d = Math.min(limb(x, y, z, [-0.075, 0.13, -0.045], [-0.075, 0.27, -0.03], 0.055, 0.05), ball(x, y, z, -0.075, 0.1, -0.05, 0.066)); for (const h of [0.15, 0.19, 0.23]) d = Math.min(d, Math.max(hyp(x + 0.075, z + 0.038) - 0.066, Math.abs(y - h) - 0.008));
    d = Math.min(d, limb(x, y, z, [-0.165, 0.28, 0.03], [-0.165, 0.04, 0.02], 0.026, 0.026), limb(x, y, z, [-0.165, 0.05, 0.02], [-0.13, -0.2, 0.02], 0.013, 0.013)); const a = Math.atan2(y + 0.1, x + 0.06); d = Math.min(d, Math.max(hyp(x + 0.06, y + 0.1) - 0.07 - (Math.sin(a * 11) > 0 ? 0.013 : 0), Math.abs(z + 0.04) - 0.014, 0.018 - hyp(x + 0.06, y + 0.1)));
    for (const [p, q, e] of [[[-0.06, 0.1, -0.1], [-0.16, -0.05, -0.09], [-0.05, -0.32, -0.04]], [[-0.03, 0.27, -0.03], [-0.19, 0.33, -0.05], [-0.22, 0.14, 0.03]], [[-0.1, 0.06, -0.06], [0.01, -0.06, -0.1], [-0.02, -0.38, 0]]]) d = Math.min(d, limb(x, y, z, p, q, 0.0155, 0.0155), limb(x, y, z, q, e, 0.0155, 0.0155)); return d;
  };
  return finish(sculpt((x, y, z) => Math.min(hide(x, y, z), bones(x, y, z), machine(x, y, z)), { min: [-0.46, -0.6, -0.24], max: [0.42, 0.72, 0.25] }, 0.0172), (x, y, z) => {
    const b = bones(x, y, z), h = hide(x, y, z), g = machine(x, y, z); if (g < b && g < h) { const pump = hyp(x + 0.075, y - 0.13, z + 0.045) < 0.085; return mix3(steel(x, y, z, 0.2), INK, pump ? 0.55 : 0.12); } if (b < h) return y > 0.44 ? bone(x, y, z, smoothstep(0.5, 0.72, y) * 0.9) : mix3(steel(x, y, z), INK, smoothstep(0.62, 0.78, noise(x * 20, y * 20, z * 20)) * 0.6); // steel ribs, bone spikes
    let c = mix3(SKIN, OLD, noise(x * 6, y * 3, z * 6) * 0.7); c = mix3(c, INK, smoothstep(0.55, 0.72, noise(x * 46, y * 2.5, z * 46)) * 0.7); // long downward streaks
    return mix3(c, DARK, Math.max(smoothstep(0.02, 0.002, wound(x, y, z)), smoothstep(0.014, 0.001, slash(x, y, z)), smoothstep(0.03, 0.004, tornEdge(x, y, z)) * 0.8, smoothstep(0.07, 0, y - hem(x, z)) * 0.7));
  });
}
function makeRags() { // everything hanging where legs should be. Origin at the waist.
  const strands = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.05 + (i % 4) * 0.032, x = Math.cos(a) * r * 1.35 + 0.02, z = Math.sin(a) * r, l = 0.24 + ((i * 37) % 11) * 0.026; strands.push([[x, 0.06, z], [x * 1.1 + Math.sin(i) * 0.02, -l * 0.55, z], [x * 1.05 + Math.sin(i * 1.7) * 0.05, -l, z * 1.1]]); }
  const a = [0.13, 0.03, -0.03], b = [0.155, -0.44, -0.05];
  const dangling = (x, y, z) => smin(limb(x, y, z, a, b, 0.017, 0.014), Math.min(ball(x, y, z, b[0] - 0.02, b[1] - 0.015, b[2], 0.031), ball(x, y, z, b[0] + 0.022, b[1] - 0.012, b[2], 0.031)), 0.014);
  const f = (x, y, z) => { let d = 9; for (const [p, q, r] of strands) d = Math.min(d, limb(x, y, z, p, q, 0.02, 0.014), limb(x, y, z, q, r, 0.014, 0.004)); return Math.min(d, dangling(x, y, z)); };
  return finish(sculpt(f, { min: [-0.28, -0.56, -0.25], max: [0.3, 0.1, 0.25] }, 0.0165), (x, y, z) => dangling(x, y, z) < 0.006 ? bone(x, y, z) : mix3(mix3(SKIN, INK, 0.45 + 0.4 * noise(x * 30, y * 5, z * 30)), DARK, smoothstep(-0.1, -0.5, y) * 0.7));
}
const NECK = 0.44;
function makeNeck() { // runs along -Z from the shoulders to the skull; +Y is the nape
  const L = NECK, cords = [[0.085, -0.01, 0.055, -0.02, 0.026], [0.055, -0.07, 0.036, -0.045, 0.021], [0.07, 0.04, 0.05, 0.03, 0.02]];
  const spine = (x, y, z) => { const v = clamp(Math.round(-z / 0.058), 0, 8) * -0.058; let d = smin(ellipsoid(x, y, z, 0, 0.02, v, 0.052, 0.046, 0.023), limb(x, y, z, [0, 0.02, 0], [0, 0.02, -L], 0.03, 0.028), 0.014); return smin(d, limb(x, y, z, [0, 0.05, v], [0, 0.115, v + 0.014], 0.015, 0.004), 0.012); };
  const flesh = (x, y, z) => { const ax = Math.abs(x); let d = limb(x, y, z, [0, -0.05, 0.02], [0, -0.035, -L], 0.027, 0.023) + Math.sin(z * 190) * 0.0025; cords.forEach(([x0, y0, x1, y1, r], i) => { if (x < 0 && i === 2) return; d = smin(d, limb(ax, y, z, [x0, y0, 0.04], [x1, y1, -L], r, r * 0.8), 0.008); }); return d; };
  return finish(sculpt((x, y, z) => smin(spine(x, y, z), flesh(x, y, z), 0.006), { min: [-0.12, -0.11, -L - 0.04], max: [0.12, 0.14, 0.08] }, 0.0125), (x, y, z) => flesh(x, y, z) < spine(x, y, z) ? mix3(mix3(SKIN, INK, smoothstep(0.35, 0.65, noise(x * 50, y * 50, z * 7)) * 0.85), DARK, 0.25) : bone(x, y, z));
}

// ---- Arms. Every piece runs from the origin along -Z. ----
function makeBone(length, fleshy) {
  const r = fleshy ? 0.036 : 0.021, f = (x, y, z) => { let d = limb(x, y, z, [0, 0, 0], [0, 0, -length], r * 1.05, r * 0.9); if (fleshy) d = smin(d, ellipsoid(x, y, z, 0, -0.01, -length * 0.42, 0.05, 0.047, length * 0.34), 0.03); d = smin(d, Math.min(ball(x, y, z, 0.014, 0.01, 0, 0.044), ball(x, y, z, -0.012, 0, -length, 0.04)), 0.03); return d + (noise(x * 30, y * 30, z * 7) - 0.5) * 0.012; };
  return finish(sculpt(f, { min: [-0.085, -0.085, -length - 0.06], max: [0.085, 0.085, 0.07] }, fleshy ? 0.017 : 0.0145), (x, y, z) => { const joint = Math.max(smoothstep(-0.075, -0.015, z), smoothstep(-length + 0.075, -length + 0.015, z)) * 0.85; return fleshy ? mix3(mix3(SKIN, INK, smoothstep(0.5, 0.7, noise(x * 40, y * 40, z * 4)) * 0.75), INK, joint) : bone(x, y, z, joint); });
}
/** The bare arm: two thin rods, a hydraulic ram and bolted hinges. */
function makeRam(length) {
  const f = (x, y, z) => { let d = Math.min(limb(Math.abs(x), y, z, [0.021, 0, 0], [0.017, 0, -length], 0.0105, 0.0095), limb(x, y, z, [0, 0.034, -length * 0.08], [0, 0.03, -length * 0.55], 0.0195, 0.0195), limb(x, y, z, [0, 0.03, -length * 0.5], [0, 0.012, -length * 0.97], 0.0095, 0.0095)); for (const e of [0, -length]) d = Math.min(d, Math.max(hyp(y, z - e) - 0.039, Math.abs(x) - 0.031), Math.max(hyp(y, z - e) - 0.017, Math.abs(x) - 0.045)); for (const e of [-length * 0.3, -length * 0.7]) d = Math.min(d, Math.max(Math.abs(x) - 0.032, Math.abs(y) - 0.011, Math.abs(z - e) - 0.016)); return Math.min(d, limb(x, y, z, [-0.03, -0.02, 0], [-0.05, -0.05, -length * 0.5], 0.0085, 0.0085), limb(x, y, z, [-0.05, -0.05, -length * 0.5], [-0.025, -0.015, -length], 0.0085, 0.0085)); };
  return finish(sculpt(f, { min: [-0.085, -0.085, -length - 0.06], max: [0.085, 0.085, 0.07] }, 0.0112), (x, y, z) => mix3(steel(x, y, z, Math.max(smoothstep(-0.08, 0, z), smoothstep(-length + 0.08, -length, z)) * 0.3), INK, smoothstep(0.66, 0.8, noise(x * 24, y * 24, z * 12)) * 0.7));
}
function makeBlade() {
  const L = BLADE, f = (x, y, z) => { const t = clamp(-z / L, 0, 1), c = -0.05 * Math.sin(t * 2.6), w = 0.044 * Math.pow(1 - t, 0.6) * (0.55 + Math.min(t * 3, 1) * 0.5) + 0.003; const d = hyp(x / 0.34, (y - c)) - w; return Math.max(d * 0.42, -z - L, z - 0.03); };
  return finish(sculpt((x, y, z) => smin(f(x, y, z), ball(x, y, z, 0, 0, 0, 0.04), 0.03), { min: [-0.06, -0.12, -L - 0.02], max: [0.06, 0.07, 0.06] }, 0.0105), (x, y, z) => bone(x, y, z, smoothstep(-L * 0.45, -L, z) * 0.95 + smoothstep(-0.06, 0, z) * 0.8));
}
function makeClaw() {
  const fingers = [[-0.075, 0.3, -0.05, 0.13], [-0.033, 0.41, -0.022, 0.16], [0.01, 0.45, 0.004, 0.17], [0.05, 0.42, 0.03, 0.16], [0.088, 0.33, 0.06, 0.14]], segs = [];
  for (const [x, l, out, bend] of fingers) { const k = x < -0.06 ? -0.03 : -0.1; segs.push([[x * 0.45, 0, -0.01], [x, 0.012, k], 0.013, 0.014], [[x, 0.012, k], [x + out * 0.6, 0.03, -l * 0.56], 0.0155, 0.0135], [[x + out * 0.6, 0.03, -l * 0.56], [x + out, 0.03 - bend * 0.35, -l], 0.0145, 0.0025]); }
  const f = (x, y, z) => { let d = ellipsoid(x, y, z, 0, 0, 0, 0.045, 0.03, 0.035); for (const [a, b, p, q] of segs) d = smin(d, limb(x, y, z, a, b, p, q), 0.007); return d; };
  return finish(sculpt(f, { min: [-0.17, -0.06, -HAND], max: [0.19, 0.08, 0.06] }, 0.0105), (x, y, z) => bone(x, y, z, smoothstep(-0.27, -0.42, z) * 0.9 + smoothstep(0.03, 0.012, Math.abs(z + 0.1)) * 0.5));
}

export const hunterParts = () => ({ skull: makeSkull(), jaw: makeJaw(), torso: makeTorso(), rags: makeRags(), neck: makeNeck(), fleshUpper: makeBone(UPPER, true), fleshFore: makeBone(FORE, true), boneUpper: makeRam(UPPER), boneFore: makeRam(FORE), eye: makeEyeball(EYE_SIZE), blade: makeBlade(), claw: makeClaw() });

let built = null;
export class HunterBody {
  constructor(scene) {
    const geo = built || (built = Object.fromEntries(Object.entries(hunterParts()).map(([k, m]) => [k, toGeometry(m)]))); // shared by every copy of it
    const skin = worldMaterial({ light: { value: 1 } }), close = worldMaterial({ light: { value: 2.6 } }); this.skin = skin;
    close.transparent = true; close.fog = false; this.close = close; /* jumpscare skin: drawn over the darkness, lit from within */ this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const add = k => { const m = new THREE.Mesh(geo[k], skin); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; };
    this.head = add('skull'); this.jaw = add('jaw'); this.torso = add('torso'); this.rags = add('rags'); this.neck = add('neck'); this.eyes = [add('eye'), add('eye')];
    // Order matches hunter.feet: first the blade arm (+X), then the clawed arm (-X).
    this.arms = [{ side: 1, upper: add('fleshUpper'), fore: add('fleshFore'), end: add('blade'), length: BLADE, reach: 0 }, { side: -1, upper: add('boneUpper'), fore: add('boneFore'), end: add('claw'), length: HAND * 0.93, reach: 0 }];
    const glow = glowTexture([[0, 'rgba(255,225,205,.2)'], [0.3, 'rgba(255,190,170,.06)'], [1, 'rgba(255,20,10,0)']]); // two wet glints in the mist before you see the rest
    this.halo = [-1, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); s.scale.setScalar(0.26); this.group.add(s); return s; });
    this.v = Array.from({ length: 12 }, () => new THREE.Vector3()); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.time = 0; this.open = 0.1; this.swing = [0, 0]; this.twitch = 0; this.pain = 0; this.scaring = false;
  }

  update(dt, h, player) {
    this.time += h.frozen ? 0 : dt; this.group.visible = h.state !== 'buried'; if (!this.group.visible) return;
    const [shoulder, tip, wrist, elbow, dir, pole, x, y, z, a, b] = this.v, T = this.time, hunting = h.state === 'hunt', c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    // Body leans into the chase and rolls from arm to arm as it drags itself.
    const held = h.frozen, idle = h.idle && h.idle.kind, fury = h.fury; const roll = h.roll + ((1 - Math.cos(h.feet[0].t * 6.283)) - (1 - Math.cos(h.feet[1].t * 6.283))) * 0.07 + (idle === 'twitch' ? Math.sin(T * 38) * 0.06 : 0);
    this.torso.position.set(...h.pos); this.torso.quaternion.setFromEuler(this.e.set(-h.lean, h.yaw, roll + Math.sin(T * 1.7) * 0.03));
    if (h.stun > 0) this.twitch = Math.sin(h.stun * 9) * 0.6; // reeling
    const fast = (h.vel[0] * -s + h.vel[1] * -c), k = 1 - Math.exp(-4 * dt); this.swing[0] += (clamp(fast * 0.22, -0.7, 0.7) - this.swing[0]) * k; this.swing[1] += (roll * 2.5 + Math.sin(T * 1.9) * 0.07 - this.swing[1]) * k;
    this.rags.position.copy(a.set(0.01, -0.43, 0.01).applyQuaternion(this.torso.quaternion).add(this.torso.position)); this.rags.quaternion.setFromEuler(this.e.set(this.swing[0], h.yaw, this.swing[1])); // trails behind

    // The head jerks now and then, like something on strings.
    if (!held && (this.pain -= dt) < 0) { this.pain = 0.5 + ((T * 7.3) % 1) * 2.4; this.twitch = (((T * 13.7) % 1) - 0.5) * (hunting ? 0.9 : 0.5); }
    if (idle === 'crack') this.twitch += (Math.sin(Math.min(h.idle.t, 1.2) * 2.6) * 2.6 - this.twitch) * (1 - Math.exp(-7 * dt)); if (idle === 'listen') this.twitch += (0.75 * Math.sign(Math.sin(T * 1.6)) - this.twitch) * (1 - Math.exp(-5 * dt)); if (idle === 'twitch' && !held) this.twitch = Math.sin(T * 29) * 0.5; // its neck turns much further than a neck should
    const scan = h.yaw + Math.sin(T * (idle === 'peer' ? 2.6 : 0.7)) * 0.8, low = idle === 'sniff' ? 1.6 + Math.sin(T * 11) * 0.12 : idle === 'peer' ? 0.9 : 0.3, look = hunting || h.sees ? player : [h.head[0] - Math.sin(scan), h.head[1] - low, h.head[2] - Math.cos(scan)];
    this.open += ((fury > 0 ? 1 : fury < 0 ? 0.1 : idle === 'twitch' ? 0.5 + Math.sin(T * 31) * 0.3 : hunting ? 0.62 + Math.sin(T * 9) * 0.07 : 0.3 + Math.max(0, Math.sin(T * 1.1)) * 0.14) - this.open) * (1 - Math.exp(-9 * dt)); this.face(h.head, look, this.twitch, 1 - Math.exp(-9 * dt), this.open);
    this.stare(hunting || h.sees ? player : look, dt, held);
    a.set(0, 0.42, 0.1).applyQuaternion(this.torso.quaternion).add(this.torso.position); b.set(0, -0.07, 0.09).applyQuaternion(this.head.quaternion).add(this.head.position); this.aim(this.neck, a, b, NECK, pole.set(s, 0.4, c), x, y, z);

    this.arms.forEach((arm, i) => {
      const f = h.feet[i], side = arm.side; shoulder.set(side * 0.29, 0.39, 0.02).applyQuaternion(this.torso.quaternion).add(this.torso.position); tip.set(...f.pos);
      // Close to you, the clawed hand comes off the ground and reaches for your face.
      arm.reach = side < 0 ? h.grab : 0; if (fury && !(side < 0 && h.grab > 0.3)) { const up = fury < 0 ? -fury : fury * 0.8, ahead = fury < 0 ? 0.15 : 1.15; tip.lerp(a.set(h.pos[0] + side * c * 0.55 - s * ahead, h.pos[1] + (fury < 0 ? 1.5 : 0.5), h.pos[2] - side * s * 0.55 - c * ahead), up); } if (arm.reach) tip.set(...h.claw); // exactly where the hitbox is
      const stretch = 1 + h.stretch * 0.16, L = arm.length * stretch; // everything lengthens when it grows
      dir.set(side * c * 0.3 + s * 0.12, 1, -side * s * 0.3 + c * 0.12).normalize(); b.copy(shoulder).sub(tip).normalize(); dir.addScaledVector(b.sub(dir), arm.reach).normalize(); wrist.copy(tip).addScaledVector(dir, L);
      dir.copy(wrist).sub(shoulder); const l = Math.max(dir.length(), 0.01), g = Math.max(1, l / ((UPPER + FORE) * 0.96)), U = UPPER * g, W = FORE * g; dir.divideScalar(l);
      const along = clamp((U * U - W * W + l * l) / (2 * l), -U, U), out = Math.sqrt(Math.max(U * U - along * along, 0)); pole.set(side * c * 1 + s * 0.35, 0.55, -side * s * 1 + c * 0.35); pole.addScaledVector(dir, -pole.dot(dir)).normalize(); elbow.copy(shoulder).addScaledVector(dir, along).addScaledVector(pole, out);
      this.aim(arm.upper, shoulder, elbow, UPPER, pole, x, y, z); this.aim(arm.fore, elbow, wrist, FORE, pole, x, y, z); this.aim(arm.end, wrist, tip, arm.length, pole.set(-s * (1 - arm.reach), arm.reach, -c * (1 - arm.reach)), x, y, z);
    });
  }

  face(at, look, tilt, ease, open) {
    const d = this.v[11]; d.set(look[0] - at[0], look[1] - at[1], look[2] - at[2]); const yaw = Math.atan2(-d.x, -d.z), pitch = clamp(Math.atan2(d.y, hyp(d.x, d.z)), -0.9, 0.9);
    this.head.position.set(...at); this.head.quaternion.slerp(this.q.setFromEuler(this.e.set(pitch, yaw, tilt)), ease);
    this.jaw.position.copy(d.set(JAW_HINGE[0], JAW_HINGE[1] - open * 0.09, JAW_HINGE[2] - open * 0.03).applyQuaternion(this.head.quaternion).add(this.head.position)); this.jaw.quaternion.copy(this.head.quaternion).multiply(this.q.setFromAxisAngle(d.set(1, 0, 0), -open));
    this.halo.forEach((s, i) => s.position.copy(d.set((i ? 1 : -1) * EYE[0], EYE[1], EYE[2] - 0.06).applyQuaternion(this.head.quaternion).add(this.head.position)));
  }

  /** Human eyes roll in their sockets and lock on to you a moment before the head does. */
  stare(at, dt, still = false) {
    this.eyes.forEach((eye, i) => { const d = this.v[11]; eye.position.copy(d.set((i ? 1 : -1) * EYE[0], EYE[1] + (i ? 0 : 0.006), EYE[2]).applyQuaternion(this.head.quaternion).add(this.head.position)); d.set(at[0], at[1], at[2]).sub(eye.position); const yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, hyp(d.x, d.z)), odd = still ? 0 : Math.sin(this.time * (i ? 3.1 : 2.3)) * 0.05; eye.quaternion.slerp(this.q.setFromEuler(this.e.set(pitch + odd, yaw + odd * (i ? 1 : -1), 0)), 1 - Math.exp(-22 * dt)); });
  }

  dress(scare) { // swaps between walking about and the jumpscare
    const shown = [this.head, this.jaw, this.neck, ...this.eyes, this.arms[1].fore, this.arms[1].end]; if (scare === this.scaring) return; this.scaring = scare;
    for (const m of this.group.children) { if (!m.geometry || m.isSprite || this.halo.includes(m)) continue; m.material = scare && shown.includes(m) ? this.close : this.skin; m.visible = !scare || shown.includes(m); m.renderOrder = scare ? 57 : 0; m.castShadow = !scare; }
    this.halo.forEach(h => { h.visible = !scare; });
  }

  /**
   * The moment it gets you. t runs 0..1: it bursts up out of the dark, jaw tearing open and
   * its clawed hand closing on you. eye/q = where you are and which way you look.
   */
  lunge(t, eye, q) {
    const [, tip, wrist, , d, pole, x, y, z, a, b] = this.v, view = (v, px, py, pz) => v.set(px, py, pz).applyQuaternion(q).add(eye); this.group.visible = true; this.dress(true);
    const rush = 1 - Math.pow(1 - clamp(t / 0.22, 0, 1), 3), shake = clamp((t - 0.15) * 6, 0, 1) * 0.014, j = k => Math.sin(t * k) * shake;
    view(a, j(150), -0.5 * (1 - rush) - 0.02 + j(173), -(1.5 - 1.02 * rush) + 0.09 * clamp((t - 0.6) * 2.5, 0, 1)); // ends right in your face
    this.face([a.x, a.y, a.z], [eye.x, eye.y, eye.z], 0.3 * (1 - rush) + 0.1 + j(97) * 4, 1, 0.15 + 0.85 * clamp((t - 0.1) / 0.25, 0, 1));
    this.stare([eye.x, eye.y, eye.z], 1);
    view(b, 0, -1.25, -(1.7 - 0.7 * rush)); this.aim(this.neck, b, d.set(0, -0.07, 0.09).applyQuaternion(this.head.quaternion).add(this.head.position), NECK, pole.set(0, 0, 1).applyQuaternion(q), x, y, z);
    const g = clamp((t - 0.12) / 0.3, 0, 1), close = g * g * (3 - 2 * g); // the hand
    const arm = this.arms[1]; view(wrist, 0.72 - 0.3 * close, -0.5 + 0.26 * close, -0.72 + 0.16 * close); view(tip, 0.6 - 0.46 * close, -0.18 + 0.3 * close + j(120), -0.58 + 0.17 * close); this.aim(arm.end, wrist, tip, arm.length, pole.set(0, 0, 1).applyQuaternion(q), x, y, z);
    view(a, 1.1, -1.1, -0.9); this.aim(arm.fore, a, wrist, FORE, pole.set(0, 0, 1).applyQuaternion(q), x, y, z);
  }
  endLunge() { this.dress(false); this.group.visible = false; }

  aim(part, from, to, length, pole, x, y, z) { z.copy(from).sub(to); const l = Math.max(z.length(), 0.001); z.divideScalar(l); x.crossVectors(pole, z).normalize(); y.crossVectors(z, x); part.position.copy(from); part.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); part.scale.set(1, 1, l / length); }
}
