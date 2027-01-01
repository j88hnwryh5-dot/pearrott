// The whole world: a lobby in the middle and seven areas around it, each at the end of a tunnel.
// Every area keeps its own coordinates; this file moves between those and the world's.
// Open space here is the UNION of the places you can be: lobby, tunnels and areas.
import { MapKit } from './mapkit.js';
import { MAP_NAMES, makeMap, MOON } from './level.js';
import { clamp, smoothstep } from './math.js';
import { reach } from './map-more.js';

export const HUB = 7.2, HALL = 1.1, TALL = 2.5;
// turn = which way round the lobby (degrees), hall = length of its tunnel. Worked out so that nothing overlaps.
const PLACES = { mansion: [1.4, 8.2], caves: [55, 21.7], forest: [105.6, 22.3], pizzeria: [154, 6.7], carnival: [210, 18.4], orchard: [263.7, 5], circus: [312.9, 21.3] };
const SIZE = { mansion: 18, caves: 21, forest: 23.5, pizzeria: 18.5, carnival: 20.5, orchard: 15, circus: 20 };
export const ZONES = Object.keys(PLACES);
const rad = d => (d * Math.PI) / 180;
/** Lobby walls between the tunnels: [direction in degrees] of each feature. */
export const SPOTS = { computer: 28, shop: 337, mirror: 288 };
/** A point at a distance from the lobby's middle, in a given direction. */
export const from = (deg, r, side = 0) => { const a = rad(deg); return [-Math.sin(a) * r + Math.cos(a) * side, -Math.cos(a) * r - Math.sin(a) * side]; };

export class World {
  constructor(maps = {}) {
    this.zones = ZONES.map((id, index) => {
      const map = maps[id] || makeMap(id), [turn, hall] = PLACES[id], a = rad(turn), c = Math.cos(a), s = Math.sin(a), [gx, gz] = map.gate, end = HUB + hall, [ex, ez] = from(turn, end);
      return { id, index, map, name: MAP_NAMES[id], turn, yaw: a, c, s, end, at: [ex - (gx * c + gz * s), ez - (-gx * s + gz * c)], size: SIZE[id], long: map.long || 0, dir: from(turn, 1), gate: [ex, ez], open: true };
    });
    this.hub = this.makeHub(); this.lanterns = [...this.hub.lanterns.map(l => ({ p: l.p, power: l.power }))]; for (const z of this.zones) for (const l of z.map.lanterns) this.lanterns.push({ p: this.toWorld(z, l.p), power: l.power });
    this.solid = this.solid.bind(this);
  }
  toWorld(z, p) { return [z.at[0] + p[0] * z.c + p[2] * z.s, p[1], z.at[1] - p[0] * z.s + p[2] * z.c]; }
  toLocal(z, p) { const x = p[0] - z.at[0], y = p[2] - z.at[1]; return [x * z.c - y * z.s, p[1], x * z.s + y * z.c]; }
  turnLocal(z, v) { return [v[0] * z.c - v[2] * z.s, v[1], v[0] * z.s + v[2] * z.c]; }
  turnWorld(z, v) { return [v[0] * z.c + v[2] * z.s, v[1], -v[0] * z.s + v[2] * z.c]; }
  moon(z) { return this.turnLocal(z, MOON); }

  /** Distance to the nearest solid thing; below zero means inside it. */
  solid(x, y, z) {
    let best = -1; const r = Math.hypot(x, z);
    if (r < HUB + 26) { let free = r < HUB + 2 ? Math.min(HUB - 0.15 - r, 5.6 - y, y) : -1; for (const q of this.zones) { const u = x * q.dir[0] + z * q.dir[1]; if (u < HUB - 1 || u > q.end + 1.8) continue; const v = Math.abs(x * q.dir[1] - z * q.dir[0]); if (v > HALL + 1) continue; free = Math.max(free, Math.min(HALL - v, y, TALL - y, u - HUB + 0.9, (q.open ? q.end + 1.6 : q.end - 0.5) - u)); } if (free > best) best = Math.min(free, this.hub.distance(x, y, z)); }
    for (const q of this.zones) { if (!q.open) continue; const dx = x - q.at[0], dz = z - q.at[1], lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c; if (reach(lx, lz, q.long) > q.size) continue; const d = q.map.solid(lx, y, lz); if (d > best) best = d; } return best;
  }

