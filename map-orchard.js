// The orchard hollow. This ONE description drives both the visible mesh and the
// collision, so what you see is exactly what you can touch.
import { barn } from './map-far.js';
import { noise, smin, lerp, smoothstep, limb, roundBox, ellipsoid, mix3, makeRandom } from './math.js';
import { reach, spotIn } from './map-more.js';
import { MapKit } from './mapkit.js';

/** Everything built or grown from separate pieces: trees, old stonework and what the pear pickers left behind. */
const kit = new MapKit();

export const MIRROR = { x: -9.3, z: 4.2, width: 1.7, height: 2.05, depth: 3.6 };
export const BOUNDS = { min: [-14.4, -1, -42.4], max: [14.4, 8.2, 14.4] };
export const ARENA_RADIUS = 11.6, LONG = 28; // the far side is pulled out 28 m
export const MOON = (() => { const v = [0.5, 0.74, 0.45], l = Math.hypot(...v); return v.map(n => n / l); })();
export const LANTERNS = [
  { p: [2.35, 1.62, 3.2], power: 3.6 },     // beside the spawn point
  { p: [-7.95, 1.75, 6.15], power: 3.2 },   // lights you up at the mirror
  { p: [3.05, 2.55, -1.15], power: 3.8 },   // hanging from the great tree
  { p: [-4.1, 1.55, -3.6], power: 3 },    // near the climbing stones
  { p: [-3.55, 1.7, -12.4], power: 3.4 },   // on the way to the old orchard
  { p: [5.1, 2.35, -15.7], power: 3.6 },    // hanging from the second tree
  { p: [-5.3, 1.6, -19.6], power: 3.2 },    // at the stone ring
  { p: [1.2, 1.55, -22.6], power: 3 },      // by the well
];
export const LANTERN_COLOR = [1.0, 0.52, 0.17];
export const PEAR_SPOTS = [[0.7, 4.6], [-0.6, 4.3], [1.3, 3.5], [-1.8, 4.9], [3.3, 1.6], [-2.6, -1], [-6.9, 3.4], [2.2, -5.2], [-1, -12], [3, -17.5], [-4.5, -16.4], [0.6, -20.8], [6.8, -19.6], [-7, -12.6]];

/** Ground height before rocks and roots are added. */
export function groundHeight(x, z) {
  const rough = (noise(x * 0.33 + 7, 0, z * 0.33) - 0.5) * 0.55 + (noise(x * 1.3, 3, z * 1.3) - 0.5) * 0.09;
  const nearMirror = 1 - smoothstep(2.2, 4, Math.hypot(Math.min(x + 8, 0), z - MIRROR.z)) * 1;
  const flat = Math.max(nearMirror * smoothstep(-5, -7, x), 0);
  return lerp(rough, 0, flat) * (1 - smoothstep(8.5, 10.5, z) * (1 - smoothstep(1.3, 3, Math.abs(x))));
}

