// Everything that grows or hangs: grass, ferns, leaves, moss, ivy and litter. It is all thin two-sided strips that sway
// in the wind. None of it is solid, and every clump is lit once as a whole, so there can be a lot of it.
import { lean } from './lean.js';
import { makeRandom, mix3 } from './math.js';

/** Collects strips. Each clump remembers the one point its light is measured at. */
class Bed {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.kind = []; this.idx = []; this.clumps = []; }
  clump(at, draw) { const from = this.pos.length / 3; draw(); this.clumps.push([from, this.pos.length / 3, at]); }
  point(p, n, c, sway) { this.pos.push(...p); this.nor.push(...n); this.col.push(...c.map(v => Math.pow(Math.max(v, 0), 2.2))); this.kind.push(sway); return this.pos.length / 3 - 1; }
  /** A tapering blade bending from base towards (c, s). parts = bends in it. wide(t) = half its width. */
  blade(b, c, s, h, out, parts, wide, colour, n = [c * 0.35, 0.93, s * 0.35], sway = 1) {
    let old = null; for (let i = 0; i <= parts; i++) { const t = i / parts, w = wide(t), x = b[0] + c * out * t * t, y = b[1] + h * (1 - (1 - t) * (1 - t) * 0.25 - 0.75 * (1 - t)), z = b[2] + s * out * t * t, k = colour(t), now = w < 0.0005 ? [this.point([x, y, z], n, k, t * sway)] : [this.point([x - s * w, y, z + c * w], n, k, t * sway), this.point([x + s * w, y, z - c * w], n, k, t * sway)];
      if (old) { if (now.length === 2) this.idx.push(old[0], old[1], now[0], old[1], now[1], now[0]); else this.idx.push(old[0], old[1], now[0]); } old = now; }
  }
  /** One leaf: two triangles folded along the middle. u = along it, v = across it. */
  leaf(p, u, v, l, w, colour, n, sway) { const a = this.point(p, n, colour, sway), m = p.map((q, i) => q + u[i] * l * 0.45), b = this.point(m.map((q, i) => q + v[i] * w), n, colour.map(q => q * 1.12), sway), c = this.point(m.map((q, i) => q - v[i] * w), n, colour.map(q => q * 0.86), sway), d = this.point(p.map((q, i) => q + u[i] * l), n, colour, sway); this.idx.push(a, b, c, b, d, c); }
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, GREEN = [0.3, 0.37, 0.16], STRAW = [0.52, 0.47, 0.26], DEEP = [0.13, 0.19, 0.09];
/** Leaf colours: pear green, autumn, and dead. */
export const LEAVES = { green: [[0.22, 0.28, 0.13], [0.28, 0.33, 0.15], [0.17, 0.23, 0.11]], autumn: [[0.42, 0.24, 0.11], [0.45, 0.31, 0.13], [0.34, 0.15, 0.09]], paper: [[0.62, 0.59, 0.5], [0.55, 0.52, 0.43], [0.66, 0.64, 0.58]], dead: [[0.28, 0.2, 0.12], [0.22, 0.15, 0.1], [0.34, 0.26, 0.15]], ivy: [[0.2, 0.28, 0.14], [0.26, 0.34, 0.17], [0.15, 0.22, 0.11]] };