  /** Which area is this point in? Returns the zone, or null for the lobby and its tunnels. */
  zoneAt(p) { for (const q of this.zones) { const u = p[0] * q.dir[0] + p[2] * q.dir[1], v = Math.abs(p[0] * q.dir[1] - p[2] * q.dir[0]); if (v < HALL + 0.3 && u < q.end + 0.4 && u > 0) continue; if (this.inside(q, p) && Math.hypot(p[0], p[2]) > HUB + 1) return q; } return null; }
  /** How far along a tunnel: { zone, t } with t = 0 at the lobby and 1 at the area. */
  hallAt(p) { for (const q of this.zones) { const u = p[0] * q.dir[0] + p[2] * q.dir[1], v = Math.abs(p[0] * q.dir[1] - p[2] * q.dir[0]); if (u > HUB - 0.5 && u < q.end + 0.5 && v < HALL + 0.3) return { zone: q, t: clamp((u - HUB) / (q.end - HUB), 0, 1) }; } return null; }

  /** Light, mist and ceiling height where you are, blending smoothly through the tunnels. */
  air(p) {
    const hub = { outside: 0, ambient: 1.15, fog: 0.022, ceiling: 3.6 }, of = q => ({ outside: q.map.indoor ? 0 : 1, ambient: q.map.ambient, fog: q.map.fog, ceiling: q.map.ceiling }), zone = this.zoneAt(p); if (zone) return of(zone);
    const hall = this.hallAt(p); if (!hall) return hub; const t = smoothstep(0.25, 1, hall.t), b = of(hall.zone), mix = k => hub[k] + (b[k] - hub[k]) * t; return { outside: mix('outside'), ambient: mix('ambient'), fog: mix('fog'), ceiling: 2.4 };
  }
  /** Should this area be drawn? Only when you are in it or could see into it. */
  visible(q, p) { return Math.hypot(p[0] - q.gate[0], p[2] - q.gate[1]) < 17 || this.inside(q, p); }
  /** Is a point within an area's grounds, or `more` metres outside them? */
  inside(q, p, more = 0) { const l = this.toLocal(q, p); return reach(l[0], l[2], q.long) < q.size + more; }