// ---- Shapes ---------------------------------------------------------------
const shapes = [];
let fine = false; // true while adding shapes too thin for the main world mesh
function add(mat, k, centre, reach, f) { shapes.push({ fine, mat, k, x: centre[0], y: centre[1], z: centre[2], reach, f }); }
function addLimb(mat, k, a, b, ra, rb, rough = 0.06) {
  if (Math.max(ra, rb) < 0.1) { kit.bar(a, b, ra, rb, { mat }); return; } const m = t => a.map((v, i) => v + (b[i] - v) * t + (i === 1 ? 0 : (noise(a[0] * 3 + t * 5, i * 7, a[2] * 3) - 0.5) * ra * 0.35)), r = t => ra + (rb - ra) * t;
  kit.sweep([a, m(0.33), m(0.67), b], [ra * (a[1] < 0 && b[1] > 1 ? 1.5 : 1), r(0.33), r(0.67), rb], { mat, rough: 0.3 + rough, sides: ra > 0.6 ? 26 : ra > 0.3 ? 18 : 12, per: ra > 0.6 ? 5 : 4 }); if (b[1] > 1) kit.ball(b, rb * 1.04, { mat, lumps: 0.15 });
}
/** Old dressed stone: a stack of uneven courses with a chipped top, ivy up one side and rubble at its foot. */
let stones = 0;
function addStone(c, half, yaw) {
  const n = ++stones, rnd = makeRandom(n * 77 + 5), tall = half[1] * 2, low = c[1] - half[1], rows = Math.max(1, Math.round(tall / 0.42)), cs = Math.cos(yaw), sn = Math.sin(yaw), at = (a, y, b) => [c[0] + a * cs + b * sn, y, c[2] - a * sn + b * cs]; let y = low;
  for (let i = 0; i < rows; i++) { const h = tall / rows, k = 1 - 0.07 * rnd(), last = i === rows - 1; kit.box(at((rnd() - 0.5) * 0.04, y + h / 2, (rnd() - 0.5) * 0.04), [half[0] * 2 * k, h + 0.004, half[2] * 2 * (1 - 0.05 * rnd())], { yaw: yaw + (rnd() - 0.5) * 0.05, roll: last && rows > 2 ? (rnd() - 0.5) * 0.12 : 0, mat: 'stone', round: 0.022 }); y += h; }
  const foot = groundHeight(c[0], c[2]); if (low < foot + 0.2) { for (let i = 0; i < 3; i++) { const a = rnd() * 6.283, r = Math.max(half[0], half[2]) * 1.1 + rnd() * 0.3, x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r, q = 0.07 + rnd() * 0.1; kit.box([x, groundHeight(x, z) + q * 0.3, z], [q * 2, q * 1.3, q * 1.6], { yaw: a, roll: 0.3, mat: 'stone', round: 0.03, ghost: true }); kit.greens.push(['grass', x, groundHeight(x, z) - 0.02, z, 0.2 + rnd() * 0.15, a, rnd()]); } if (half[1] > 0.5) for (const e of [-1, 1]) if (rnd() < 0.7) kit.greens.push(['ivy', ...at(0, foot, e * (half[2] + 0.01)), half[0] * 2, n * 0.13 + e, sn * e, cs * e, Math.min((y - foot) * (0.5 + rnd() * 0.5), 2.2)]); }
  for (let i = 0; i < 3; i++) kit.greens.push(['litter', ...at((rnd() - 0.5) * half[0], y + 0.005, (rnd() - 0.5) * half[2]), half[0] * 0.5, rnd(), 'ivy', 5]);
}
function addBoulder(c, r) {
  kit.ball(c, r, { mat: 'rock', lumps: 0.55, sides: 26 }); const n = c[0] * 1.7 + c[2], big = Math.max(...r); if (big < 0.5) return; kit.ball([c[0] + Math.cos(n) * r[0] * 0.95, c[1] - r[1] * 0.25, c[2] + Math.sin(n) * r[2] * 0.95], r.map(v => v * 0.42), { mat: 'rock', lumps: 0.5 });
  for (let i = 0; i < 6; i++) { const a = n + i * 1.05, x = c[0] + Math.cos(a) * r[0] * 1.08, z = c[2] + Math.sin(a) * r[2] * 1.08; kit.greens.push([i % 3 ? 'grass' : 'fern', x, groundHeight(x, z) - 0.02, z, 0.2 + (i % 3) * 0.08, a, (i % 4) / 4]); } for (let i = 0; i < 3; i++) kit.greens.push(['litter', c[0] + Math.cos(i * 2) * r[0] * 0.3, c[1] + r[1] * 0.97, c[2] + Math.sin(i * 2) * r[2] * 0.3, 0.3, n + i, 'ivy', 6]);
}

// The great pear tree: trunk, flared roots and branches wide enough to climb.
const T = [0, -3];
addLimb('bark', 0.5, [T[0], -0.4, T[1]], [T[0] + 0.25, 2.6, T[1] - 0.1], 1.08, 0.72, 0.2);
addLimb('bark', 0.4, [T[0] + 0.25, 2.6, T[1] - 0.1], [T[0] - 0.25, 5.2, T[1]], 0.72, 0.52, 0.16);
addLimb('bark', 0.35, [T[0] - 0.25, 5.2, T[1]], [T[0] - 1.7, 7.6, T[1] - 0.6], 0.5, 0.24);
addLimb('bark', 0.35, [T[0] - 0.2, 5, T[1]], [T[0] + 1.9, 7.4, T[1] + 0.3], 0.42, 0.2);
for (const [angle, len, r] of [[0.3, 2.5, 0.36], [1.35, 2.2, 0.3], [2.5, 2.7, 0.36], [3.6, 2.3, 0.32], [4.5, 2.5, 0.34], [5.5, 2.1, 0.3]]) {
  const c = Math.cos(angle), s = Math.sin(angle);
  addLimb('bark', 0.4, [T[0] + c * 0.6, 0.62, T[1] + s * 0.6], [T[0] + c * len, -0.12, T[1] + s * len], r, 0.13, 0.1);
}
addLimb('bark', 0.3, [0.5, 2.55, -2.8], [2.2, 3.25, -1.7], 0.42, 0.31);
addLimb('bark', 0.2, [2.2, 3.25, -1.7], [4.5, 3.5, -1.1], 0.31, 0.2);
addLimb('bark', 0.3, [-0.2, 3.5, -2.9], [-2.1, 4.1, -2.2], 0.4, 0.28);
addLimb('bark', 0.2, [-2.1, 4.1, -2.2], [-3.9, 4.0, -3.2], 0.28, 0.17);
addLimb('bark', 0.25, [0, 4.4, -3.1], [0.9, 5, -5.4], 0.34, 0.2);
fine = true; addLimb('bark', 0.06, [3.1, 3.2, -1.3], [3.05, 2.69, -1.15], 0.04, 0.02, 0); fine = false;

