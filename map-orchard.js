// The orchard hollow. This ONE description drives both the visible mesh and the
// collision, so what you see is exactly what you can touch.
import { noise, smin, lerp, smoothstep, limb, roundBox, ellipsoid, mix3, makeRandom } from './math.js';
import { reach, spotIn } from './map-more.js';

export const MIRROR = { x: -9.3, z: 4.2, width: 1.7, height: 2.05, depth: 3.6 };
export const BOUNDS = { min: [-14.4, -1, -28.4], max: [14.4, 8.2, 14.4] };
export const ARENA_RADIUS = 11.6, LONG = 14; // the far side is pulled out 14 m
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
  const c = a.map((v, i) => (v + b[i]) / 2), reach = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2 + Math.max(ra, rb) + 0.1;
  add(mat, k, c, reach, (x, y, z) => limb(x, y, z, a, b, ra, rb) + (noise(x * 2.6, y * 0.9, z * 2.6) - 0.5) * rough);
}
function addStone(c, half, yaw, r = 0.1) {
  add('stone', 0.07, c, Math.hypot(...half) + 0.1, (x, y, z) => roundBox(x, y, z, c, half, yaw, r) + (noise(x * 2.2, y * 2.2, z * 2.2) - 0.5) * 0.07);
}
function addBoulder(c, r) {
  add('rock', 0.2, c, Math.max(...r) + 0.3, (x, y, z) => ellipsoid(x, y, z, ...c, ...r) + (noise(x * 1.4, y * 1.4, z * 1.4) - 0.5) * 0.34);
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

// Thin dead trees against the cliffs.
for (const [x, z, lean, h] of [[7.6, 5.6, 0.5, 5.4], [-7.4, -4.4, -0.4, 5.8], [5.2, -8.2, 0.3, 5.2], [-2.5, 9.3, 0.4, 5], [9.1, -1.6, -0.3, 5.5]]) {
  const top = [x + lean, h, z - lean * 0.6];
  addLimb('bark', 0.25, [x, -0.3, z], top, 0.3, 0.1);
  addLimb('bark', 0.15, [x + lean * 0.5, h * 0.52, z - lean * 0.3], [x + lean * 0.5 + 1.1, h * 0.74, z + 0.5], 0.15, 0.095, 0.03);
  addLimb('bark', 0.15, [x + lean * 0.66, h * 0.68, z - lean * 0.4], [x + lean * 0.5 - 1, h * 0.95, z - 0.7], 0.14, 0.09, 0.03);
}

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
for (const [x, z, lean, h] of [[-7.8, -17.2, 0.4, 4.8], [-2, -13.8, -0.3, 4.6], [8.8, -11.6, -0.5, 5.2], [-3.6, -23.4, 0.3, 4.9], [8.6, -22, -0.4, 5]]) { addLimb('bark', 0.25, [x, -0.3, z], [x + lean, h, z - lean * 0.6], 0.27, 0.09); addLimb('bark', 0.15, [x + lean * 0.5, h * 0.5, z - lean * 0.3], [x + lean * 0.5 + 1.2, h * 0.76, z + 0.6], 0.15, 0.095, 0.03); addLimb('bark', 0.15, [x + lean * 0.62, h * 0.64, z - lean * 0.4], [x + lean * 0.5 - 1.1, h * 0.92, z - 0.8], 0.14, 0.09, 0.03); }
for (let i = 0; i < 9; i++) { if (i === 2) continue; const a = (i / 9) * 6.283 + 0.35, x = -5 + Math.cos(a) * 3.1, z = -18.6 + Math.sin(a) * 2.9, h = 0.9 + 0.55 * Math.abs(Math.sin(i * 2.3)); addStone([x, h * 0.8, z], [0.3, h, 0.24], -a, 0.1); } addStone([-5, 0.28, -18.6], [0.95, 0.34, 0.55], 0.5); // the ring, and what lies in the middle of it
for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; addStone([2.2 + Math.cos(a) * 0.95, 0.35, -23.4 + Math.sin(a) * 0.95], [0.32, 0.52, 0.2], Math.PI / 2 - a, 0.09); } for (const s of [-1, 1]) addLimb('bark', 0.05, [2.2 + s * 1.05, 0.5, -23.4], [2.2 + s * 1.0, 2.3, -23.4], 0.15, 0.14, 0.02); addLimb('bark', 0.05, [1.05, 2.25, -23.4], [3.35, 2.25, -23.4], 0.14, 0.14, 0.02); // the well
addStone([-7.4, 1.1, -11.2], [0.42, 1.6, 0.5], 0.4); addStone([-5.6, 0.6, -10.4], [0.4, 1.1, 0.45], 0.1); addStone([6.9, 0.35, -13.6], [0.8, 0.6, 0.7], 0.6); addStone([7.9, 0.75, -15.1], [0.75, 1.05, 0.75], -0.2);
addBoulder([0.9, 0.05, -12.4], [1.0, 0.7, 0.9]); addBoulder([8.9, 0.1, -17.4], [1.1, 1.0, 1.2]); addBoulder([-8.8, 0.1, -20.2], [1.2, 1.0, 1.1]); addBoulder([5.9, 0.05, -23.4], [1.2, 0.85, 0.9]); addBoulder([-1.2, 0.0, -24], [0.9, 0.6, 0.8]); addLimb('bark', 0.12, [-0.9, 0.34, -17.6], [1.7, 0.3, -19.4], 0.4, 0.3, 0.1);
fine = true; for (const [x, z, lx, lz, y] of [[-3.95, -12.3, -3.55, -12.4, 2.15], [-5.7, -19.9, -5.3, -19.6, 2.05], [0.85, -22.35, 1.2, -22.6, 2.0]]) { addLimb('bark', 0.1, [x, -0.3, z], [x - 0.05, y + 0.1, z], 0.085, 0.055, 0.03); addLimb('bark', 0.06, [x - 0.05, y, z], [lx, y + 0.03, lz], 0.045, 0.03, 0.01); addLimb('bark', 0.03, [lx, y + 0.03, lz], [lx, LANTERNS.find(l => l.p[0] === lx).p[1] + 0.15, lz], 0.022, 0.014, 0); } fine = false;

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

