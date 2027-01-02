// Builds the finished world meshes: terrain, grass and lanterns, with light baked in.
import { sculpt, paint, bakeVertex, merge, lathe, place } from './sculpt.js';
import { MAP, worldDistance, MOON, LANTERN_COLOR } from './level.js';
import { noise } from './math.js';
import { growAll } from './plants.js';

const breathe = () => new Promise(r => setTimeout(r, 0)); // lets the loading bar redraw

/** Removes triangles nobody can ever see. */
function trim(mesh, seen) {
  const keep = [], { pos, idx } = mesh; if (!seen) return mesh;
  for (let t = 0; t < idx.length; t += 3) { const p = idx[t] * 3; if (seen(pos[p], pos[p + 1], pos[p + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]); }
  const map = new Int32Array(pos.length / 3).fill(-1), out = { pos: [], nor: [], idx: new Uint32Array(keep.length) }; let n = 0;
  keep.forEach((v, i) => { if (map[v] < 0) { map[v] = n++; for (let a = 0; a < 3; a++) { out.pos.push(pos[v * 3 + a]); out.nor.push(mesh.nor[v * 3 + a]); } } out.idx[i] = map[v]; });
  out.pos = new Float32Array(out.pos); out.nor = new Float32Array(out.nor);
  return out;
}

let moon = MOON;
async function bake(mesh, progress) {
  const count = mesh.pos.length / 3; mesh.bake = new Float32Array(count * 4); mesh.lit = new Float32Array(count * 3); let last = performance.now();
  for (let i = 0; i < count; i++) {
    bakeVertex(mesh, i, worldDistance, moon, MAP.lanterns, LANTERN_COLOR);
    if (mesh.kind && mesh.kind[i] > 6.5 && mesh.kind[i] < 7.5) mesh.bake.set([1.5, 1.5, 1.5, 0], i * 4); // crystals and glowing fungus
    if ((i & 255) === 0 && performance.now() - last > 40) { progress(i / count); await breathe(); last = performance.now(); }
  }
  return mesh;
}

/** Splits the world into tiles so the headset can skip the ones behind you. */
function tiles(mesh, size) {
  const groups = new Map();
  for (let t = 0; t < mesh.idx.length; t += 3) {
    const p = mesh.idx[t] * 3, key = Math.floor(mesh.pos[p] / size) + ',' + Math.floor(mesh.pos[p + 2] / size);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]);
  }
  return [...groups.values()].map(list => {
    const map = new Map(), order = [], idx = new Uint32Array(list.length);
    list.forEach((v, i) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } idx[i] = map.get(v); });
    const out = { idx };
    for (const [key, n] of [['pos', 3], ['nor', 3], ['col', 3], ['bake', 4], ['lit', 3], ['kind', 1], ['skin', 1]]) { if (!mesh[key]) continue; out[key] = new Float32Array(order.length * n); order.forEach((v, i) => { for (let a = 0; a < n; a++) out[key][i * n + a] = mesh[key][v * n + a]; }); }
    return out;
  });
}

/** Lights every clump once, at its middle, and gives all of it the same light. */
async function bakeClumps(mesh, progress) {
  const count = mesh.pos.length / 3; mesh.bake = new Float32Array(count * 4); mesh.lit = new Float32Array(count * 3); const spot = { pos: new Float32Array(3), nor: new Float32Array([0, 1, 0]), col: new Float32Array(3), bake: new Float32Array(4), lit: new Float32Array(3) }; let last = performance.now();
  for (let c = 0; c < mesh.clumps.length; c++) { const [from, to, at] = mesh.clumps[c], n = at[3]; spot.pos.set(n ? [at[0] + n[0] * 0.15, at[1], at[2] + n[2] * 0.15] : at.slice(0, 3)); spot.nor.set(n || [0, 1, 0]); spot.col.fill(1); bakeVertex(spot, 0, worldDistance, moon, MAP.lanterns, LANTERN_COLOR); for (let v = from; v < to; v++) { mesh.bake.set(spot.bake, v * 4); for (let a = 0; a < 3; a++) mesh.col[v * 3 + a] *= spot.col[0]; } if ((c & 63) === 0 && performance.now() - last > 40) { progress(c / mesh.clumps.length); await breathe(); last = performance.now(); } }
  delete mesh.clumps; return mesh;
}