// Pear trees gone wild against the cliffs.
const grove = list => { for (const [x, z, , h] of list) kit.tree(x, z, groundHeight(x, z), h, 0.24, Math.round(x * 3 + z * 7 + 200), x > 0 ? 'green' : 'autumn'); };
grove([[7.6, 5.6, 0.5, 5.4], [-7.4, -4.4, -0.4, 5.8], [5.2, -8.2, 0.3, 5.2], [-2.5, 9.3, 0.4, 5], [9.1, -1.6, -0.3, 5.5]]);
/** Breaks a thick limb's blunt end into twigs with leaves. */
const crown = (p, a, r, rise = 0.5, sort = 'green') => { for (let i = 0; i < 5; i++) { const b = a + (i - 2) * 0.62, l = r * (5.5 + (i % 3) * 2), up = rise + ((i * 7) % 5) * 0.12, m = [p[0] + Math.cos(b) * l * 0.5, p[1] + l * up * 0.35, p[2] + Math.sin(b) * l * 0.5], e = [p[0] + Math.cos(b + 0.25) * l, p[1] + l * up, p[2] + Math.sin(b + 0.25) * l]; kit.sweep([[p[0] - Math.cos(a) * r * 1.2, p[1] - r * 0.2, p[2] - Math.sin(a) * r * 1.2], p, m, e], [r * 0.55, r * 0.55, r * 0.3, 0.008], { mat: 'bark', ghost: true, per: 3, sides: 7, rough: 0.2 }); kit.greens.push(['leaves', ...e, 0.5, i * 0.31 + p[0], sort, 30], ['leaves', ...m, 0.42, i * 0.17 + p[2], sort, 18]); if (i % 2) kit.greens.push(['moss', ...m, 0.6, i * 0.3 + p[0]]); } };
crown([-1.7, 7.6, -3.6], 3.4, 0.24, 0.7); crown([1.9, 7.4, -2.7], 0.3, 0.2, 0.7); crown([4.5, 3.5, -1.1], 0.5, 0.2); crown([-3.9, 4.0, -3.2], 3.6, 0.17); crown([0.9, 5, -5.4], 4.9, 0.2);
for (const [x, y, z] of [[3.3, 3.2, -1.4], [-1.5, 3.8, -2.3], [-3, 3.8, -2.7], [1.3, 2.7, -2.2], [0.4, 4.5, -4.3]]) kit.greens.push(['moss', x, y - 0.05, z, 0.7, x * 0.3 + 2], ['moss', x + 0.2, y - 0.05, z + 0.1, 0.5, z * 0.3 + 2]);

// Stepping stones up to the first branch.
addStone([5.3, 0.2, 2.1], [0.85, 0.42, 0.75], 0.3);
addStone([6.5, 0.5, 0.6], [0.8, 0.72, 0.75], -0.2);
addStone([6.7, 0.9, -1.2], [0.8, 1.1, 0.8], 0.15);
addStone([5.9, 1.25, -2.9], [0.75, 1.5, 0.75], 0.5);

// Twin standing stones: brace one hand on each and climb.
addStone([-5.65, 2.1, -5.7], [0.45, 2.7, 0.8], 0.12, 0.16);
addStone([-3.85, 2.2, -5.6], [0.45, 2.7, 0.8], -0.1, 0.16);

// Fallen log, ruined arch and boulders.
addLimb('bark', 0.12, [-5.6, 0.42, -0.9], [-2.7, 0.36, 1.1], 0.44, 0.34, 0.1);
addStone([2.5, 1.2, -7.9], [0.4, 1.7, 0.42], 0.3);
addStone([4.45, 1, -7.3], [0.4, 1.5, 0.42], 0.25);
addStone([3.45, 2.85, -7.6], [1.5, 0.28, 0.44], 0.3);
addBoulder([4.4, 0.1, 6.7], [0.95, 0.72, 0.8]); addBoulder([-3.7, 0, 6.9], [0.8, 0.55, 0.7]);
addBoulder([-8.1, 0.1, -0.9], [1.1, 1, 1.2]); addBoulder([8.3, 0.1, 3.1], [1, 0.9, 0.9]);
addBoulder([-0.9, 0.05, -8.6], [1.5, 0.95, 1]); addBoulder([8, 0.2, -5.6], [1.4, 1.3, 1.3]);
addBoulder([-1.6, -0.08, 2.7], [0.42, 0.3, 0.36]); addBoulder([1.1, -0.1, 1.2], [0.36, 0.28, 0.4]);