  /** The lobby: the inside of a huge hollow pear tree. */
  makeHub() {
    const k = new MapKit(), R = HUB, face = (deg, r, y, size, o = {}) => { const [x, z] = from(deg, r, o.side || 0); return k.box([x, y, z], size, { yaw: rad(deg), ...o }); }, shellAngle = deg => { const [x, z] = from(deg, 1); return Math.atan2(z, x); };
    k.disc([0, -0.1, 0], R + 0.5, 0.2, { mat: 'floorboards' }); k.disc([0, 0.012, 0], 2.6, 0.02, { mat: 'carpet' }); k.disc([0, 0.02, 0], 1.9, 0.02, { mat: 'yellow' }); k.disc([0, 0.028, 0], 1.75, 0.02, { mat: 'greenpaper' });
    k.shell([0, 0, 0], [[R + 0.1, -0.2], [R + 0.1, 3.3], [R - 0.5, 4]], 0.14, { mat: 'bark', sides: 42, gaps: [...this.zones.map(q => [shellAngle(q.turn), HALL * 2, TALL]), [shellAngle(SPOTS.mirror), 1.7, 2.05]] }); k.shell([0, 0, 0], [[R + 0.2, 3.7], [0.05, 5.5]], 0.1, { mat: 'darkwood', sides: 28 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28319; k.bar([Math.cos(a) * (R - 0.1), 3.6, Math.sin(a) * (R - 0.1)], [Math.cos(a) * 0.3, 5.25, Math.sin(a) * 0.3], 0.1, 0.07, { mat: 'bark', sides: 7 }); }
    for (const q of this.zones) { // tunnels: plank walls, a runner on the floor, lamps, and a frame at each end
      const L = q.end - R, mid = R + L / 2, yaw = rad(q.turn); for (const s of [-1, 1]) face(q.turn, mid, TALL / 2, [0.2, TALL + 0.2, L + 0.3], { side: s * (HALL + 0.1), mat: 'wood' }); face(q.turn, mid - 0.1, -0.1, [HALL * 2 + 0.4, 0.2, L + 0.2], { mat: 'floorboards' }); face(q.turn, mid, TALL + 0.1, [HALL * 2 + 0.4, 0.2, L + 0.3], { mat: 'darkwood' }); face(q.turn, mid, 0.01, [1, 0.02, L], { mat: 'carpet' });
      for (const r of [R - 0.08, q.end - 0.1]) { for (const s of [-1, 1]) face(q.turn, r, TALL / 2, [0.16, TALL, 0.3], { side: s * (HALL + 0.02), mat: 'darkwood' }); face(q.turn, r, TALL + 0.02, [HALL * 2 + 0.2, 0.2, 0.34], { mat: 'darkwood' }); }
      const n = Math.max(1, Math.round(L / 6.5)); for (let i = 0; i < n; i++) { const [x, z] = from(q.turn, R + (L * (i + 0.5)) / n, i % 2 ? 0.7 : -0.7); k.lamp([x, 1.95, z], 1.5); }
      const [sx, sz] = from(q.turn, R - 0.24); k.box([sx, 2.86, sz], [1.9, 0.44, 0.08], { yaw, mat: 'darkwood' }); // name board
    }
    // Mirror alcove, with its frame
    const M = SPOTS.mirror; for (const s of [-1, 1]) face(M, R + 1.75, 1.05, [0.16, 2.3, 3.3], { side: s * 1.05, mat: 'black' }); face(M, R + 3.4, 1.05, [2.2, 2.3, 0.16], { mat: 'black' }); face(M, R + 1.75, 2.15, [2.2, 0.16, 3.3], { mat: 'black' }); face(M, R + 1.75, -0.06, [2.2, 0.14, 3.4], { mat: 'floorboards' }); for (const s of [-1, 1]) face(M, R - 0.04, 1.05, [0.12, 2.16, 0.16], { side: s * 0.89, mat: 'yellow' }); face(M, R - 0.04, 2.1, [1.9, 0.12, 0.16], { mat: 'yellow' });
    // Computer desk
    const C = SPOTS.computer; face(C, R - 0.6, 0.11, [1.5, 0.22, 0.6], { mat: 'darkwood' }); face(C, R - 0.3, 0.6, [0.5, 0.9, 0.2], { mat: 'black' }); face(C, R - 0.3, 0.99, [1.24, 0.82, 0.3], { mat: 'metal' }); face(C, R - 0.3, 1.43, [0.9, 0.06, 0.24], { mat: 'black' }); face(C, R - 0.66, 0.34, [0.14, 0.26, 0.14], { mat: 'metal', ghost: true }); // nothing solid where your wings need to go
    for (const s of [-1, 1]) face(C, R - 0.35, 0.3, [0.3, 0.6, 0.3], { side: s * 1.0, mat: 'wood' });
    // Shop: counter, back board, shelf and a round stand for the model
    const S = SPOTS.shop; face(S, R - 0.24, 1.2, [3.1, 1.5, 0.1], { mat: 'greenpaper' }); for (const s of [-1, 1]) face(S, R - 0.3, 1.25, [0.12, 2.5, 0.2], { side: s * 1.6, mat: 'darkwood' }); face(S, R - 0.55, 2.42, [3.6, 0.08, 1], { mat: 'canvas', pitch: 0.2 }); const [mx, mz] = from(S, R - 1, -0.95); k.disc([mx, 0.1, mz], 0.42, 0.2, { mat: 'yellow' }); k.disc([mx, 0.05, mz], 0.52, 0.1, { mat: 'darkwood' }); face(S, R - 0.5, 0.2, [1.5, 0.4, 0.4], { side: 0.6, mat: 'darkwood' });
    for (const [d, r, s] of [[80, 6.5, 0.45], [84, 6.3, 0.3], [237, 6.5, 0.5], [130, 6.5, 0.4]]) { const [x, z] = from(d, r); k.crate(x, z, 0, s, d); } for (const d of [182, 232]) { const [x, z] = from(d, 6.2); k.ball([x, 0.16, z], [0.45, 0.2, 0.45], { mat: d > 200 ? 'red' : 'teal', sides: 16 }); }
    k.lamp([0, 2.7, 0], 5); for (const [d, r, p] of [[C + 9, 5.6, 2], [S - 2, 5.3, 2.6], [M, 5.6, 1.8], [130, 5.8, 2], [182, 5.6, 2], [237, 5.6, 2], [80, 5.8, 2]]) { const [x, z] = from(d, r); k.lamp([x, 2.45, z], p); }
    const pears = [182, 190, 232, 130].map((d, i) => { const [x, z] = from(d, 5.2); return [x, z, 0.2 + i * 0.01]; });
    return { id: 'hub', name: 'Lobby', kit: k, lanterns: k.lanterns, pears, hides: [], distance: (x, y, z) => k.distance(x, y, z), solid: (x, y, z) => k.distance(x, y, z), ground: () => 0, indoor: true, ambient: 1.15, fog: 0.022, mirror: null };
  }
}
