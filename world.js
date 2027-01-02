// The whole world: a lobby in the middle, seven areas around it, each at the end of a tunnel, and four more by lift.
// Every area keeps its own coordinates; this file moves between those and the world's.
// Open space here is the UNION of the places you can be: lobby, tunnels and areas.
import { MapKit } from './mapkit.js';
import { MAP_NAMES, makeMap, MOON } from './level.js';
import { clamp, smoothstep } from './math.js';
import { reach } from './map-more.js';
import { makeLobby } from './lobby.js';
import { LIFT, cabinSpot } from './lift.js';
import { dressLower, lowAir } from './below.js';

export const HUB = 7.2, HALL = 1.1, TALL = 2.5;
// turn = which way round the lobby (degrees), hall = length of its tunnel. Worked out so that nothing overlaps.
const PLACES = { mansion: [1.4, 8.2], caves: [55, 21.7], forest: [105.6, 22.3], pizzeria: [154, 6.7], carnival: [210, 18.4], orchard: [263.7, 5], circus: [312.9, 21.3] };
/** The areas the lift goes to, and where in the world they are. Far enough out that nothing can be seen from one to another. */
const FAR = { hospital: [155, 40], harbour: [-185, 30], museum: [20, 215], peak: [-20, -215], subway: [190, -150], swamp: [-215, 170] };
const SIZE = { hospital: 21, harbour: 24, museum: 21, peak: 24, subway: 21, swamp: 24, mansion: 18, caves: 21, forest: 23.5, pizzeria: 18.5, carnival: 20.5, orchard: 15, circus: 20 };
export const ZONES = [...Object.keys(PLACES), ...Object.keys(FAR)];
const rad = d => (d * Math.PI) / 180;
/** Lobby walls between the tunnels: [direction in degrees] of each feature. */
export const SPOTS = { computer: 28, shop: 80, mirror: 288 };
/** The shop: a round room of its own, through a wide opening in the lobby wall. r = how far out its middle is, size = its radius, half = half the width of the opening, back = the wall the counter stands against. */
export const SHOP = { deg: SPOTS.shop, r: 16, size: 5.2, half: 1.6, back: 21.15 };
/** A point at a distance from the lobby's middle, in a given direction. */
export const from = (deg, r, side = 0) => { const a = rad(deg); return [-Math.sin(a) * r + Math.cos(a) * side, -Math.cos(a) * r - Math.sin(a) * side]; };

export class World {
  constructor(maps = {}) {
    this.zones = ZONES.map((id, index) => {
      const map = maps[id] || makeMap(id); if (FAR[id]) { const at = FAR[id]; return { id, index, map, name: MAP_NAMES[id], lift: true, turn: 0, yaw: 0, c: 1, s: 0, end: 0, at, size: SIZE[id], long: map.long || 0, dir: [0, 0], gate: [at[0] + map.gate[0], at[1] + map.gate[1]], open: true }; }
      const [turn, hall] = PLACES[id], a = rad(turn), c = Math.cos(a), s = Math.sin(a), [gx, gz] = map.gate, end = HUB + hall, [ex, ez] = from(turn, end);
      return { id, index, map, name: MAP_NAMES[id], turn, yaw: a, c, s, end, at: [ex - (gx * c + gz * s), ez - (-gx * s + gz * c)], size: SIZE[id], long: map.long || 0, dir: from(turn, 1), gate: [ex, ez], open: true };
    });
    this.near = this.zones.filter(z => !z.lift); this.hub = this.makeHub(); this.lanterns = [...this.hub.lanterns.map(l => ({ p: l.p, power: l.power, color: l.color, spot: [l.p[0], l.p[2]] }))]; for (const z of this.zones) for (const l of z.map.lanterns) this.lanterns.push({ p: this.toWorld(z, l.p), power: l.power, color: l.color, spot: [l.p[0], l.p[2]] });
    this.shopMid = from(SHOP.deg, SHOP.r); this.shopDir = from(SHOP.deg, 1); this.sill = from(LIFT.deg, HUB); this.solid = this.solid.bind(this);
  }
  toWorld(z, p) { return [z.at[0] + p[0] * z.c + p[2] * z.s, p[1], z.at[1] - p[0] * z.s + p[2] * z.c]; }
  toLocal(z, p) { const x = p[0] - z.at[0], y = p[2] - z.at[1]; return [x * z.c - y * z.s, p[1], x * z.s + y * z.c]; }
  turnLocal(z, v) { return [v[0] * z.c - v[2] * z.s, v[1], v[0] * z.s + v[2] * z.c]; }
  turnWorld(z, v) { return [v[0] * z.c + v[2] * z.s, v[1], -v[0] * z.s + v[2] * z.c]; }
  moon(z) { return this.turnLocal(z, MOON); }