// ---- The old orchard, beyond the great tree ----
{ const P = [5.4, -17.4]; addLimb('bark', 0.45, [P[0], -0.4, P[1]], [P[0] - 0.3, 2.2, P[1] + 0.2], 0.78, 0.5, 0.18); addLimb('bark', 0.35, [P[0] - 0.3, 2.2, P[1] + 0.2], [P[0] + 0.5, 4.6, P[1] - 0.3], 0.5, 0.3, 0.14); addLimb('bark', 0.3, [P[0] - 0.3, 2.3, P[1] + 0.2], [P[0] - 2.2, 3.1, P[1] + 1.1], 0.34, 0.24); addLimb('bark', 0.2, [P[0] - 2.2, 3.1, P[1] + 1.1], [P[0] - 4.1, 3.2, P[1] + 0.5], 0.24, 0.13); addLimb('bark', 0.3, [P[0], 3.2, P[1]], [P[0] + 2, 4.3, P[1] + 1.2], 0.3, 0.16); addLimb('bark', 0.3, [P[0] + 0.2, 3.9, P[1]], [P[0] - 1.1, 5.9, P[1] - 1.2], 0.28, 0.12);
  for (const [a, l, r] of [[0.5, 2, 0.3], [1.8, 1.8, 0.27], [3.1, 2.1, 0.3], [4.3, 1.9, 0.27], [5.4, 1.8, 0.28]]) addLimb('bark', 0.35, [P[0] + Math.cos(a) * 0.45, 0.45, P[1] + Math.sin(a) * 0.45], [P[0] + Math.cos(a) * l, -0.12, P[1] + Math.sin(a) * l], r, 0.11, 0.09); fine = true; addLimb('bark', 0.05, [5.1, 3.1, -16.6], [5.1, 2.49, -15.7], 0.035, 0.018, 0); fine = false; }
grove([[-7.8, -17.2, 0.4, 4.8], [-2, -13.8, -0.3, 4.6], [8.8, -11.6, -0.5, 5.2], [-3.6, -23.4, 0.3, 4.9], [8.6, -22, -0.4, 5]]); crown([5.9, 4.6, -17.7], 5.4, 0.3, 0.6, 'autumn'); crown([1.3, 3.2, -16.9], 3.3, 0.13, 0.5, 'autumn'); crown([7.4, 4.3, -16.2], 0.5, 0.16, 0.5, 'autumn'); crown([4.3, 5.9, -18.6], 3.9, 0.12, 0.7, 'autumn');
for (let i = 0; i < 9; i++) { if (i === 2) continue; const a = (i / 9) * 6.283 + 0.35, x = -5 + Math.cos(a) * 3.1, z = -18.6 + Math.sin(a) * 2.9, h = 0.9 + 0.55 * Math.abs(Math.sin(i * 2.3)); addStone([x, h * 0.8, z], [0.3, h, 0.24], -a, 0.1); } addStone([-5, 0.28, -18.6], [0.95, 0.34, 0.55], 0.5); // the ring, and what lies in the middle of it
{ const [x, z] = [2.2, -23.4], y = groundHeight(x, z); kit.turned([x, y, z], [[1.16, -0.25], [1.14, 0.1], [1.1, 0.78], [1.2, 0.8], [1.2, 0.92], [0.78, 0.92], [0.78, 0.5]], { mat: 'ashlar', sharp: true, sides: 30 }); kit.disc([x, y + 0.5, z], 0.8, 0.04, { mat: 'black' }); for (const s of [-1, 1]) { kit.box([x + s * 1.02, y + 1.5, z], [0.14, 1.4, 0.16], { mat: 'wood' }); kit.bar([x + s * 1.02, y + 1.72, z], [x + s * 0.62, y + 2.16, z], 0.04, 0.04, { mat: 'wood', ghost: true }); } kit.bar([x - 1.25, y + 1.62, z], [x + 1.25, y + 1.62, z], 0.075, 0.075, { mat: 'bark' }); kit.sweep([[x + 1.25, y + 1.62, z], [x + 1.36, y + 1.62, z], [x + 1.36, y + 1.34, z], [x + 1.5, y + 1.34, z]], [0.016, 0.016, 0.016, 0.016], { mat: 'rust', ghost: true }); kit.bar([x, y + 1.6, z], [x, y + 1.16, z], 0.012, 0.012, { mat: 'cream', ghost: true }); kit.turned([x, y + 0.9, z], [[0.11, 0], [0.14, 0.24], [0.15, 0.25]], { mat: 'wood', ghost: true }); for (const s of [-1, 1]) kit.box([x, y + 2.52, z + s * 0.45], [2.7, 0.07, 1.15], { pitch: s * 0.66, mat: 'shingle', round: 0.015 }); kit.bar([x - 1.4, y + 2.86, z], [x + 1.4, y + 2.86, z], 0.05, 0.05, { mat: 'bark', ghost: true }); for (let i = 0; i < 4; i++) { const a = i * 1.7; kit.greens.push(['ivy', x + Math.cos(a) * 1.13, y, z + Math.sin(a) * 1.13, 0.9, i * 0.3, Math.cos(a), Math.sin(a), 0.8], ['fern', x + Math.cos(a + 0.8) * 1.5, y, z + Math.sin(a + 0.8) * 1.5, 0.45, a, 0.5]); } } // the well
addStone([-7.4, 1.1, -11.2], [0.42, 1.6, 0.5], 0.4); addStone([-5.6, 0.6, -10.4], [0.4, 1.1, 0.45], 0.1); addStone([6.9, 0.35, -13.6], [0.8, 0.6, 0.7], 0.6); addStone([7.9, 0.75, -15.1], [0.75, 1.05, 0.75], -0.2);
addBoulder([0.9, 0.05, -12.4], [1.0, 0.7, 0.9]); addBoulder([8.9, 0.1, -17.4], [1.1, 1.0, 1.2]); addBoulder([-8.8, 0.1, -20.2], [1.2, 1.0, 1.1]); addBoulder([5.9, 0.05, -23.4], [1.2, 0.85, 0.9]); addBoulder([-1.2, 0.0, -24], [0.9, 0.6, 0.8]); addLimb('bark', 0.12, [-0.9, 0.34, -17.6], [1.7, 0.3, -19.4], 0.4, 0.3, 0.1);
fine = true; for (const [x, z, lx, lz, y] of [[-3.95, -12.3, -3.55, -12.4, 2.15], [-5.7, -19.9, -5.3, -19.6, 2.05], [0.85, -22.35, 1.2, -22.6, 2.0]]) { addLimb('bark', 0.1, [x, -0.3, z], [x - 0.05, y + 0.1, z], 0.085, 0.055, 0.03); addLimb('bark', 0.06, [x - 0.05, y, z], [lx, y + 0.03, lz], 0.045, 0.03, 0.01); addLimb('bark', 0.03, [lx, y + 0.03, lz], [lx, LANTERNS.find(l => l.p[0] === lx).p[1] + 0.15, lz], 0.022, 0.014, 0); } fine = false;