const DRAW = {
  /** Thin blades of different heights, dark at the root and dry at some tips. */
  grass(bed, [x, y, z, size, turn, shade]) {
    for (let b = 0; b < 7; b++) { const a = turn + b * 0.9 + shade * 3, c = Math.cos(a), s = Math.sin(a), h = size * (0.65 + ((b * 37) % 10) / 15), q = 0.015 + 0.05 * ((b * 53) % 7) / 7, dry = mix3(GREEN, STRAW, Math.min(shade * 0.75 + (b % 3) * 0.12, 1)); bed.blade([x + c * q, y, z + s * q], c, s, h, h * (0.3 + (b % 4) * 0.2), 2, t => (0.007 + size * 0.02) * (1 - t * 0.35) * (t > 0.99 ? 0 : 1), t => { const k = 0.35 + t * 0.75; return dry.map(v => v * k); }); }
  },
  fern(bed, [x, y, z, size, turn, shade]) {
    const n = 8; for (let i = 0; i < n; i++) { const a = turn + (i / n) * 6.283 + Math.sin(i * 5) * 0.2, c = Math.cos(a), s = Math.sin(a), l = size * (0.85 + 0.3 * Math.abs(Math.sin(i * 3 + turn))), at = t => [x + c * l * t, y + size * (1.5 * t - 1.25 * t * t), z + s * l * t], tone = mix3(DEEP, GREEN, shade);
      for (let j = 1; j <= 7; j++) { const t = j / 7.5, p = at(t), w = size * 0.27 * Math.sin(Math.min(t * 1.25 + 0.12, 1) * 3.0), k = 0.55 + t * 0.6; for (const e of [-1, 1]) bed.leaf(p, unit([c * 0.5 - s * e, -0.25, s * 0.5 + c * e]), [c, 0.1, s], Math.max(w, size * 0.05), size * 0.05, tone.map(v => v * k), [c * 0.2, 0.95, s * 0.2], t * 0.5); } }
  },
  /** A loose ball of leaves round the end of a branch. */
  leaves(bed, [x, y, z, size, seed, sort, n = 12]) {
    const rnd = makeRandom(Math.floor(seed * 9973) + 3), list = LEAVES[sort] || LEAVES.green; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, up = rnd() * 2 - 1, r = size * (0.35 + rnd() * 0.75), f = Math.sqrt(1 - up * up), d = [Math.cos(a) * f, up * 0.7, Math.sin(a) * f], b = rnd() * 6.283, l = 0.2 + rnd() * 0.14, u = unit([Math.cos(b), -0.5 - rnd() * 0.5, Math.sin(b)]), v = unit([-u[2], 0.35, u[0]]), k = 0.65 + rnd() * 0.5 + up * 0.15; bed.leaf([x + d[0] * r, y + d[1] * r, z + d[2] * r], u, v, l, l * 0.34, list[Math.floor(rnd() * list.length)].map(q => q * k), unit([d[0] * 0.5, 0.75, d[2] * 0.5]), 0.5 + rnd() * 0.5); }
  },
  /** Leaves lying on the ground. n = the way the ground faces. */
  litter(bed, [x, y, z, size, seed, sort, n = 5]) {
    const rnd = makeRandom(Math.floor(seed * 7919) + 5), list = LEAVES[sort] || LEAVES.dead; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * size, b = rnd() * 6.283, l = 0.08 + rnd() * 0.07; bed.leaf([x + Math.cos(a) * r, y + 0.012 + rnd() * 0.012, z + Math.sin(a) * r], unit([Math.cos(b), 0.12, Math.sin(b)]), [-Math.sin(b), 0, Math.cos(b)], l, l * 0.34, list[Math.floor(rnd() * list.length)].map(q => q * (0.6 + rnd() * 0.5)), [0, 1, 0], 0); }
  },
  /** Strands of moss hanging down. */
  moss(bed, [x, y, z, size, seed]) {
    const rnd = makeRandom(Math.floor(seed * 7919) + 9); for (let i = 0; i < 5; i++) { const a = rnd() * 3.14, c = Math.cos(a), s = Math.sin(a), l = size * (0.5 + rnd() * 0.7), q = (rnd() - 0.5) * 0.3, e = (rnd() - 0.5) * 0.1, tone = mix3([0.2, 0.22, 0.14], [0.13, 0.16, 0.1], rnd()); bed.blade([x + c * q, y, z + s * q], s, -c, -l, e, 3, t => (0.028 * (1 - t * 0.6)) * (t > 0.99 ? 0 : 1), t => tone.map(v => v * (1 - t * 0.3)), [s * 0.8, 0.5, -c * 0.8], 0.8); }
  },
  /** Ivy flat against a wall. (nx, nz) = the way the wall faces, size = how wide, tall = how high it climbs. */
  ivy(bed, [x, y, z, size, seed, nx, nz, tall]) {
    const rnd = makeRandom(Math.floor(seed * 7919) + 1), list = LEAVES.ivy, n = Math.round(size * tall * 46); for (let i = 0; i < n; i++) { const t = Math.pow(rnd(), 1.5), a = (rnd() * 2 - 1) * size * 0.5 * (1 - t * 0.55) + Math.sin(t * 5 + seed * 9) * size * 0.12, b = rnd() * 2 - 1, l = 0.085 + rnd() * 0.05, u = unit([-nz * b + nx * 0.25, -0.8, nx * b + nz * 0.25]), v = unit([-nz + nx * 0.2, b * 0.4, nx + nz * 0.2]); bed.leaf([x - nz * a + nx * 0.025, y + t * tall + 0.05, z + nx * a + nz * 0.025], u, v, l, l * 0.45, list[Math.floor(rnd() * 3)].map(q => q * (0.7 + rnd() * 0.6)), unit([nx, 0.45, nz]), 0.15); }
  },
  /** A dusty web across a corner. (dx, dz) = towards the room. */
  web(bed, [x, y, z, dx, dz, size]) {
    const ray = i => { const t = i / 5; return t < 0.5 ? [dx * size * (1 - t * 0.6), -size * t * 1.1, dz * size * t * 1.4] : [dx * size * (1 - t) * 1.4, -size * (1 - t) * 1.1, dz * size * (0.4 + t * 0.6)]; }, tone = [0.4, 0.4, 0.4], n = unit([dx, -0.5, dz]), P = (i, t) => { const r = ray(i); return [x + r[0] * t, y + r[1] * t - Math.sin(t * 3.14) * size * 0.03, z + r[2] * t]; }, line = (a, b, w) => { const q = [0, 1].map(e => (e ? b : a)), i = [bed.point(q[0], n, tone, 0), bed.point([q[0][0], q[0][1] + w, q[0][2]], n, tone, 0), bed.point(q[1], n, tone, 0.1), bed.point([q[1][0], q[1][1] + w, q[1][2]], n, tone, 0.1)]; bed.idx.push(i[0], i[1], i[2], i[1], i[3], i[2]); };
    for (let i = 0; i <= 5; i++) { line(P(i, 0), P(i, 1), 0.004); if (i < 5) for (let j = 1; j < 7; j++) line(P(i, j / 7), P(i + 1, j / 7), 0.0035); }
  },
  /** Little pale flowers on stalks. */
  flowers(bed, [x, y, z, size, seed, colour = [0.55, 0.52, 0.42]]) {
    const rnd = makeRandom(Math.floor(seed * 7919) + 4); for (let i = 0; i < 5; i++) { const a = rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), h = size * (0.6 + rnd() * 0.6), q = rnd() * 0.12, b = [x + c * q, y, z + s * q]; bed.blade(b, c, s, h, h * 0.2, 2, t => 0.004, t => GREEN.map(v => v * (0.5 + t * 0.4))); const top = [b[0] + c * h * 0.2, y + h, b[2] + s * h * 0.2]; for (let j = 0; j < 5; j++) { const e = j * 1.257; bed.leaf(top, unit([Math.cos(e), 0.35, Math.sin(e)]), [-Math.sin(e), 0, Math.cos(e)], 0.035, 0.013, colour.map(v => v * (0.85 + rnd() * 0.2)), [0, 1, 0], 1); } }
  },
};

/** list = [[sort, x, y, z, size, ...], ...]. Returns one mesh with a list of the clumps in it. */
export function growAll(list) {
  if (lean.on) list = list.filter((p, i) => i % 3 === 0 || ['ivy', 'web', 'moss', 'flowers'].includes(p[0])); const bed = new Bed(); for (const [sort, ...p] of list) bed.clump([p[0], p[1] + (sort === 'leaves' ? 0 : sort === 'moss' ? -0.15 : sort === 'ivy' ? p[7] * 0.4 : 0.12), p[2], sort === 'ivy' ? [p[5], 0, p[6]] : null], () => DRAW[sort](bed, p));
  return { pos: new Float32Array(bed.pos), nor: new Float32Array(bed.nor), col: new Float32Array(bed.col), kind: new Float32Array(bed.kind), idx: new Uint32Array(bed.idx), clumps: bed.clumps };
}
