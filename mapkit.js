// Building pieces for maps. Every piece is BOTH the mesh you see and the shape you collide
// with, made from the same numbers, so walls are always exactly where they look.
import { clamp, noise, mix3, smoothstep } from './math.js';

const FAR = 1.25, CELL = 1.5, STEP = 0.6;
/** name: [red, green, blue, pattern, roughness of tone]. Patterns are drawn by materials.js. */
export const MATERIALS = {
  soil: [0.2, 0.19, 0.16, 0, 0.5], grass: [0.25, 0.34, 0.16, 0, 0.5], rock: [0.33, 0.36, 0.39, 0, 0.5], bark: [0.3, 0.25, 0.21, 0, 0.5], wood: [0.36, 0.25, 0.16, 2, 0.35], darkwood: [0.21, 0.13, 0.085, 2, 0.3], floorboards: [0.33, 0.21, 0.13, 2, 0.3],
  tiles: [0.52, 0.49, 0.43, 1, 0.25], white: [0.5, 0.49, 0.45, 0, 0.3], plaster: [0.42, 0.38, 0.32, 0, 0.4], brick: [0.4, 0.2, 0.15, 3, 0.35], canvas: [0.55, 0.1, 0.09, 4, 0.3], red: [0.5, 0.1, 0.09, 0, 0.3], cream: [0.6, 0.53, 0.41, 0, 0.3], paper: [0.27, 0.12, 0.13, 5, 0.3], greenpaper: [0.13, 0.21, 0.17, 5, 0.3],
  metal: [0.3, 0.32, 0.34, 6, 0.35], rust: [0.34, 0.2, 0.13, 6, 0.6], steel: [0.4, 0.42, 0.44, 0, 0.25], black: [0.07, 0.07, 0.08, 0, 0.3], carpet: [0.33, 0.06, 0.07, 0, 0.35], blue: [0.13, 0.2, 0.36, 0, 0.3], yellow: [0.62, 0.45, 0.12, 0, 0.3], teal: [0.11, 0.31, 0.32, 0, 0.3], cloth: [0.36, 0.34, 0.3, 0, 0.35], skin: [0.66, 0.6, 0.54, 0, 0.3], stone: [0.42, 0.43, 0.41, 0, 0.45],
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const segment2 = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };

export class MapKit {
  constructor() { this.shapes = []; this.drawn = []; this.lanterns = []; this.hides = []; this.pears = []; this.cells = new Map(); this.base = null; }
  shape(f) { this.shapes.push(f); }
  /** draw = (emit) => void, where emit(corner, u, v, normal) adds one flat, finely divided panel. */
  piece(f, draw, { mat = 'plaster', unseen = false, ghost = false } = {}) { if (!ghost) this.shape(f); if (!unseen) this.drawn.push({ draw, mat, own: f }); return this; }