// What the pickers left: ladders, baskets, hives, a cart that lost a wheel and a fence falling over.
{ const G = groundHeight, rnd = makeRandom(8), ladder = (x, z, tx, ty, tz) => { const y = G(x, z), d = [tx - x, ty - y, tz - z], l = Math.hypot(d[0], d[2]), s = [-d[2] / l * 0.2, d[0] / l * 0.2]; for (const e of [-1, 1]) kit.bar([x + s[0] * e * 1.25, y - 0.05, z + s[1] * e * 1.25], [tx + s[0] * e, ty, tz + s[1] * e], 0.028, 0.024, { mat: 'wood', ghost: true }); for (let i = 1; i < 11; i++) { if (i === 4) continue; const t = i / 11, w = 1.25 - t * 0.25, q = [x + d[0] * t, y + d[1] * t, z + d[2] * t]; kit.bar([q[0] - s[0] * w, q[1], q[2] - s[1] * w], [q[0] + s[0] * w, q[1] - (i === 7 ? 0.08 : 0), q[2] + s[1] * w], 0.016, 0.016, { mat: 'wood', ghost: true, sides: 6 }); } };
  ladder(1.9, -1.3, 0.75, 2.9, -2.75); ladder(7.1, -18.6, 5.9, 2.6, -17.6);
  const basket = (x, z, full, tip) => { const y = G(x, z); if (tip) { kit.bar([x - 0.14, y + 0.17, z], [x + 0.14, y + 0.15, z], 0.17, 0.2, { mat: 'hay' }); } else { kit.turned([x, y - 0.01, z], [[0.16, 0], [0.19, 0.12], [0.235, 0.27], [0.25, 0.28], [0.25, 0.31], [0.22, 0.31], [0.2, 0.22]], { mat: 'hay' }); kit.sweep([-1, -0.6, 0, 0.6, 1].map(t => [x + t * 0.235, y + 0.3 + Math.sqrt(1 - t * t) * 0.24, z]), Array(5).fill(0.013), { mat: 'hay', ghost: true }); } for (let i = 0; i < full; i++) { const a = i * 2.4, r = tip ? 0.3 + i * 0.07 : 0.05 + (i % 4) * 0.035, px = x + Math.cos(tip ? a * 0.25 - 0.5 : a) * r, pz = z + Math.sin(tip ? a * 0.25 - 0.5 : a) * r, py = tip ? G(px, pz) + 0.035 : y + 0.3 + (i > 5 ? 0.05 : 0); kit.ball([px, py, pz], [0.045, 0.05, 0.045], { mat: i % 3 ? 'leaf' : 'yellow', ghost: true }); kit.ball([px + 0.01, py + 0.05, pz], [0.024, 0.032, 0.024], { mat: i % 3 ? 'leaf' : 'yellow', ghost: true }); } };
  basket(2.5, -0.4, 9); basket(-1.9, -5.3, 6, true); basket(6.6, -19.4, 8); basket(4, -14.8, 7, true); basket(-3.1, 4.6, 5);
  for (const [x, z, q] of [[-9.4, -7.4, 0.5], [-9.1, -8.7, 0.3], [-8.6, -9.9, 0.1]]) { const y = G(x, z); kit.box([x, y + 0.2, z], [0.5, 0.06, 0.5], { yaw: q, mat: 'wood' }); for (const a of [-1, 1]) for (const b of [-1, 1]) kit.bar([x + a * 0.18, y - 0.1, z + b * 0.18], [x + a * 0.18, y + 0.18, z + b * 0.18], 0.025, 0.025, { mat: 'wood', ghost: true }); kit.turned([x, y + 0.23, z], [[0.24, 0], [0.26, 0.1], [0.24, 0.24], [0.18, 0.37], [0.08, 0.45], [0.01, 0.47]], { mat: 'hay' }); for (let i = 1; i < 5; i++) kit.turned([x, y + 0.23 + i * 0.085, z], [[[0.262, 0.256, 0.232, 0.19][i - 1], 0], [[0.262, 0.256, 0.232, 0.19][i - 1] + 0.008, 0.012], [[0.262, 0.256, 0.232, 0.19][i - 1], 0.024]], { mat: 'rust', ghost: true, sides: 18, sharp: true }); kit.ball([x + Math.sin(q + 1.4) * 0.25, y + 0.3, z + Math.cos(q + 1.4) * 0.25], 0.035, { mat: 'black', ghost: true }); }
  { const x = -6.6, z = -13.2, y = G(x, z), yaw = 0.7, c = Math.cos(yaw), s = Math.sin(yaw), P = (a, h, b) => [x + a * c + b * s, y + h + a * 0.2, z - a * s + b * c]; kit.box(P(0, 0.52, 0), [1.7, 0.07, 1], { yaw, roll: 0.2, mat: 'wood' }); for (const e of [-1, 1]) { kit.box(P(0, 0.74, e * 0.48), [1.7, 0.36, 0.04], { yaw, roll: 0.2, mat: 'wood', ghost: true }); kit.bar(P(0.85, 0.5, e * 0.35), P(2.1, 0.38, e * 0.35), 0.035, 0.03, { mat: 'wood', ghost: true }); } kit.box(P(-0.84, 0.74, 0), [0.04, 0.36, 0.96], { yaw, roll: 0.2, mat: 'wood', ghost: true }); const wheel = (C, u, v) => { kit.sweep(Array.from({ length: 17 }, (_, i) => C.map((q, k) => q + (u[k] * Math.cos(i * 0.3927) + v[k] * Math.sin(i * 0.3927)) * 0.46)), Array(17).fill(0.034), { mat: 'wood', ghost: true, per: 1, sides: 6 }); for (let i = 0; i < 8; i++) kit.bar(C, C.map((q, k) => q + (u[k] * Math.cos(i * 0.785) + v[k] * Math.sin(i * 0.785)) * 0.45), 0.02, 0.016, { mat: 'wood', ghost: true, sides: 5 }); kit.ball(C, 0.075, { mat: 'rust', ghost: true }); }; wheel(P(0.1, 0.44, 0.6), [c, 0, -s], [0, 1, 0]); wheel([x - 0.3, G(x - 0.3, z + 1.5) + 0.06, z + 1.5], [1, 0.02, 0], [0, 0.03, 1]); for (let i = 0; i < 12; i++) kit.ball(P(-0.7 + (i % 5) * 0.3, 0.6, -0.3 + (i % 3) * 0.28), [0.05, 0.06, 0.05], { mat: i % 3 ? 'leaf' : 'yellow', ghost: true }); }
  for (const [x0, z0, x1, z1] of [[-9.6, -12.9, -9.5, -20], [9.7, -8.4, 9.6, -15.2]]) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.15); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, lean = (rnd() - 0.5) * 0.35, y = G(x, z); kit.bar([x, y - 0.3, z], [x + lean * 0.5, y + 0.95, z + lean * 0.4], 0.06, 0.05, { mat: 'bark' }); kit.greens.push(['grass', x + 0.1, y - 0.02, z, 0.3, rnd() * 6, rnd()]); if (i < n && rnd() > 0.2) { const zz = z + (z1 - z0) / n, drop = rnd() < 0.3 ? 0.5 : 0; for (const h of [0.4, 0.8]) if (rnd() > 0.15) kit.bar([x, y + h, z], [x + (x1 - x0) / n, G(x, zz) + Math.max(h - (h > 0.5 ? drop : 0), 0.05), zz], 0.03, 0.024, { mat: 'bark', ghost: true, sides: 6 }); } } }
  for (let i = 0; i < 90; i++) { const [x, z] = spotIn(rnd, 10.2, LONG), y = G(x, z), q = rnd(); if (x < -6 && Math.abs(z - MIRROR.z) < 1.6) continue; kit.greens.push(q < 0.45 ? ['litter', x, y, z, 0.7, rnd(), q < 0.25 ? 'autumn' : 'dead', 9] : q < 0.75 ? ['fern', x, y - 0.02, z, 0.3 + rnd() * 0.3, rnd() * 6, rnd()] : ['flowers', x, y - 0.02, z, 0.22, rnd()]); } }

