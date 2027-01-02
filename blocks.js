// Sandbox building: solid shapes anyone in the room can place and remove. Shared with every player.
import { clamp } from './math.js';
import { FURNITURE } from './furniture.js';
export const SHAPES = { block: { name: 'BLOCK', half: [0.25, 0.25, 0.25] }, big: { name: 'BIG BLOCK', half: [0.6, 0.6, 0.6] }, plank: { name: 'PLANK', half: [0.25, 0.05, 0.9] }, wall: { name: 'WALL', half: [0.9, 0.7, 0.07] }, pillar: { name: 'PILLAR', half: [0.14, 0.9, 0.14] }, ramp: { name: 'RAMP', half: [0.4, 0.06, 0.95], pitch: 0.5 }, ball: { name: 'BALL', ball: 0.35, half: [0.35, 0.35, 0.35] }, lamp: { name: 'LAMP', half: [0.12, 0.12, 0.12], glow: true }, ...FURNITURE }; // new shapes go at the end: their number is sent to other players
const KINDS = Object.keys(SHAPES); export const MOST = 120;
export const cleanBlock = b => { if (!Array.isArray(b) || b.length !== 8 || !b.every(Number.isFinite) || !KINDS[b[1]]) return null; return [Math.abs(b[0] | 0), b[1], ...b.slice(2, 5).map(v => clamp(v, -200, 200)), clamp(b[5], -7, 7), ...b.slice(6).map(v => clamp(v | 0, 0, 999))]; }; // id, kind, x, y, z, turn, colour (000-999), spare

export class Blocks {
  constructor(group) { this.group = group; this.list = new Map(); this.count = 0; }
  get size() { return this.list.size; }
  /** Distance to the nearest block. */
  solid(x, y, z) {
    let best = 9; for (const b of this.list.values()) { if (b.held || b.raw[0] === this.skip) continue; const dx = x - b.p[0], dy = y - b.p[1], dz = z - b.p[2]; if (Math.hypot(dx, dy, dz) - b.r > best) continue; const u = dx * b.c - dz * b.s; let v = dy, w = dx * b.s + dz * b.c; if (b.pc !== undefined) { const t = v * b.pc + w * b.ps; w = -v * b.ps + w * b.pc; v = t; } let d; if (b.d) { const a = Math.max(Math.abs(u) - b.h[0], Math.abs(v) - b.h[1], Math.abs(w) - b.h[2]); d = a > 0.25 ? a : b.d(u, v, w); } else if (b.ball) d = Math.hypot(u, v, w) - b.ball; else { const a = Math.abs(u) - b.h[0], e = Math.abs(v) - b.h[1], f = Math.abs(w) - b.h[2]; d = Math.hypot(Math.max(a, 0), Math.max(e, 0), Math.max(f, 0)) + Math.min(Math.max(a, e, f), 0); } if (d < best) best = d; } return best;
  }
  add(raw) {
    const q = cleanBlock(raw); if (!q || this.list.has(q[0]) || this.size >= MOST) return false; const s = SHAPES[KINDS[q[1]]], b = { raw: q, p: q.slice(2, 5), h: s.half, ball: s.ball, d: s.d, falls: !!s.falls, c: Math.cos(q[5]), s: Math.sin(q[5]), r: s.ball || Math.hypot(...s.half) }; if (s.pitch) { b.pc = Math.cos(s.pitch); b.ps = Math.sin(s.pitch); } this.list.set(q[0], b); if (this.draw) b.mesh = this.draw(b, s, q); return true;
  }
  remove(id) { const b = this.list.get(id); if (!b) return false; this.list.delete(id); if (b.mesh) this.erase(b.mesh); return true; }
  /** Somebody carried one somewhere else. */
  move(raw) { const q = cleanBlock(raw), b = q && this.list.get(q[0]); if (!b || b.raw[1] !== q[1]) return false; b.raw = q; b.p = q.slice(2, 5); b.c = Math.cos(q[5]); b.s = Math.sin(q[5]); return true; }
  clear() { for (const id of [...this.list.keys()]) this.remove(id); }
  /** The block nearest to a point, if it is within reach. */
  near(p, reach = 0.35) { let best = 0, top = reach; for (const [id, b] of this.list) { const d = new Blocks().only({ ...b, held: false }).solid(...p); if (d < top) { top = d; best = id; } } return best; }
  only(b) { this.list = new Map([[1, b]]); return this; }
  /** A new block for player me, ready to send. colour = their [r, g, b] 0-9. */
  make(kind, p, turn, me, colour) { return [me * 100000 + (++this.count % 99999), KINDS.indexOf(kind), ...p.map(v => Math.round(v * 100) / 100), Math.round(turn * 1000) / 1000, colour[0] * 100 + colour[1] * 10 + colour[2], 0]; }
}