/** Boxes that need their own detailed mesh. */
export const FINE_BOXES = LANTERNS.map(({ p }) => ({ min: [p[0] - 0.7, p[1] < 2.5 ? -0.4 : p[1], p[2] - 0.7], max: [p[0] + 0.7, p[1] + 0.85, p[2] + 0.7] }));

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

/** Distance to the fine shapes only, for their own mesh. */
export function fineDistance(x, y, z) { let d = FAR; for (const s of nearby(x, y, z)) if (s.fine) d = smin(d, s.f(x, y, z), 0.03); return d; }

/** Distance from a point to the world. Values are capped at 1.25 m. skipFine is used when meshing. */
export function worldDistance(x, y, z, skipFine = false) {
  let d = (y - groundHeight(x, z)) * 0.93;
  if (reach(x, z, LONG) > 7) d = smin(d, cliff(x, y, z), 0.7);
  const list = nearby(x, y, z);
  for (const s of list) if (!(skipFine && s.fine)) d = smin(d, s.f(x, y, z), s.k);
  if (list.frame.length) { d = Math.max(d, -alcove(x, y, z)); for (const s of list.frame) d = smin(d, s.f(x, y, z), s.k); }
  if (z > 8 && Math.abs(x) < 3) d = Math.max(d, -roundBox(x, y, z, [0, 1.27, 13], [0.95, 1.1, 3.2], 0, 0.17) + (noise(x * 2, y * 2, z * 2) - 0.5) * 0.1); // the way through the cliff to the lobby
  return d < FAR ? d : FAR;
}

/** Physics version: adds the mirror glass and an invisible outer boundary. */
export function solidDistance(x, y, z) {
  let d = worldDistance(x, y, z);
  if (x < -7) d = Math.min(d, roundBox(x, y, z, [M.x - 0.06, M.height / 2, M.z], [0.06, M.height / 2 + 0.1, M.width / 2 + 0.1], 0, 0.01));
  return Math.min(d, ARENA_RADIUS + 1.7 - reach(x, z, LONG));
}

// ---- Colour ---------------------------------------------------------------
const PAL = { soil: [0.2, 0.19, 0.16], moss: [0.27, 0.37, 0.17], rock: [0.36, 0.4, 0.43], rockDark: [0.2, 0.235, 0.27], bark: [0.33, 0.27, 0.23], barkDark: [0.17, 0.14, 0.135], stone: [0.5, 0.51, 0.47] };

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
    out.push([x, y - 0.02, z, 0.1 + rnd() * 0.17, rnd() * 6.283, rnd()]);
  }
  return out;
}

/** The first map, in the same form as the others. */
export function orchard() {
  const on = (x, z) => [x, z, groundHeight(x, z) + 0.4];
  return { id: 'orchard', long: LONG, name: 'Orchard', mirror: MIRROR, ground: groundHeight, distance: worldDistance, solid: solidDistance, lanterns: LANTERNS, pears: PEAR_SPOTS.map(p => on(...p)), spawn: { x: 0, z: 6, yaw: 0 }, gate: [0, 13.3], hides: [[-6.8, 0, -3], [2.2, 0, -9], [8.8, 0, 0.5], [-5.2, 0, 7.8], [1.6, 0, -4.8], [-7.5, 0, 1.5], [7.6, 0, -4], [7.8, 0, -13.2], [-8, 0, -14.6], [-7.6, 0, -21], [4.4, 0, -22.6], [8, 0, -19.4], [0.2, 0, -15]],
    sculpt: { min: BOUNDS.min, max: BOUNDS.max, cell: 0.155, field: (x, y, z) => worldDistance(x, y, z, true), color: worldColor, keep: (x, y, z) => y > -0.85 && (reach(x, z, LONG) < 13.9 || (z > 0 && Math.abs(x) < 1.5 && y > -0.2 && y < 2.9) || (x < -9 && Math.abs(z - MIRROR.z) < 1.6 && y < 2.6)) }, fine: FINE_BOXES.map(b => [fineDistance, b, 0.028]), grassSpots: () => grassSpots(2000), nav: { min: [-11.5, -1, -25.5], max: [11.5, 2.4, 11.5] }, navRadius: 10.4, ceiling: 9, ambient: 1, fog: 0.042 };
}