/** Pear-shaped glowing glass in a dark metal cage. */
function makeLantern(at) {
  const glass = [], metal = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14, y = -0.13 + t * 0.235; glass.push([Math.sin(Math.PI * Math.pow(t, 0.72)) * 0.078 * (1 - t * 0.42) + 0.002, y]); }
  const g = paint(lathe(glass, 16), (x, y) => { const k = Math.max(0, 1 - Math.abs(y + 0.045) * 4.5); return [1, 0.52 + k * 0.32, 0.16 + k * 0.38]; });
  g.bake = new Float32Array((g.pos.length / 3) * 4); for (let i = 0; i < g.bake.length; i += 4) g.bake.set([2.1, 1.9, 1.5, 0], i);
  metal.push(paint(lathe([[0.001, 0.15], [0.02, 0.145], [0.026, 0.12], [0.06, 0.1], [0.064, 0.088], [0.001, 0.085]].reverse(), 14), () => [0.13, 0.12, 0.12]));
  metal.push(paint(lathe([[0.001, -0.15], [0.04, -0.145], [0.046, -0.125], [0.001, -0.115]], 14), () => [0.13, 0.12, 0.12]));
  for (let k = 0; k < 4; k++) { // curved cage bars
    const a = (k / 4) * 6.283 + 0.4, pos = [], nor = [], idx = [];
    glass.forEach(([r, y], i) => { const R = r + 0.008; for (const o of [-0.005, 0.005]) { pos.push(Math.cos(a) * R - Math.sin(a) * o, y, Math.sin(a) * R + Math.cos(a) * o); nor.push(Math.cos(a), 0, Math.sin(a)); } if (i) { const q = i * 2; idx.push(q - 2, q, q - 1, q - 1, q, q + 1); } });
    metal.push(paint({ pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }, () => [0.13, 0.12, 0.12]));
  }
  for (const m of metal) { m.bake = new Float32Array((m.pos.length / 3) * 4); for (let i = 0; i < m.bake.length; i += 4) m.bake.set([0.5, 0.28, 0.1, 1], i); }
  return place(merge([g, ...metal]), at);
}

/** A small still flame for campfires and fireplaces. */
function makeFlame(at) {
  const list = []; for (const [x, z, h, r] of [[0, 0, 0.5, 0.12], [0.09, 0.03, 0.34, 0.08], [-0.08, 0.05, 0.38, 0.08], [0.01, -0.09, 0.3, 0.08]]) {
    const outline = []; for (let i = 0; i <= 10; i++) { const t = i / 10; outline.push([Math.pow(Math.sin(Math.PI * Math.pow(t, 0.55)), 0.9) * r * (1 - t * 0.35) + 0.001, t * h - 0.45]); }
    const m = place(paint(lathe(outline, 9), (a, y) => { const t = (y + 0.45) / h; return [1, 0.72 - t * 0.5, 0.25 - t * 0.22]; }), [x, 0, z]); m.bake = new Float32Array((m.pos.length / 3) * 4); for (let i = 0; i < m.bake.length; i += 4) m.bake.set([1.9, 1.7, 1.2, 0], i); list.push(m);
  } return place(merge(list), at);
}

/** progress(0..1) is called while building. Returns plain mesh data. */
export async function buildScenery(cell, progress = () => {}, moonlight = MOON) {
  moon = moonlight; await breathe(); const parts = [], carve = MAP.sculpt, plain = m => { m.kind = new Float32Array(m.pos.length / 3).fill((MAP.wet || 0.18) * 0.45); m.skin = new Float32Array(m.pos.length / 3).fill(20); return m; };
  if (carve) parts.push(plain(paint(trim(sculpt(carve.field || MAP.kit.base, carve, carve.cell || cell), carve.keep), carve.color)));
  for (const [field, box, size] of MAP.fine || []) parts.push(plain(paint(sculpt(field, box, size), carve.color)));
  const pieces = MAP.kit || MAP.parts; if (pieces) parts.push(pieces.mesh(MAP.extras));
  const world = merge(parts); progress(0.2); await breathe();
  await bake(world, p => progress(0.2 + p * 0.65));
  const plants = [...(MAP.grassSpots ? MAP.grassSpots().map(p => ['grass', ...p]) : []), ...((pieces && pieces.greens) || [])], green = plants.length ? await bakeClumps(growAll(plants), p => progress(0.85 + p * 0.12)) : null;
  const shown = MAP.lanterns.filter(l => !l.hidden); return { tiles: tiles(world, 7), grass: green ? tiles(green, 9) : [], lanterns: shown.length ? merge(shown.map(l => (l.flame ? makeFlame : makeLantern)(l.p))) : null };
}

/** Grey noise picture used for close-up surface grain. Returns RGBA bytes. */
export function grainPixels(size) {
  const px = new Uint8Array(size * size * 4), wrap = (x, y, f, z) => { // blends edges so it tiles
    const u = x / size, v = y / size, n = (a, b) => noise(a * f, b * f, z);
    return (n(u, v) * (1 - u) + n(u - 1, v) * u) * (1 - v) + (n(u, v - 1) * (1 - u) + n(u - 1, v - 1) * u) * v;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ridge = 1 - Math.abs(wrap(x, y, 9, 4) - 0.5) * 2, g = wrap(x, y, 12, 1) * 0.35 + wrap(x, y, 34, 2) * 0.35 + wrap(x, y, 80, 3) * 0.3;
    const v = Math.max(0, Math.min(255, 128 + (g - 0.5) * 300 - Math.pow(ridge, 9) * 42)), i = (y * size + x) * 4;
    px[i] = v; px[i + 3] = 255;
  }
  const at = (x, y) => px[(((y + size) % size) * size + ((x + size) % size)) * 4]; // green and blue: how steeply it rises each way, for surface relief
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; px[i + 1] = Math.max(0, Math.min(255, 128 + (at(x + 1, y) - at(x - 1, y)) * 1.6)); px[i + 2] = Math.max(0, Math.min(255, 128 + (at(x, y + 1) - at(x, y - 1)) * 1.6)); }
  return px;
}
