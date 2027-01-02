// Turns distance functions into smooth meshes, and bakes light into them.
import { lean } from './lean.js';
import { gradient, clamp, smoothstep } from './math.js';

/**
 * "Surface nets" mesher. Skips empty blocks, so a large world stays affordable.
 * field(x,y,z) -> distance, bounds {min,max}, cell = triangle size in metres.
 */
export function sculpt(field, bounds, cell) {
  if (lean.on) cell *= cell < 0.1 ? 1.35 : 1.25;
  const [x0, y0, z0] = bounds.min;
  const nx = Math.ceil((bounds.max[0] - x0) / cell) + 1, ny = Math.ceil((bounds.max[1] - y0) / cell) + 1, nz = Math.ceil((bounds.max[2] - z0) / cell) + 1;
  const g = new Float32Array(nx * ny * nz), B = 5, reach = B * cell * 0.87 * 1.25, at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = field(x0 + (i + (B - 1) / 2) * cell, y0 + (j + (B - 1) / 2) * cell, z0 + (k + (B - 1) / 2) * cell), skip = Math.abs(d) > reach;
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      g[at(a, b, c)] = skip ? d : field(x0 + a * cell, y0 + b * cell, z0 + c * cell);
  }
  const ids = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let a = 0; a < 8; a++) for (let axis = 1; axis < 8; axis <<= 1) {
      if (a & axis) continue;
      const b = a | axis;
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      sx += (a & 1) + (axis === 1 ? t : 0); sy += ((a >> 1) & 1) + (axis === 2 ? t : 0); sz += (a >> 2) + (axis === 4 ? t : 0); n++;
    }
    ids[at(i, j, k)] = pos.length / 3;
    pos.push(x0 + (i + sx / n) * cell, y0 + (j + sy / n) * cell, z0 + (k + sz / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(ids[at(i, j - 1, k - 1)], ids[at(i, j, k - 1)], ids[at(i, j, k)], ids[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(ids[at(i - 1, j, k - 1)], ids[at(i - 1, j, k)], ids[at(i, j, k)], ids[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(ids[at(i - 1, j - 1, k)], ids[at(i, j - 1, k)], ids[at(i, j, k)], ids[at(i - 1, j, k)], !s);
  }
  const mesh = { pos: new Float32Array(pos), nor: new Float32Array(pos.length), idx: new Uint32Array(idx) }, n = [0, 0, 0];
  for (let i = 0; i < pos.length; i += 3) { gradient(field, pos[i], pos[i + 1], pos[i + 2], cell * 0.5, n); mesh.nor.set(n, i); }
  return mesh;
}

const toLinear = c => Math.pow(clamp(c, 0, 1), 2.2);

/** Paints a mesh: paint(x,y,z,normal) -> sRGB colour. */
export function paint(mesh, painter) {
  const { pos, nor } = mesh, col = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const c = painter(pos[i], pos[i + 1], pos[i + 2], [nor[i], nor[i + 1], nor[i + 2]]);
    for (let a = 0; a < 3; a++) col[i + a] = toLinear(c[a]);
  }
  mesh.col = col;
  return mesh;
}

/** How much of a light gets from p towards direction d: 0 blocked, 1 clear. */
function lightThrough(field, x, y, z, d, length, softness) {
  let light = 1, t = 0.08;
  for (let i = 0; i < 26 && t < length; i++) {
    const h = field(x + d[0] * t, y + d[1] * t, z + d[2] * t);
    if (h < 0.004) return 0;
    light = Math.min(light, (softness * h) / t);
    t += clamp(h, 0.06, 1);
  }
  return smoothstep(0, 1, light);
}

/**
 * Bakes ambient shade, moon shadows and lantern light into vertices.
 * `bake` holds lantern colour (rgb) and moon visibility (a) per vertex.
 */
export function bakeVertex(mesh, i, field, moon, lanterns, lampColor) {
  const { pos, nor, col, bake, lit: from } = mesh, p = i * 3;
  const nx = nor[p], ny = nor[p + 1], nz = nor[p + 2], x = pos[p] + nx * 0.05, y = pos[p + 1] + ny * 0.05, z = pos[p + 2] + nz * 0.05;
  let shade = 0, weight = 1;
  for (const h of [0.12, 0.3, 0.6, 1]) { shade += weight * Math.max(h - field(x + nx * h, y + ny * h, z + nz * h), 0) / h; weight *= 0.72; }
  const open = clamp(1 - shade * 0.42, 0.12, 1);
  for (let a = 0; a < 3; a++) col[p + a] *= open;
  const facing = nx * moon[0] + ny * moon[1] + nz * moon[2];
  let r = 0, g = 0, b = 0, sum = 0, sx = 0, sy = 0, sz = 0;
  for (const lamp of lanterns) {
    const tint = lamp.color || lampColor;
    const dx = lamp.p[0] - x, dy = lamp.p[1] - y, dz = lamp.p[2] - z, dist = Math.hypot(dx, dy, dz);
    if (dist > 7) continue;
    const back = lamp.power * 0.07 * open * (1 - smoothstep(3, 7, dist)) / (0.8 + dist * 0.6); r += back * tint[0]; g += back * tint[1] * 0.9; b += back * tint[2] * 0.9; // light that has already bounced off something
    const d = [dx / dist, dy / dist, dz / dist], lit = (nx * d[0] + ny * d[1] + nz * d[2]) * 0.85 + 0.15;
    if (lit <= 0) continue;
    const bare = lamp.power * lit / (0.25 + dist * dist * 0.5) * (1 - smoothstep(4.5, 7, dist)); if (bare < 0.012) continue; // too faint to see, so not worth tracing
    const e = bare * lightThrough(field, x, y, z, d, dist - 0.25, 7);
    r += e * tint[0]; g += e * tint[1]; b += e * tint[2]; sum += e; sx += e * d[0]; sy += e * d[1]; sz += e * d[2];
  }
  if (from && sum > 0) from.set([sx / sum, sy / sum, sz / sum], p); // its length says how much the light agrees on one direction
  bake.set([r, g, b, facing > 0 ? lightThrough(field, x, y, z, moon, 9, 9) : 0], i * 4);
}

/** Joins painted meshes into one, so they cost a single draw call. */
export function merge(list) {
  const out = {}, count = list.reduce((n, m) => n + m.pos.length / 3, 0);
  for (const [key, size] of [['pos', 3], ['nor', 3], ['col', 3], ['bake', 4], ['lit', 3], ['kind', 1], ['skin', 1]]) {
    if (!list[0][key]) continue;
    out[key] = new Float32Array(count * size); let o = 0;
    for (const m of list) { out[key].set(m[key], o); o += m[key].length; }
  }
  out.idx = new Uint32Array(list.reduce((n, m) => n + m.idx.length, 0));
  let o = 0, base = 0;
  for (const m of list) { for (let i = 0; i < m.idx.length; i++) out.idx[o++] = m.idx[i] + base; base += m.pos.length / 3; }
  return out;
}

/** Spins a profile [[radius, height], ...] around the y axis. */
export function lathe(profile, segments) {
  const pos = [], nor = [], idx = [], rows = profile.length;
  for (let r = 0; r < rows; r++) {
    const a = profile[Math.max(r - 1, 0)], b = profile[Math.min(r + 1, rows - 1)], ty = b[1] - a[1], tr = b[0] - a[0], l = Math.hypot(ty, tr) || 1;
    for (let s = 0; s <= segments; s++) {
      const t = (s / segments) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t);
      pos.push(profile[r][0] * c, profile[r][1], profile[r][0] * q); nor.push((ty / l) * c, -tr / l, (ty / l) * q);
      if (r < rows - 1 && s < segments) { const i = r * (segments + 1) + s, u = i + segments + 1; idx.push(i, u, i + 1, i + 1, u, u + 1); }
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}

/** Moves, and optionally scales, a mesh in place. */
export function place(mesh, offset, scale = 1) {
  for (let i = 0; i < mesh.pos.length; i++) mesh.pos[i] = mesh.pos[i] * scale + offset[i % 3];
  return mesh;
}