const FAR_SPOTS = barn(kit, groundHeight); LANTERNS.push(...kit.lanterns);

// The mirror is set into a solid outcrop of the cliff, so there is no way round the back.
add('rock', 0.5, [-11.9, 1.3, 4.2], 4.6, (x, y, z) => roundBox(x, y, z, [-11.9, 1.3, 4.2], [2.55, 2.35, 2.55], 0, 0.5) + (noise(x * 1.1, y * 1.1, z * 1.1) - 0.5) * 0.4);

// Lantern posts.
fine = true;
for (const [x, z, ax, az, lx, lz] of [[2.75, 3.1, -0.1, 0, 2.35, 3.2], [-7.6, 6.4, 0, 0, -7.95, 6.15], [-4.45, -3.45, 0, 0, -4.1, -3.6]]) {
  const y = lx === -4.1 ? 2.0 : lx < 0 ? 2.2 : 2.07;
  addLimb('bark', 0.1, [x, -0.3, z], [x + ax, y + 0.1, z + az], 0.085, 0.055, 0.03);
  addLimb('bark', 0.06, [x + ax, y, z + az], [lx, y + 0.03, lz], 0.045, 0.03, 0.01);
  addLimb('bark', 0.03, [lx, y + 0.03, lz], [lx, LANTERNS.find(l => l.p[0] === lx).p[1] + 0.15, lz], 0.022, 0.014, 0);
}