  /** c = centre, size = full width, height, depth. yaw turns it; pitch tips it up towards -Z. */
  box(c, size, o = {}) {
    const cy = Math.cos(o.yaw || 0), sy = Math.sin(o.yaw || 0), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), cr = Math.cos(o.roll || 0), sr = Math.sin(o.roll || 0);
    const turn = v => { let [x, y, z] = v; [x, y] = [x * cr - y * sr, x * sr + y * cr]; [y, z] = [y * cp - z * sp, y * sp + z * cp]; return [x * cy + z * sy, y, -x * sy + z * cy]; }, X = turn([1, 0, 0]), Y = turn([0, 1, 0]), Z = turn([0, 0, 1]), h = mul(size, 0.5);
    const f = (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], a = Math.abs(dot(p, X)) - h[0], b = Math.abs(dot(p, Y)) - h[1], d = Math.abs(dot(p, Z)) - h[2]; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0); };
    return this.piece(f, emit => { for (const [A, B, N, a, b, n] of [[X, Z, Y, 0, 2, 1], [X, Y, Z, 0, 1, 2], [Z, Y, X, 2, 1, 0]]) for (const s of [1, -1]) emit(add(add(c, mul(N, h[n] * s)), add(mul(A, -h[a]), mul(B, -h[b]))), mul(A, h[a] * 2), mul(B, h[b] * 2), mul(N, s)); }, o);
  }
  /** A round bar or tapering limb between two points. */
  bar(a, b, r0, r1 = r0, o = {}) {
    const d = sub(b, a), l = Math.hypot(...d), dir = unit(d), side = unit(Math.abs(dir[1]) > 0.9 ? cross(dir, [1, 0, 0]) : cross(dir, [0, 1, 0])), up = cross(side, dir), n = o.sides || (r0 > 0.25 ? 12 : 7), dd = l * l || 1;
    return this.piece((x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / dd, 0, 1); return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - r0 - (r1 - r0) * t; },
      emit => { const at = (i, r, c) => { const q = (i / n) * 6.28319; return add(c, add(mul(side, Math.cos(q) * r), mul(up, Math.sin(q) * r))); }, nor = i => unit(sub(at(i, 1, [0, 0, 0]), [0, 0, 0])); for (let i = 0; i < n; i++) { emit.smooth([at(i, r0, a), at(i + 1, r0, a), at(i, r1, b), at(i + 1, r1, b)], [nor(i), nor(i + 1)], Math.ceil(l / STEP)); emit.tri(b, at(i, r1, b), at(i + 1, r1, b), dir); emit.tri(a, at(i, r0, a), at(i + 1, r0, a), mul(dir, -1)); } }, o);
  }
  ball(c, r, o = {}) {
    const R = typeof r === 'number' ? [r, r, r] : r, lumps = o.lumps || 0, off = p => (lumps ? 1 + (noise(p[0] * 2.3 + c[0], p[1] * 2.3 + c[1], p[2] * 2.3 + c[2]) - 0.5) * lumps : 1), m = Math.min(...R);
    return this.piece((x, y, z) => { const p = [(x - c[0]) / R[0], (y - c[1]) / R[1], (z - c[2]) / R[2]], k = Math.hypot(...p) || 1e-6, g = Math.hypot(p[0] / R[0], p[1] / R[1], p[2] / R[2]) || 1e-6; return ((k - off(mul(p, 1 / k))) * k) / g * (k > 1 ? 0.9 : 1) || -m; },
      emit => { const A = o.sides || 14, B = A >> 1, at = (i, j) => { const u = (i / A) * 6.28319, v = (j / B) * Math.PI, p = [Math.sin(v) * Math.cos(u), -Math.cos(v), Math.sin(v) * Math.sin(u)]; return [add(c, [p[0] * R[0] * off(p), p[1] * R[1] * off(p), p[2] * R[2] * off(p)]), unit([p[0] / R[0], p[1] / R[1], p[2] / R[2]])]; }; for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const q = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]; emit.patch(q.map(k => k[0]), q.map(k => k[1]), o.stripe ? (i >> 1) % 2 : 0); } }, o);
  }
  /** Flat round platform. */
  disc(c, r, h, o = {}) {
    return this.piece((x, y, z) => { const a = Math.hypot(x - c[0], z - c[2]) - r, b = Math.abs(y - c[1]) - h / 2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); },
      emit => { const n = Math.max(10, Math.round(r * 7)), rings = Math.ceil(r / 0.9), P = (i, q, y) => { const t = (i / n) * 6.28319; return [c[0] + Math.cos(t) * q, y, c[2] + Math.sin(t) * q]; }; for (let i = 0; i < n; i++) { for (let k = 0; k < rings; k++) for (const s of [1, -1]) { const a = (k / rings) * r, b = ((k + 1) / rings) * r, y = c[1] + s * h / 2; emit.patch([P(i, a, y), P(i + 1, a, y), P(i, b, y), P(i + 1, b, y)], Array(4).fill([0, s, 0]), o.stripe ? i % 2 : 0); } const na = [Math.cos((i / n) * 6.28319), 0, Math.sin((i / n) * 6.28319)], nb = [Math.cos(((i + 1) / n) * 6.28319), 0, Math.sin(((i + 1) / n) * 6.28319)]; emit.patch([P(i, r, c[1] - h / 2), P(i + 1, r, c[1] - h / 2), P(i, r, c[1] + h / 2), P(i + 1, r, c[1] + h / 2)], [na, nb, na, nb], o.stripe ? i % 2 : 0); } }, o);
  }
  /**
   * A thin shell spun round an upright axis: tent roofs, round walls, domes. outline = [[radius, height], ...].
   * gaps = [[angle, width, height]] leaves doorways.
   */
  shell(c, outline, t, o = {}) {
    const gaps = (o.gaps || []).map(([a, w, h]) => [Math.cos(a), Math.sin(a), w / 2, h]), cut = (x, y, z) => { let d = -9; for (const [gx, gz, w, h] of gaps) d = Math.max(d, -Math.max(Math.abs(-x * gz + z * gx) - w, y - h, -(x * gx + z * gz))); return d; };
    return this.piece((x, y, z) => { const q = Math.hypot(x - c[0], z - c[2]), h = y - c[1]; let d = 9; for (let i = 0; i < outline.length - 1; i++) d = Math.min(d, segment2(q, h, ...outline[i], ...outline[i + 1])); d -= t; return gaps.length ? Math.max(d, cut(x - c[0], h, z - c[2])) : d; },
      emit => { const n = o.sides || 24; for (let k = 0; k < outline.length - 1; k++) { const [ra, ya] = outline[k], [rb, yb] = outline[k + 1], len = Math.hypot(rb - ra, yb - ya), m = Math.ceil(len / 0.8), nr = (yb - ya) / len, ny = -(rb - ra) / len; for (let i = 0; i < n * 2; i++) for (let j = 0; j < m; j++) { const A = ((i) / (n * 2)) * 6.28319, B = ((i + 1) / (n * 2)) * 6.28319, mid = (A + B) / 2, r = s => ra + (rb - ra) * s, y = s => ya + (yb - ya) * s, s0 = j / m, s1 = (j + 1) / m; if (cut(Math.cos(mid) * r((s0 + s1) / 2), y((s0 + s1) / 2), Math.sin(mid) * r((s0 + s1) / 2)) > 0) continue; for (const side of [1, -1]) { const P = (a, s) => [c[0] + Math.cos(a) * (r(s) + nr * t * side), c[1] + y(s) + ny * t * side, c[2] + Math.sin(a) * (r(s) + nr * t * side)], N = a => unit([Math.cos(a) * nr * side, ny * side, Math.sin(a) * nr * side]); emit.patch([P(A, s0), P(B, s0), P(A, s1), P(B, s1)], [N(A), N(B), N(A), N(B)], o.stripe ? (i >> 1) % 2 : 0); } } } }, o);
  }
  /** A hollow pipe you can crawl through. */
  tube(a, b, r, t, o = {}) {
    const d = sub(b, a), l = Math.hypot(...d), dir = unit(d), side = unit(Math.abs(dir[1]) > 0.9 ? cross(dir, [1, 0, 0]) : cross(dir, [0, 1, 0])), up = cross(side, dir), n = o.sides || 14;
    return this.piece((x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], h = dot(p, dir), q = Math.hypot(...sub(p, mul(dir, h))), u = Math.abs(q - r) - t, v = Math.abs(h - l / 2) - l / 2; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0); },
      emit => { for (let i = 0; i < n; i++) { const R = k => add(mul(side, Math.cos((k / n) * 6.28319)), mul(up, Math.sin((k / n) * 6.28319))), A = R(i), B = R(i + 1); for (const s of [1, -1]) { const q = r + t * s; emit.smooth([add(a, mul(A, q)), add(a, mul(B, q)), add(b, mul(A, q)), add(b, mul(B, q))], [mul(A, s), mul(B, s)], Math.ceil(l / STEP)); } for (const [e, k] of [[a, -1], [b, 1]]) emit.patch([add(e, mul(A, r - t)), add(e, mul(B, r - t)), add(e, mul(A, r + t)), add(e, mul(B, r + t))], Array(4).fill(mul(dir, k)), 0); } }, o);
  }

  // ---- Bigger things made from the pieces above ----
  /** A straight wall from (x0,z0) to (x1,z1). doors = [[distance along, width, height, height off the floor]]. */
  wall(x0, z0, x1, z1, { y = 0, h = 3, t = 0.24, doors = [], mat = 'plaster' } = {}) {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, yaw = Math.atan2(-uz, ux), part = (a, b, lo, hi) => { if (b - a > 0.02 && hi - lo > 0.02) this.box([x0 + ux * (a + b) / 2, y + (lo + hi) / 2, z0 + uz * (a + b) / 2], [b - a, hi - lo, t], { yaw, mat }); };
    let at = 0; for (const [d, w, dh, lift = 0] of [...doors].sort((p, q) => p[0] - q[0])) { part(at, d - w / 2, 0, h); part(d - w / 2, d + w / 2, lift + dh, h); part(d - w / 2, d + w / 2, 0, lift); at = d + w / 2; } part(at, l, 0, h); return this;
  }
  slab(x0, z0, x1, z1, top, o = {}) { const t = o.t || 0.24; return this.box([(x0 + x1) / 2, top - t / 2, (z0 + z1) / 2], [Math.abs(x1 - x0), t, Math.abs(z1 - z0)], o); }
  /** Steps you see, with a smooth ramp underneath your hands. Climbs from (x,z0) at y0 to (x,z1) at y1. */
  stairs(x, z0, z1, y0, y1, width, mat = 'darkwood') {
    const run = Math.abs(z1 - z0), rise = y1 - y0, n = Math.round(rise / 0.2), dir = Math.sign(z1 - z0), slope = Math.atan2(rise, run), len = Math.hypot(run, rise), t = 0.3, lift = t / 2 / Math.cos(slope);
    this.box([x, (y0 + y1) / 2 - lift, (z0 + z1) / 2], [width, t, len], { pitch: dir < 0 ? slope : -slope, mat });
    for (let i = 0; i < n; i++) { const top = y0 + (rise * (i + 0.85)) / n; this.box([x, top - 0.11, z0 + dir * (run * (i + 0.5)) / n], [width + 0.02, 0.22, run / n + 0.02], { mat, ghost: true }); } return this;
  }
  /** cord = metres of cable above it. With none given it reaches up to whatever is overhead. 'fire' burns on the spot. */
  lamp(p, power = 3, cord = null) { const flame = cord === 'fire'; this.lanterns.push({ p, power, flame, loose: cord === null }); if (flame) return this; if (cord) this.bar([p[0], p[1] + 0.15, p[2]], [p[0], p[1] + 0.15 + cord, p[2]], 0.012, 0.012, { mat: 'black', ghost: true, sides: 5 }); return this; }
  post(x, z, y = 0, power = 3, mat = 'black') { this.bar([x, y - 0.3, z], [x, y + 2.35, z], 0.06, 0.045, { mat }); this.bar([x, y + 2.3, z], [x + 0.4, y + 2.35, z], 0.035, 0.03, { mat }); return this.lamp([x + 0.4, y + 2.0, z], power, 0.2); }
  table(x, z, y = 0, r = 0.55, mat = 'darkwood') { this.disc([x, y + 0.68, z], r, 0.07, { mat }); this.bar([x, y, z], [x, y + 0.66, z], 0.07, 0.06, { mat }); return this.disc([x, y + 0.03, z], r * 0.5, 0.06, { mat }); }
  chair(x, z, y = 0, yaw = 0, mat = 'darkwood') { const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, h, b) => [x + a * c + b * s, y + h, z - a * s + b * c]; this.box(at(0, 0.4, 0), [0.42, 0.06, 0.42], { yaw, mat }); this.box(at(0, 0.72, 0.19), [0.42, 0.6, 0.05], { yaw, mat }); for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) this.bar(at(a, 0, b), at(a, 0.38, b), 0.025, 0.025, { mat, sides: 5 }); return this; }
  crate(x, z, y = 0, s = 0.8, yaw = 0, mat = 'wood') { return this.box([x, y + s / 2, z], [s, s, s], { yaw, mat }); }
  tree(x, z, y, h, r, seed = 1) { let k = seed * 7.13; const rnd = () => (k = (k * 16807 + 1.7) % 1e4) / 1e4, lean = [(rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.2], top = [x + lean[0], y + h, z + lean[1]]; this.bar([x, y - 0.4, z], [x + lean[0] * 0.4, y + h * 0.45, z + lean[1] * 0.4], r, r * 0.66, { mat: 'bark', sides: 9 }); this.bar([x + lean[0] * 0.4, y + h * 0.45, z + lean[1] * 0.4], top, r * 0.66, r * 0.2, { mat: 'bark', sides: 7 });
    for (let i = 0; i < 4; i++) { const q = 0.4 + i * 0.14, a = rnd() * 6.283, l = (1.3 + rnd() * 1.3) * (1 - q * 0.5), b = [x + lean[0] * q, y + h * q, z + lean[1] * q]; this.bar(b, [b[0] + Math.cos(a) * l, b[1] + 0.5 + rnd(), b[2] + Math.sin(a) * l], r * 0.36, r * 0.09, { mat: 'bark', sides: 5 }); } for (let i = 0; i < 3; i++) { const a = rnd() * 6.283; this.bar([x + Math.cos(a) * r * 0.5, y + 0.25, z + Math.sin(a) * r * 0.5], [x + Math.cos(a) * r * 3, y - 0.12, z + Math.sin(a) * r * 3], r * 0.45, r * 0.15, { mat: 'bark', sides: 5 }); } return this; }
  tent(x, z, r, h, peak, gaps, o = {}) { this.shell([x, 0, z], [[r, -0.2], [r, h]], 0.05, { mat: 'red', stripe: true, gaps, sides: o.sides || 16 }); this.shell([x, 0, z], [[r + 0.35, h - 0.12], [0.02, peak]], 0.05, { mat: 'red', stripe: true, sides: o.sides || 16 }); return this.bar([x, 0, z], [x, peak + 0.4, z], 0.09, 0.05, { mat: 'darkwood' }); }
  stall(x, z, yaw, colour = 'teal') { const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, h, b) => [x + a * c + b * s, h, z - a * s + b * c], B = (p, size, mat, more = {}) => this.box(at(...p), size, { yaw, mat, ...more }); B([0, 0.5, 1], [2.6, 1, 0.3], 'wood'); B([0, 1.2, -1], [2.6, 2.4, 0.12], colour); for (const k of [-1.3, 1.3]) B([k, 1.2, 0], [0.12, 2.4, 2], 'wood'); B([0, 2.55, 0.1], [3, 0.1, 2.7], 'canvas', { pitch: -0.14 }); B([0, 1.25, -0.8], [2.3, 0.07, 0.35], 'wood'); for (let i = 0; i < 5; i++) if (Math.sin(x * 9 + z * 5 + i * 2.3) > -0.3) this.ball(at(-0.9 + i * 0.45, 1.42, -0.8), [0.1, 0.13, 0.1], { mat: ['yellow', 'red', 'cream', 'blue', 'teal'][i], sides: 8 }); return this; }
  clown(p, r, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b, d) => [p[0] + (a * c + d * s) * r, p[1] + b * r, p[2] + (-a * s + d * c) * r]; this.ball(p, [r, r * 1.08, r * 0.92], { mat: 'skin', sides: 18 }); this.ball(at(0, -0.02, 0.98), r * 0.2, { mat: 'red' }); for (const k of [-1, 1]) { this.ball(at(k * 0.36, 0.32, 0.78), r * 0.2, { mat: 'black' }); this.ball(at(k * 0.37, 0.3, 0.94), r * 0.07, { mat: 'yellow' }); this.ball(at(k * 0.95, 0.35, -0.1), r * 0.42, { mat: 'red', lumps: 0.5 }); this.bar(at(k * 0.36, 0.05, 0.86), at(k * 0.36, 0.62, 0.72), r * 0.035, r * 0.02, { mat: 'black', sides: 5 }); } for (let i = 0; i < 8; i++) { const a = (i / 7 - 0.5) * 1.7, b = ((i + 1) / 7 - 0.5) * 1.7; if (i < 7) this.bar(at(Math.sin(a) * 0.66, -0.62 + Math.abs(a) * 0.26, 0.8 - a * a * 0.25), at(Math.sin(b) * 0.66, -0.62 + Math.abs(b) * 0.26, 0.8 - b * b * 0.25), r * 0.075, r * 0.075, { mat: 'black', sides: 6 }); } return this; }
  carousel(x, z, r = 3) { this.disc([x, 0.14, z], r, 0.28, { mat: 'wood' }); this.bar([x, 0, z], [x, 3.6, z], 0.5, 0.4, { mat: 'cream', sides: 14 }); this.shell([x, 0, z], [[r + 0.25, 2.85], [0.02, 4.3]], 0.06, { mat: 'red', stripe: true, sides: 16 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, px = x + Math.cos(a) * r * 0.74, pz = z + Math.sin(a) * r * 0.74, y = 0.85 + (i % 2) * 0.3, t = [-Math.sin(a), Math.cos(a)]; this.bar([px, 0.28, pz], [px, 3, pz], 0.03, 0.03, { mat: 'yellow', sides: 6 }); const m = ['cream', 'black', 'teal'][i % 3]; this.bar([px - t[0] * 0.32, y, pz - t[1] * 0.32], [px + t[0] * 0.32, y, pz + t[1] * 0.32], 0.17, 0.15, { mat: m, sides: 9 }); this.bar([px + t[0] * 0.36, y, pz + t[1] * 0.36], [px + t[0] * 0.58, y + 0.45, pz + t[1] * 0.58], 0.11, 0.08, { mat: m }); this.bar([px + t[0] * 0.56, y + 0.47, pz + t[1] * 0.56], [px + t[0] * 0.8, y + 0.36, pz + t[1] * 0.8], 0.09, 0.055, { mat: m }); for (const k of [-0.26, 0.26]) this.bar([px + t[0] * k, y - 0.1, pz + t[1] * k], [px + t[0] * (k * 1.5), y - 0.5, pz + t[1] * (k * 1.5)], 0.05, 0.03, { mat: m, sides: 5 }); } return this; }

  // ---- Distance ----
  near(x, y, z) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = Math.floor(z / CELL), key = (i + 64) * 16384 + (j + 64) * 128 + k + 64; let list = this.cells.get(key); if (!list) { const cx = (i + 0.5) * CELL, cy = (j + 0.5) * CELL, cz = (k + 0.5) * CELL; list = this.shapes.filter(f => f(cx, cy, cz) < CELL * 0.92 + FAR); this.cells.set(key, list); } return list; }
  distance(x, y, z) { let d = this.base ? Math.min(this.base(x, y, z), FAR) : FAR; for (const f of this.near(x, y, z)) { const q = f(x, y, z); if (q < d) d = q; } return d; }

  /** All the visible panels as one plain mesh, coloured but not yet lit. Panels buried in something else are dropped. */
  mesh(extra = []) {
    for (const l of this.lanterns) if (l.loose) { l.loose = false; let y = l.p[1] + 0.2; while (y < l.p[1] + 9 && this.distance(l.p[0], y, l.p[2]) > 0.02) y += 0.05; this.bar([l.p[0], l.p[1] + 0.15, l.p[2]], [l.p[0], y, l.p[2]], 0.012, 0.012, { mat: 'black', ghost: true, sides: 5 }); }
    const pos = [], nor = [], col = [], kind = [], idx = []; let M, own = null; /* a panel is dropped only when it is buried in something OTHER than its own piece */
    const hidden = (p, n) => { const x = p[0] + n[0] * 0.03, y = p[1] + n[1] * 0.03, z = p[2] + n[2] * 0.03; if (this.base && this.base(x, y, z) < -0.04) return true; for (const f of this.near(x, y, z)) if (f !== own && f(x, y, z) < -0.02) return true; return false; };
    const vertex = (p, n, alt) => { const [r, g, b, k, rough] = M, tone = 1 + (noise(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9) - 0.5) * rough * 1.5 + (noise(p[0] * 4, p[1] * 4, p[2] * 4) - 0.5) * rough, c = alt ? MATERIALS.cream : [r, g, b]; pos.push(...p); nor.push(...n); for (let a = 0; a < 3; a++) col.push(Math.pow(clamp(c[a] * tone, 0, 1), 2.2)); kind.push(alt ? 0 : k); return pos.length / 3 - 1; };
    const facing = (a, b, c, n) => dot(cross(sub(pos3(b), pos3(a)), sub(pos3(c), pos3(a))), n) > 0, pos3 = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], tri = (a, b, c, n) => (facing(a, b, c, n) ? idx.push(a, b, c) : idx.push(a, c, b));
    const emit = (o, u, v, n) => { const lu = Math.hypot(...u), lv = Math.hypot(...v), nu = Math.max(1, Math.ceil(lu / STEP)), nv = Math.max(1, Math.ceil(lv / STEP)); if (lu < 0.001 || lv < 0.001) return; const ids = new Map(), id = (i, j) => { const k = i * 1000 + j; if (!ids.has(k)) ids.set(k, vertex(add(o, add(mul(u, i / nu), mul(v, j / nv))), n)); return ids.get(k); };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (hidden(add(o, add(mul(u, (i + 0.5) / nu), mul(v, (j + 0.5) / nv))), n) && hidden(add(o, add(mul(u, (i + 0.1) / nu), mul(v, (j + 0.1) / nv))), n) && hidden(add(o, add(mul(u, (i + 0.9) / nu), mul(v, (j + 0.9) / nv))), n)) continue; tri(id(i, j), id(i + 1, j), id(i + 1, j + 1), n); tri(id(i, j), id(i + 1, j + 1), id(i, j + 1), n); } };
    emit.patch = (p, n, alt) => { const mid = mul(add(add(p[0], p[1]), add(p[2], p[3])), 0.25), mn = unit(add(add(n[0], n[1]), add(n[2], n[3]))); if (hidden(mid, mn) && p.every(c => hidden(add(mul(c, 0.85), mul(mid, 0.15)), mn))) return; const q = p.map((v, i) => vertex(v, n[i], alt)); if (Math.hypot(...sub(p[0], p[1])) > 1e-4) tri(q[0], q[1], q[3], mn); if (Math.hypot(...sub(p[2], p[3])) > 1e-4) tri(q[0], q[3], q[2], mn); };
    emit.smooth = (p, [na, nb], parts) => { for (let k = 0; k < parts; k++) { const L = (a, b, t) => add(mul(a, 1 - t), mul(b, t)), s = k / parts, t = (k + 1) / parts; emit.patch([L(p[0], p[2], s), L(p[1], p[3], s), L(p[0], p[2], t), L(p[1], p[3], t)], [na, nb, na, nb], 0); } };
    emit.tri = (a, b, c, n) => { if (hidden(a, n) && hidden(b, n) && hidden(c, n)) return; const q = [a, b, c].map(v => vertex(v, n)); tri(...q, n); };
    for (const { draw, mat, own: f } of this.drawn) { M = MATERIALS[mat]; own = f; draw(emit); } own = null;
    for (const g of extra) { M = MATERIALS.soil; own = this.base; g(emit, vertex, tri, pos); }
    for (const [v, c] of emit.recolour || []) for (let a = 0; a < 3; a++) col[v * 3 + a] = Math.pow(clamp(c[a], 0, 1), 2.2);
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), kind: new Float32Array(kind), idx: new Uint32Array(idx) };
  }
}

/** Ground as a height map: cheap, and smooth enough to slide along. */
export function groundPanel(height, size, step, colour, limit = 0) { // limit = trims it to a circle
  return (emit, vertex, tri, pos) => { const n = Math.round((size * 2) / step) + 1, ids = [], off = (i, j) => limit && Math.hypot(-size + i * step, -size + j * step) > limit; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -size + i * step, z = -size + j * step, y = height(x, z), e = 0.15, nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), N = unit([nx, e * 2, nz]); ids.push([vertex([x, y, z], N), N, colour(x, y, z)]); }
    emit.recolour = emit.recolour || []; for (const [v, , c] of ids) emit.recolour.push([v, c]); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (off(i + 0.5, j + 0.5)) continue; const a = ids[j * n + i], b = ids[j * n + i + 1], c = ids[(j + 1) * n + i], d = ids[(j + 1) * n + i + 1]; tri(a[0], b[0], d[0], a[1]); tri(a[0], d[0], c[0], a[1]); } };
}
export const meadow = (x, y, z) => mix3([0.2, 0.19, 0.16], [0.26, 0.36, 0.17], smoothstep(0.34, 0.62, noise(x * 0.6, y, z * 0.6) + noise(x * 3, y, z * 3) * 0.2 - 0.08));
