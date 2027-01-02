// Where enemies can walk. Finds every floor in the level, upstairs and down, and joins
// neighbouring spots, so paths can go up staircases and through doorways.
export const NAV_CELL = 0.5;

export class Nav {
  constructor(solid, { min, max }) {
    const C = NAV_CELL, nx = Math.round((max[0] - min[0]) / C), nz = Math.round((max[2] - min[2]) / C), spots = []; this.min = min; this.nx = nx; this.nz = nz; let columns = Array.from({ length: nx * nz }, () => []);
    // Steps and slopes are fine, but nobody climbs up on chairs, tables or carts.
    const ledge = (a, b) => { if (Math.abs(b.y - a.y) < 0.22) return false; let was = a.y; for (let t = 1; t < 5; t++) { const x = a.x + (b.x - a.x) * t / 4, z = a.z + (b.z - a.z) * t / 4; let y = Math.max(a.y, b.y) + 0.5; for (let i = 0; i < 30; i++) { const d = solid(x, y, z); if (d < 0.012) break; y -= Math.max(d * 0.9, 0.012); } if (Math.abs(y - was) > 0.34) return true; was = y; } return false; };
    const steep = (x, y, z) => { const e = 0.07, a = solid(x + e, y, z) - solid(x - e, y, z), b = solid(x, y + e, z) - solid(x, y - e, z), c = solid(x, y, z + e) - solid(x, y, z - e); return b < 0.64 * Math.hypot(a, b, c); }; // the side of a tent is not a floor
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const x = min[0] + (i + 0.5) * C, z = min[2] + (k + 0.5) * C; let y = max[1], inside = solid(x, y, z) < 0;
      while (y > min[1]) { const d = solid(x, y, z); if (inside) { y -= 0.15; if (d > 0.05) inside = false; continue; } if (d > 0.012) { y -= Math.max(d * 0.9, 0.012); continue; }
        if (!steep(x, y, z) && solid(x, y + 0.5, z) > 0.06 && solid(x, y + 1.3, z) > 0.38 && solid(x, y + 1.08, z) > 0.38 && solid(x, y + 0.9, z) > 0.2 && solid(x, y + 1.9, z) > 0.1) { columns[i + k * nx].push(spots.length); spots.push({ x, y, z, i, k, next: [], tight: ((d) => (d < 0.14 ? 40 : d < 0.3 ? 6 : 1))(Math.min(solid(x, y + 0.5, z), solid(x, y + 0.8, z))) }); /* tight = brushing past furniture: only if there is no better way */ } inside = true; y -= 0.15; }
    }
    for (const a of spots) for (const [di, dk, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) { const i = a.i + di, k = a.k + dk; if (i < 0 || k < 0 || i >= nx || k >= nz) continue; for (const q of columns[i + k * nx]) { const b = spots[q]; if (Math.abs(b.y - a.y) < 0.4 && !ledge(a, b) && solid((a.x + b.x) / 2, Math.max(a.y, b.y) + 1.1, (a.z + b.z) / 2) > 0.36) a.next.push([q, w * b.tight]); } }
    const mark = new Int32Array(spots.length).fill(-1); let best = [], id = 0; // keep only the biggest connected area
    for (let s = 0; s < spots.length; s++) { if (mark[s] >= 0) continue; const group = [s]; mark[s] = id; for (let g = 0; g < group.length; g++) for (const [q] of spots[group[g]].next) if (mark[q] < 0) { mark[q] = id; group.push(q); } id++; if (group.length > best.length) best = group; }
    const to = new Map(best.map((s, i) => [s, i])); this.nodes = best.map(s => ({ ...spots[s], next: spots[s].next.filter(([q]) => to.has(q)).map(([q, w]) => [to.get(q), w]) })); this.columns = columns.map(list => list.filter(s => to.has(s)).map(s => to.get(s))); this.area = this.nodes.length * C * C;
  }
  point(n) { const p = this.nodes[n]; return [p.x, p.y, p.z]; }
  random(rnd) { return Math.min(Math.floor(rnd() * this.nodes.length), this.nodes.length - 1); }
  /** The walkable spot closest to a point, preferring the same floor. */
  nearest(x, y, z) {
    const ci = Math.floor((x - this.min[0]) / NAV_CELL), ck = Math.floor((z - this.min[2]) / NAV_CELL); let best = -1, bd = 1e9;
    const look = n => { const p = this.nodes[n], d = (p.x - x) ** 2 + (p.z - z) ** 2 + ((p.y - y) * 2) ** 2; if (d < bd) { bd = d; best = n; } };
    for (let r = 0; r < 5; r++) { for (let k = ck - r; k <= ck + r; k++) for (let i = ci - r; i <= ci + r; i++) { if (Math.max(Math.abs(i - ci), Math.abs(k - ck)) !== r || i < 0 || k < 0 || i >= this.nx || k >= this.nz) continue; for (const n of this.columns[i + k * this.nx]) look(n); } if (best >= 0 && bd < (r * NAV_CELL) ** 2 + 0.3) return best; }
    for (let n = 0; n < this.nodes.length; n++) look(n); return best;
  }
  /** Distances spreading outwards from a goal. Walk downhill on them to get there. */
  spread(goal, field, until = -1) { field.fill(1e9); field[goal] = 0; let wave = [goal], spare = 8; /* stops soon after reaching the walker */ while (wave.length && (until < 0 || field[until] > 9e8 || spare-- > 0)) { const next = []; for (const n of wave) for (const [q, w] of this.nodes[n].next) if (field[n] + w < field[q] - 1e-4) { field[q] = field[n] + w; next.push(q); } wave = next; } return field; }
  downhill(n, field) { let best = n, v = field[n]; for (const [q] of this.nodes[n].next) if (field[q] < v) { v = field[q]; best = q; } return best; }
}