fine = false;

// The mirror's stone surround is added after its alcove is carved.
const M = MIRROR, frame = [];
function addFrame(c, half) { frame.push({ mat: 'stone', k: 0.05, f: (x, y, z) => roundBox(x, y, z, c, half, 0, 0.09) + (noise(x * 3, y * 3, z * 3) - 0.5) * 0.045 }); }
addFrame([M.x + 0.05, 1, M.z - M.width / 2 - 0.2], [0.3, 1.4, 0.24]);
addFrame([M.x + 0.05, 1, M.z + M.width / 2 + 0.2], [0.3, 1.4, 0.24]);
addFrame([M.x + 0.05, M.height + 0.2, M.z], [0.36, 0.25, M.width / 2 + 0.55]);

// ---- Distance field -------------------------------------------------------
// Nearby shapes are cached per 1.5 m cell so each query only tests a few.
const CELL = 1.5, FAR = 1.25, cells = new Map();
function nearby(x, y, z) {
  const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL);
  const key = (i + 64) * 16384 + (j + 64) * 128 + k + 64;
  let list = cells.get(key);
  if (!list) {
    const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL, cz = (k + 0.5) * CELL;
    list = shapes.filter(s => Math.hypot(s.x - cx, s.y - cy, s.z - cz) - s.reach < CELL * 0.87 + FAR);
    list.frame = Math.abs(cx - M.x) < 3 && Math.abs(cz - M.z) < 4 ? frame : [];
    cells.set(key, list);
  }
  return list;
}
function cliff(x, y, z) {
  const bumps = (noise(x * 0.42, y * 0.3, z * 0.42) - 0.5) * 2.1 + (noise(x * 1.1, y * 0.8, z * 1.1) - 0.5) * 0.7;
  const wall = (ARENA_RADIUS - reach(x, z, LONG) + bumps + y * 0.06) * 0.8;
  return Math.max(wall, y - 6.3 - noise(x * 0.5, 9, z * 0.5) * 1.3);
}
const alcove = (x, y, z) => roundBox(x, y, z, [M.x - M.depth / 2 + 0.5, M.height / 2, M.z], [M.depth / 2 + 0.5, M.height / 2 + 0.02, M.width / 2 + 0.25], 0, 0.05);

/** Distance from a point to the world. Values are capped at 1.25 m. skipFine is used when meshing. */
function earth(x, y, z, skipFine = false) {
  let d = (y - groundHeight(x, z)) * 0.93;
  if (reach(x, z, LONG) > 7) d = smin(d, cliff(x, y, z), 0.7);
  const list = nearby(x, y, z);
  for (const s of list) if (!(skipFine && s.fine)) d = smin(d, s.f(x, y, z), s.k);
  if (list.frame.length) { d = Math.max(d, -alcove(x, y, z)); for (const s of list.frame) d = smin(d, s.f(x, y, z), s.k); }
  if (z > 8 && Math.abs(x) < 3) d = Math.max(d, -roundBox(x, y, z, [0, 1.27, 13], [0.95, 1.1, 3.2], 0, 0.17) + (noise(x * 2, y * 2, z * 2) - 0.5) * 0.1); // the way through the cliff to the lobby
  return d < FAR ? d : FAR;
}

kit.base = earth;
/** The ground and everything standing on it. */
export const worldDistance = (x, y, z) => kit.distance(x, y, z);