  /** Distance to the nearest solid thing; below zero means inside it. */
  solid(x, y, z) {
    let best = -1; const r = Math.hypot(x, z);
    if (r < HUB + 26) { let free = r < HUB + 2 ? Math.min(HUB - 0.15 - r, 5.6 - y, y) : -1; const [la, , lb] = cabinSpot(...this.sill, LIFT.deg, [x, y, z]); if (Math.abs(la) < LIFT.half + 1 && lb > -1) free = Math.max(free, Math.min(LIFT.half - Math.abs(la), y, LIFT.tall - y, lb + 0.9, LIFT.deep - lb)); { const [cx, cz] = this.shopMid, [dx, dz] = this.shopDir, u = x * dx + z * dz, v = Math.abs(x * dz - z * dx), far = Math.hypot(x - cx, z - cz); if (far < SHOP.size + 1) free = Math.max(free, Math.min(SHOP.size - 0.13 - far, y, 5 - y)); if (v < SHOP.half + 1 && u > HUB - 1 && u < SHOP.r) free = Math.max(free, Math.min(SHOP.half - v, y, TALL - y, u - HUB + 0.9, SHOP.r - SHOP.size + 1.4 - u)); } for (const q of this.near) { const u = x * q.dir[0] + z * q.dir[1]; if (u < HUB - 1 || u > q.end + 1.8) continue; const v = Math.abs(x * q.dir[1] - z * q.dir[0]); if (v > HALL + 1) continue; free = Math.max(free, Math.min(HALL - v, y, TALL - y, u - HUB + 0.9, (q.open ? q.end + 1.6 : q.end - 0.5) - u)); } if (free > best) best = Math.min(free, this.hub.distance(x, y, z)); }
    for (const q of this.zones) { if (!q.open) continue; const dx = x - q.at[0], dz = z - q.at[1], lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c; if (reach(lx, lz, q.long) > q.size) continue; const d = q.map.solid(lx, y, lz); if (d > best) best = d; } return best;
  }

  /** Height of the water surface at a point, or null on dry land. */
  waterAt(p) { for (const q of this.zones) { const w = q.map.water; if (!w || !q.open || !this.inside(q, p)) continue; const l = this.toLocal(q, p); for (const [x, y, z, r] of w) if (Math.hypot(l[0] - x, l[2] - z) < r && p[1] < y + 1.2) return y; } return null; }

  /** Which area is this point in? Returns the zone, or null for the lobby and its tunnels. */
  zoneAt(p) { if (this.inShop(p)) return null; for (const q of this.near) { const u = p[0] * q.dir[0] + p[2] * q.dir[1], v = Math.abs(p[0] * q.dir[1] - p[2] * q.dir[0]); if (v < HALL + 0.3 && u < q.end + 0.4 && u > 0) continue; if (this.inside(q, p) && Math.hypot(p[0], p[2]) > HUB + 1) return q; } for (const q of this.zones) if (q.lift && this.inside(q, p)) return q; return null; }
  /** In the shop, or in its doorway? deep = right inside, where the lobby's other doors are out of sight. */
  inShop(p, deep = false) { const u = p[0] * this.shopDir[0] + p[2] * this.shopDir[1], v = Math.abs(p[0] * this.shopDir[1] - p[2] * this.shopDir[0]); return Math.hypot(p[0] - this.shopMid[0], p[2] - this.shopMid[1]) < SHOP.size + 0.3 || (!deep && u > HUB - 0.3 && u < SHOP.r && v < SHOP.half + 0.2); }
  /** How far along a tunnel: { zone, t } with t = 0 at the lobby and 1 at the area. */
  hallAt(p) { for (const q of this.near) { const u = p[0] * q.dir[0] + p[2] * q.dir[1], v = Math.abs(p[0] * q.dir[1] - p[2] * q.dir[0]); if (u > HUB - 0.5 && u < q.end + 0.5 && v < HALL + 0.3) return { zone: q, t: clamp((u - HUB) / (q.end - HUB), 0, 1) }; } return null; }

  /** Light, mist and ceiling height where you are, blending smoothly through the tunnels. */
  air(p) { const a = this.fairAir(p); return this.low ? lowAir(a) : a; }
  fairAir(p) {
    const hub = { outside: 0, ambient: 0.8, fog: 0.012, ceiling: 3.6, warm: 1 }, of = q => ({ outside: q.map.indoor ? 0 : 1, ambient: q.map.ambient, fog: q.map.fog, ceiling: q.map.ceiling }), zone = this.zoneAt(p); if (zone) return of(zone);
    const hall = this.hallAt(p); if (!hall) return hub; const t = smoothstep(0.25, 1, hall.t), b = of(hall.zone), mix = k => hub[k] + (b[k] - hub[k]) * t; return { outside: mix('outside'), ambient: mix('ambient'), fog: mix('fog'), ceiling: 2.4, warm: 1 - t };
  }
  /** Should this area be drawn? Only when you are in it or could see into it. */
  visible(q, p) { return !this.inShop(p, true) && this.seen(q, p); }
  seen(q, p) { return (!q.lift && Math.hypot(p[0] - q.gate[0], p[2] - q.gate[1]) < 17) || this.inside(q, p); }
  /** Is a point within an area's grounds, or `more` metres outside them? */
  inside(q, p, more = 0) { const l = this.toLocal(q, p); return reach(l[0], l[2], q.long) < q.size + more; }

  /** What hangs and lies about in the lower lobby. Built only for its looks: see below.js. */
  makeLower() { const k = dressLower(new MapKit(), { HUB, from, turns: this.near.map(z => z.turn) }); return { id: 'lower', kit: k, lanterns: [], pears: [], hides: [], distance: (x, y, z) => this.hub.distance(x, y, z), solid: (x, y, z) => this.hub.distance(x, y, z), ground: () => 0, indoor: true, ambient: 0.05, fog: 0.05, mirror: null }; }
  makeHub() {
    const k = makeLobby(this.near, { HUB, HALL, TALL, SPOTS, SHOP, from });
    return { id: 'hub', name: 'Lobby', kit: k, lanterns: k.lanterns, pears: k.pears, hides: [], distance: (x, y, z) => k.distance(x, y, z), solid: (x, y, z) => k.distance(x, y, z), ground: () => 0, indoor: true, ambient: 0.8, fog: 0.012, mirror: null };
  }
}