/** Physics version: adds the mirror glass and an invisible outer boundary. */
export function solidDistance(x, y, z) {
  let d = worldDistance(x, y, z);
  if (x < -7) d = Math.min(d, roundBox(x, y, z, [M.x - 0.06, M.height / 2, M.z], [0.06, M.height / 2 + 0.1, M.width / 2 + 0.1], 0, 0.01));
  return Math.min(d, ARENA_RADIUS + 1.7 - reach(x, z, LONG));
}

// ---- Colour ---------------------------------------------------------------
const PAL = { soil: [0.2, 0.19, 0.16], moss: [0.24, 0.27, 0.13], rock: [0.37, 0.37, 0.35], rockDark: [0.2, 0.21, 0.21], bark: [0.33, 0.27, 0.23], barkDark: [0.17, 0.14, 0.135], stone: [0.5, 0.51, 0.47] };

/** Painted colour (sRGB) for a point on the world, before lighting. */
export function worldColor(x, y, z, n) {
  let best = (y - groundHeight(x, z)) * 0.93, mat = 'soil';
  if (reach(x, z, LONG) > 7) { const c = cliff(x, y, z); if (c < best) { best = c; mat = 'rock'; } }
  const list = nearby(x, y, z);
  for (const s of [...list, ...list.frame]) { const d = s.f(x, y, z); if (d < best) { best = d; mat = s.mat; } }
  const big = noise(x * 0.7, y * 0.7, z * 0.7), fine = noise(x * 4.5, y * 4.5, z * 4.5);
  let c;
  if (mat === 'soil') c = mix3(PAL.soil, PAL.moss, smoothstep(0.3, 0.62, big + fine * 0.22 - 0.1));
  else if (mat === 'bark') c = mix3(PAL.barkDark, PAL.bark, smoothstep(0.25, 0.75, noise(x * 7, y * 1.1, z * 7)));
  else if (mat === 'stone') c = mix3(PAL.rock, PAL.stone, smoothstep(0.3, 0.7, big * 0.6 + fine * 0.4));
  else c = mix3(PAL.rockDark, PAL.rock, smoothstep(0.25, 0.75, noise(x * 0.5, y * 2.4, z * 0.5) * 0.6 + fine * 0.4));
  if (mat !== 'soil') c = mix3(c, PAL.moss, smoothstep(0.5, 0.95, n[1] + (big - 0.5) * 0.7) * (mat === 'bark' ? 0.65 : 0.85));
  const v = 0.86 + fine * 0.28;
  return [c[0] * v, c[1] * v, c[2] * v];
}

/** Grass clumps: [x, y, z, size, lean, shade], skipping rocks, roots and the mirror path. */
export function grassSpots(count) {
  const rnd = makeRandom(11), out = [];
  for (let tries = 0; out.length < count && tries < count * 8; tries++) {
    const [x, z] = spotIn(rnd, 10.6, LONG), y = groundHeight(x, z);
    if (noise(x * 0.7, y * 0.7, z * 0.7) + rnd() * 0.35 < 0.55 || worldDistance(x, y + 0.22, z) < 0.17) continue;
    if (x < -6.3 && Math.abs(z - M.z) < 1.3) continue;
    out.push([x, y - 0.02, z, 0.12 + Math.pow(rnd(), 2) * 0.3, rnd() * 6.283, rnd()]);
  }
  return out;
}

/** The first map, in the same form as the others. */
export function orchard() {
  const on = (x, z) => [x, z, groundHeight(x, z) + 0.4];
  return { id: 'orchard', long: LONG, name: 'Orchard', parts: kit, mirror: MIRROR, ground: groundHeight, distance: worldDistance, solid: solidDistance, lanterns: LANTERNS, pears: [...PEAR_SPOTS.map(p => on(...p)), ...FAR_SPOTS.pears], spawn: { x: 0, z: 6, yaw: 0 }, gate: [0, 13.3], hides: [[-6.8, 0, -3], [2.2, 0, -9], [8.8, 0, 0.5], [-5.2, 0, 7.8], [1.6, 0, -4.8], [-7.5, 0, 1.5], [7.6, 0, -4], [7.8, 0, -13.2], [-8, 0, -14.6], [-7.6, 0, -21], [4.4, 0, -22.6], [8, 0, -19.4], [0.2, 0, -15], ...FAR_SPOTS.hides],
    sculpt: { min: BOUNDS.min, max: BOUNDS.max, cell: 0.155, field: (x, y, z) => earth(x, y, z, true), color: worldColor, keep: (x, y, z) => y > -0.85 && (reach(x, z, LONG) < 13.9 || (z > 0 && Math.abs(x) < 1.5 && y > -0.2 && y < 2.9) || (x < -9 && Math.abs(z - MIRROR.z) < 1.6 && y < 2.6)) }, grassSpots: () => grassSpots(3000), nav: { min: [-11.5, -1, -39.5], max: [11.5, 2.4, 11.5] }, navRadius: 10.4, ceiling: 9, ambient: 1, fog: 0.042 };
}
