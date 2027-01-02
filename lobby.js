// The lobby: a bright, warm round cabin where nothing ever hunts you. Everything here is soft, light and lit.
import { MapKit } from './mapkit.js';
import { makeRandom } from './math.js';
import { LIFT, cabin } from './lift.js';

/** Creamy light, much less orange than the lanterns out in the areas. */
const SOFT = [1, 0.76, 0.48], rad = d => (d * Math.PI) / 180;
/** One dial for how bright every soft lamp is. */
const GLOW = 0.5;
/** Where each corner is, in degrees round the room. They sit between the tunnels. */
const FIRE = 337, BOOKS = 130, SOFA = 182, NEST = 246;

/** The game podiums. */
export const PODIUMS = [{ mode: 'free', deg: 139, r: 3.75, ring: 'leaf' }, { mode: 'hunt', deg: 67.6, r: 4.5, ring: 'coral' }, { mode: 'imposter', deg: 287, r: 3.6, ring: 'sky' }, { mode: 'sandbox', deg: 246, r: 3.6, ring: 'butter' }, { mode: 'infect', deg: 28, r: 3.5, ring: 'sage' }, { mode: 'hot', deg: 337, r: 3.4, ring: 'coral' }, { mode: 'rush', deg: 182, r: 3.75, ring: 'butter' }, { mode: 'freeze', deg: 92.6, r: 4.5, ring: 'sky' }, { mode: 'dark', deg: 214, r: 3.4, ring: 'coral' }], PODIUM = { top: 0.52, desk: 0.56, low: 0.37 };
/** The quest board, above the books. */
export const QUEST_WALL = { deg: BOOKS, y: 2.12 };
/** Where the toys are. toys.js makes the parts that move. */
export const TOYS = { hoop: { deg: 249, out: 0.5, y: 1.72 }, tramp: { r: 0.78, h: 0.17 }, bag: { deg: BOOKS - 9, r: 5.3, high: 3.75, long: 2.95 }, targets: [[-0.95, 1.45, 0.16], [0.05, 1.85, 0.22], [1.0, 1.5, 0.16]].map(([side, y, slide]) => ({ deg: SOFA, r: 5.95, side, y, slide, drop: 1.5 })), trays: [[166, 4.15], [198, 4.15]] };

/**
 * What stands in the shop. phi = which way round the room from the counter (degrees), r = how far from the middle.
 * kind: head = a wooden head, body = a whole wooden bird, hand = a cushion, fx = a bowl that the effect drifts out of.
 */
export const STANDS = [
  ...['crown', 'viking', 'wizard', 'pirate', 'unicorn'].map((id, i) => ({ id, phi: 50 + i * 20, r: 4.15, kind: 'head' })), ...['goggles', 'mask', 'tache'].map((id, i) => ({ id, phi: -50 - i * 20, r: 4.15, kind: 'head' })), { id: 'lei', phi: -110, r: 4.15, kind: 'head' }, { id: 'boxing', phi: -130, r: 4.15, kind: 'hand' },
  ...['royal', 'hoodie', 'cape', 'raincoat'].map((id, i) => ({ id, phi: [55, -55, 125, -125][i], r: 2.05, kind: 'body' })), { id: 'fx-gold', phi: 148, r: 3.9, kind: 'fx' }, { id: 'fx-confetti', phi: -148, r: 3.9, kind: 'fx' },
], STAND = { y: 0.82, body: 1.02 };

export function makeLobby(zones, { HUB: R, HALL, TALL, SPOTS, SHOP, from }) {
  const k = new MapKit(), rnd = makeRandom(11);
  const at = (deg, r, y, side = 0) => { const [x, z] = from(deg, r, side); return [x, y, z]; };
  const face = (deg, r, y, size, o = {}) => k.box(at(deg, r, y, o.side), size, { yaw: rad(deg), ...o });
  const light = (p, power, cord = null, more = {}) => { k.lamp(p, power * GLOW, cord); Object.assign(k.lanterns[k.lanterns.length - 1], { color: SOFT, ...more }); };
  const shellAngle = deg => { const [x, z] = from(deg, 1); return Math.atan2(z, x); };

  room(); zones.forEach(tunnel); mirror(); computer(); shop(); fireplace(); books(); sofa(); lift(); nest(); hoop(); trampoline(); PODIUMS.forEach(podium); lights();
  for (const d of [41, 277, 299.5]) plant(at(d, R - 0.5, 0), 0.75);
  k.pears = TOYS.trays.flatMap(([d, r]) => { const [x, z] = from(d, r); k.disc([x, 0.06, z], 0.34, 0.12, { mat: 'honey' }); k.disc([x, 0.118, z], 0.27, 0.015, { mat: 'sage' }); return [0.4, 2, 3.5, 5].map(a => [x + Math.cos(a) * 0.15, z + Math.sin(a) * 0.15, 0.215]); }); /* two trays of pears to throw */ return k;

  function room() {
    k.disc([0, -0.1, 0], R + 0.5, 0.2, { mat: 'oak' });
    [[2.9, 'oat'], [2.74, 'coral'], [2.2, 'oat'], [2.08, 'sage'], [1.05, 'oat'], [0.93, 'butter']].forEach(([r, mat], i) => k.disc([0, 0.006 + i * 0.006, 0], r, 0.02, { mat, ghost: true })); // the big round rug
    const gaps = [...zones.map(q => [shellAngle(q.turn), HALL * 2, TALL]), [shellAngle(SPOTS.mirror), 1.7, 2.05], [shellAngle(SHOP.deg), SHOP.half * 2, TALL], [shellAngle(LIFT.deg), LIFT.half * 2 + 0.5, LIFT.tall + 0.1]], ring = (r, lo, hi, t, mat) => k.shell([0, 0, 0], [[r, lo], [r, hi]], t, { mat, sides: 42, gaps, ghost: true });
    k.shell([0, 0, 0], [[R + 0.1, -0.2], [R + 0.1, 3.3], [R - 0.5, 4]], 0.14, { mat: 'limewash', sides: 42, gaps }); ring(R + 0.08, 0, 0.86, 0.14, 'honey'); ring(R + 0.04, 0.88, 0.94, 0.14, 'oat'); // pale walls, wooden panels below
    k.shell([0, 0, 0], [[R + 0.2, 3.7], [0.05, 5.5]], 0.1, { mat: 'honey', sides: 28 });
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28319; k.bar([Math.cos(a) * (R - 0.1), 3.6, Math.sin(a) * (R - 0.1)], [Math.cos(a) * 0.3, 5.25, Math.sin(a) * 0.3], 0.1, 0.07, { mat: 'oak', sides: 7 }); }
  }
  /** Plank walls, a runner on the floor and a frame at each end. Light and friendly here, dimmer towards the far end. */
  function tunnel(q) {
    const L = q.end - R, mid = R + L / 2; for (const s of [-1, 1]) face(q.turn, mid, TALL / 2, [0.2, TALL + 0.2, L + 0.3], { side: s * (HALL + 0.1), mat: 'honey' }); face(q.turn, mid - 0.1, -0.1, [HALL * 2 + 0.4, 0.2, L + 0.2], { mat: 'oak' }); face(q.turn, mid, TALL + 0.1, [HALL * 2 + 0.4, 0.2, L + 0.3], { mat: 'honey' }); face(q.turn, mid, 0.01, [1, 0.02, L], { mat: 'coral' });
    for (const [r, mat] of [[R - 0.08, 'oat'], [q.end - 0.1, 'darkwood']]) { for (const s of [-1, 1]) face(q.turn, r, TALL / 2, [0.16, TALL, 0.3], { side: s * (HALL + 0.02), mat }); face(q.turn, r, TALL + 0.02, [HALL * 2 + 0.2, 0.2, 0.34], { mat }); }
    const n = Math.max(1, Math.round(L / 5)); for (let i = 0; i < n; i++) { const p = at(q.turn, R + (L * (i + 0.5)) / n, 1.95, i % 2 ? 0.7 : -0.7); if (i < n - 1 || n === 1) light(p, 2.6 - i * 0.4); else k.lamp(p, 1.5); } // the last one burns orange: a warning
    face(q.turn, R - 0.24, 2.86, [1.9, 0.44, 0.08], { mat: 'honey' }); // name board
  }
  function mirror() {
    const M = SPOTS.mirror; for (const s of [-1, 1]) face(M, R + 1.75, 1.05, [0.16, 2.3, 3.3], { side: s * 1.05, mat: 'limewash' }); face(M, R + 3.4, 1.05, [2.2, 2.3, 0.16], { mat: 'limewash' }); face(M, R + 1.75, 2.15, [2.2, 0.16, 3.3], { mat: 'limewash' }); face(M, R + 1.75, -0.06, [2.2, 0.14, 3.4], { mat: 'oak' });
    for (const s of [-1, 1]) face(M, R - 0.1, 1.05, [0.14, 2.16, 0.2], { side: s * 0.89, mat: 'butter', round: 0.04 }); face(M, R - 0.1, 2.1, [1.92, 0.14, 0.2], { mat: 'butter', round: 0.04 }); light(at(M, R + 1.3, 1.85), 1.6, 0.05, { hidden: true });
  }
  function computer() {
    const C = SPOTS.computer; face(C, R - 0.6, 0.11, [1.5, 0.22, 0.6], { mat: 'honey' }); face(C, R - 0.3, 0.6, [0.5, 0.9, 0.2], { mat: 'oak' }); face(C, R - 0.3, 0.99, [1.24, 0.82, 0.3], { mat: 'cream', round: 0.05 }); face(C, R - 0.3, 1.43, [0.9, 0.06, 0.24], { mat: 'honey' }); face(C, R - 0.66, 0.34, [0.14, 0.26, 0.14], { mat: 'cream', ghost: true }); // nothing solid where your wings need to go
    for (const s of [-1, 1]) { face(C, R - 0.35, 0.3, [0.3, 0.6, 0.3], { side: s * 1.0, mat: 'honey' }); } sprig(at(C, R - 0.35, 0.6, -1), 0.5); k.vase(...[at(C, R - 0.35, 0, 1)].flatMap(p => [p[0], p[2]]), 0.6, 0.26, 'sky');
    k.disc(at(C, R - 1.55, 0.008), 0.75, 0.02, { mat: 'sky', ghost: true }); k.disc(at(C, R - 1.55, 0.014), 0.63, 0.02, { mat: 'oat', ghost: true });
  }
  /** A bright round room of its own: a striped awning over a wide opening, the counter at the far end, and stands to browse. */
  function shop() {
    const S = SHOP.deg, r0 = SHOP.r, q = SHOP.size, c = at(S, r0, 0), open = shellAngle(S + 180), gaps = [[open, SHOP.half * 2, TALL]], B = SHOP.back, near = r0 - q, spot = (phi, r, y) => { const [x, z] = from(S + phi, r); return [c[0] + x, y, c[2] + z]; };
    k.disc([c[0], -0.1, c[2]], q + 0.3, 0.2, { mat: 'oak' }); [[3.3, 'oat'], [3.14, 'sky'], [2.5, 'oat'], [2.38, 'butter'], [1.3, 'oat'], [1.18, 'coral']].forEach(([r, mat], i) => k.disc([c[0], 0.006 + i * 0.006, c[2]], r, 0.02, { mat, ghost: true }));
    k.shell(c, [[q + 0.1, -0.2], [q + 0.1, 3.3], [q - 0.45, 3.85]], 0.14, { mat: 'limewash', sides: 40, gaps }); for (const [r, lo, hi, mat] of [[q + 0.07, 0, 0.7, 'honey'], [q + 0.03, 0.72, 0.78, 'oat'], [q + 0.03, 3.16, 3.25, 'coral']]) k.shell(c, [[r, lo], [r, hi]], 0.14, { mat, sides: 30, gaps, ghost: true });
    k.shell(c, [[q + 0.15, 3.55], [0.05, 4.95]], 0.1, { mat: 'honey', sides: 24 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28319; k.bar([c[0] + Math.cos(a) * (q - 0.1), 3.5, c[2] + Math.sin(a) * (q - 0.1)], [c[0] + Math.cos(a) * 0.2, 4.76, c[2] + Math.sin(a) * 0.2], 0.075, 0.05, { mat: 'oak', sides: 7 }); }
    // the way in
    const L = near + 0.55 - R, mid = R + L / 2 - 0.02; for (const s of [-1, 1]) face(S, mid, TALL / 2, [0.2, TALL + 0.2, L + 0.1], { side: s * (SHOP.half + 0.1), mat: 'honey' }); face(S, mid, -0.1, [SHOP.half * 2 + 0.4, 0.2, L + 0.5], { mat: 'oak' }); face(S, mid, TALL + 0.1, [SHOP.half * 2 + 0.4, 0.2, L + 0.1], { mat: 'honey' }); face(S, mid, 0.01, [1.7, 0.02, L + 0.3], { mat: 'sky', ghost: true });
    for (const s of [-1, 1]) face(S, R - 0.08, TALL / 2, [0.42, TALL + 0.1, 0.34], { side: s * (SHOP.half + 0.17), mat: 'oat', round: 0.03 }); face(S, R - 0.08, TALL + 0.06, [SHOP.half * 2 + 0.76, 0.28, 0.38], { mat: 'oat', round: 0.03 }); face(S, R - 0.24, 2.86, [1.9, 0.44, 0.08], { mat: 'honey' });
    for (let i = 0; i < 9; i++) face(S, R - 0.42, 2.5, [0.345, 0.035, 0.62], { side: (i - 4) * 0.345, mat: i % 2 ? 'oat' : 'coral', pitch: 0.35, round: 0.006, ghost: true }); k.scallops(at(S, R - 0.71, 2.4, -1.55), at(S, R - 0.71, 2.4, 1.55), 0.15, 9, 'coral');
    // the counter wall
    face(S, B - 0.24, 1.2, [3.1, 1.5, 0.1], { mat: 'sage' }); for (const s of [-1, 1]) face(S, B - 0.3, 1.25, [0.12, 2.5, 0.2], { side: s * 1.6, mat: 'honey' }); face(S, B - 0.55, 2.42, [3.6, 0.08, 1], { mat: 'coral', pitch: 0.2 }); k.scallops(at(S, B - 1, 2.29, -1.8), at(S, B - 1, 2.29, 1.8), 0.2, 12, 'coral');
    const [mx, , mz] = at(S, B - 1, 0, -0.95); k.disc([mx, 0.1, mz], 0.42, 0.2, { mat: 'butter' }); k.disc([mx, 0.05, mz], 0.52, 0.1, { mat: 'honey' }); face(S, B - 0.5, 0.2, [1.5, 0.4, 0.4], { side: 0.6, mat: 'honey' });
    // stands for things to try: see Shop in board.js
    for (const { phi, r, kind } of STANDS) {
      const p = spot(phi, r, 0), y = kind === 'body' ? STAND.body : STAND.y, top = kind === 'body' ? 0.34 : y - (kind === 'head' ? 0.3 : 0.1); k.turned(p, [[0.24, 0], [0.25, 0.04], [0.13, 0.09], [0.085, 0.2], [0.085, Math.max(top - 0.1, 0.22)], [0.2, top - 0.03], [0.21, top]], { mat: 'honey' }); k.disc([p[0], 0.008, p[2]], 0.42, 0.02, { mat: kind === 'body' ? 'sage' : 'coral', ghost: true });
      if (kind === 'head' || kind === 'body') k.ball([p[0], y, p[2]], [0.165, 0.185, 0.165], { mat: 'oak' }); if (kind === 'head') k.bar([p[0], top, p[2]], [p[0], y - 0.1, p[2]], 0.045, 0.05, { mat: 'oak' }); if (kind === 'body') { k.ball([p[0], y - 0.34, p[2]], [0.225, 0.235, 0.205], { mat: 'oak' }); k.bar([p[0], y - 0.22, p[2]], [p[0], y - 0.08, p[2]], 0.09, 0.07, { mat: 'oak', ghost: true }); k.bar([p[0], top, p[2]], [p[0], y - 0.5, p[2]], 0.05, 0.05, { mat: 'oak' }); } if (kind === 'hand') k.ball([p[0], top + 0.03, p[2]], [0.17, 0.05, 0.17], { mat: 'carpet' }); if (kind === 'fx') { k.turned([p[0], top, p[2]], [[0.07, 0], [0.16, 0.05], [0.19, 0.12], [0.165, 0.12]], { mat: 'copper' }); k.ball([p[0], top + 0.07, p[2]], [0.15, 0.04, 0.15], { mat: 'bulb', ghost: true }); }
    }
    for (const phi of [33, -33, 160, -160]) plant(spot(phi, q - 0.45, 0), Math.abs(phi) > 100 ? 0.75 : 0.95); { const [bx, , bz] = c; k.disc([bx, 0.24, bz], 0.72, 0.3, { mat: 'sky', round: 0.1 }); k.disc([bx, 0.05, bz], 0.6, 0.12, { mat: 'honey' }); k.turned([bx, 0.38, bz], [[0.2, 0], [0.24, 0.16], [0.2, 0.24]], { mat: 'clay' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, o = 0.16 + (i % 3) * 0.07; k.sweep([[bx, 0.58, bz], [bx + Math.cos(a) * o, 0.95 - (i % 3) * 0.1, bz + Math.sin(a) * o], [bx + Math.cos(a) * o * 2.2, 0.88 - (i % 3) * 0.12, bz + Math.sin(a) * o * 2.2]], [0.012, 0.05, 0.007], { mat: 'leaf', ghost: true, per: 4 }); } } // a round seat in the middle
    for (const s of [-1, 1]) { const m = spot(s * 90, q - 0.1, 2.25), a = rad(S + s * 90); k.box(m, [2.3, 0.5, 0.08], { yaw: a, mat: 'honey', round: 0.02 }); } for (const phi of [60, 85, 110, -60, -85, -110]) { const p = spot(phi, q - 0.06, 1.55); k.box(p, [0.9, 0.06, 0.24], { yaw: rad(S + phi), mat: 'honey' }); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.2, a = rad(S + phi), x = p[0] + Math.cos(a) * u - Math.sin(a) * -0.03, z = p[2] - Math.sin(a) * u - Math.cos(a) * -0.03; if ((i + phi) % 3) k.turned([x, p[1] + 0.03, z], [[0.05, 0], [0.065, 0.06], [0.06, 0.12], [0.03, 0.14]], { mat: ['coral', 'sky', 'butter', 'sage'][(i + Math.abs(phi)) % 4], ghost: true }); } }
    light([c[0], 3.3, c[2]], 8, 1.2); light(at(S, B - 1.5, 2.15), 3.4); for (const phi of [55, 105, -55, -105]) light(spot(phi, 3.5, 2.5), 2.8, 0.8); light(at(S, near + 0.2, 2.1), 2.2); light(at(S, R + 1.6, 2.05), 1.8);
  }
  function fireplace() {
    const F = FIRE; face(F, R - 0.75, 0.05, [2.2, 0.1, 1], { mat: 'hearth', round: 0.03 }); for (const s of [-1, 1]) face(F, R - 0.35, 0.62, [0.45, 1.15, 0.6], { side: s * 0.78, mat: 'hearth' }); face(F, R - 0.12, 0.6, [1.2, 1.1, 0.1], { mat: 'brick' }); face(F, R - 0.35, 1.1, [1.3, 0.32, 0.58], { mat: 'hearth' });
    face(F, R - 0.4, 1.3, [2.25, 0.11, 0.78], { mat: 'honey', round: 0.04 }); face(F, R - 0.3, 2.35, [1.25, 2, 0.5], { mat: 'limewash', round: 0.04 });
    for (const [a, b, h] of [[-0.28, 0.24, 0.16], [0.28, -0.22, 0.16], [-0.26, -0.18, 0.25]]) k.bar(at(F, R - 0.36, h, a), at(F, R - 0.52, h + 0.02, b), 0.055, 0.05, { mat: 'bark', ghost: true }); light(at(F, R - 0.45, 0.66), 3.4, 'fire', { color: [1, 0.62, 0.28] });
    const top = (side, y = 1.355) => { const p = at(F, R - 0.5, y, side); return [p[0], p[2], y]; }; k.vase(...top(-0.85), 0.34, 'sky'); k.vase(...top(0.62), 0.22, 'butter'); sprig(at(F, R - 0.5, 1.66, -0.85), 0.55); for (const s of [0.86, 0.98]) { const [x, z, y] = top(s); k.turned([x, y, z], [[0.03, 0], [0.03, 0.15 - (s - 0.86) * 0.4]], { mat: 'oat', ghost: true, sharp: true }); }
    picture(F, R - 0.53, 1.95, 0.8, 0.6, 'sage'); k.disc(at(F, 5.15, 0.008), 1.05, 0.02, { mat: 'butter', ghost: true }); k.disc(at(F, 5.15, 0.014), 0.92, 0.02, { mat: 'oat', ghost: true });
    for (const s of [-1, 1]) { const [x, , z] = at(F, 5.35, 0, s * 1.2); k.sofa(x, z, rad(F) + s * 0.95, 0.72, s > 0 ? 'sky' : 'coral'); }
  }
  function books() {
    const B = BOOKS, w = 2.3; for (const y of [0.06, 0.5, 0.94, 1.38]) face(B, R - 0.3, y, [w, 0.05, 0.34], { mat: 'honey' }); for (const s of [-1, 1]) face(B, R - 0.3, 0.7, [0.06, 1.42, 0.36], { side: s * w / 2, mat: 'honey' }); face(B, R - 0.3, 0.7, [0.05, 1.36, 0.32], { mat: 'honey' }); face(B, R - 0.15, 0.7, [w, 1.4, 0.04], { mat: 'oat' });
    for (const y of [0.2, 0.64, 1.08]) face(B, R - 0.33, y, [w - 0.1, 0.24, 0.18], { unseen: true }); const colours = ['coral', 'sky', 'butter', 'sage', 'oat', 'clay', 'teal']; for (const y of [0.085, 0.525, 0.965]) for (const [lo, hi] of [[-1.08, -0.06], [0.06, 1.08]]) { let x = lo; const stop = hi - rnd() * 0.3; while (x < stop - 0.07) { const t = 0.035 + rnd() * 0.035, h = 0.22 + rnd() * 0.12; face(B, R - 0.33, y + h / 2, [t, h, 0.2], { side: x + t / 2, mat: colours[Math.floor(rnd() * colours.length)], round: 0.003, ghost: true }); x += t + 0.004; } }
    sprig(at(B, R - 0.32, 1.66, -0.8), 0.6); k.vase(...[at(B, R - 0.32, 0, -0.8)].flatMap(p => [p[0], p[2]]), 1.405, 0.28, 'clay'); k.ball(at(B, R - 0.34, 1.52, 0.2), 0.12, { mat: 'butter' }); face(B, R - 0.07, 2.12, [1.86, 0.98, 0.06], { mat: 'honey', round: 0.02 }); // the quest board hangs here
  }
  function sofa() {
    const S = SOFA, [x, , z] = at(S, R - 0.65, 0); k.sofa(x, z, rad(S) + Math.PI, 2.2, 'sky'); // it faces into the room
    for (const [side, mat, lean] of [[-0.85, 'butter', 0.35], [-0.5, 'coral', 0.2], [0.82, 'oat', -0.3]]) face(S, R - 0.66, 0.64, [0.38, 0.36, 0.13], { side, mat, round: 0.06, pitch: -0.3, roll: lean * 0.4, ghost: true });
    k.disc(at(S, 5.2, 0.008), 1.1, 0.02, { mat: 'coral', ghost: true }); k.disc(at(S, 5.2, 0.014), 0.97, 0.02, { mat: 'oat', ghost: true }); const t = at(S, 5.2, 0); k.disc([t[0], 0.3, t[2]], 0.48, 0.06, { mat: 'honey' }); for (const a of [0.5, 2.6, 4.7]) k.bar([t[0] + Math.cos(a) * 0.3, 0.28, t[2] + Math.sin(a) * 0.3], [t[0] + Math.cos(a) * 0.38, 0.02, t[2] + Math.sin(a) * 0.38], 0.028, 0.02, { mat: 'honey', ghost: true });
    for (const [a, mat] of [[0.4, 'butter'], [3.1, 'coral']]) k.turned([t[0] + Math.cos(a) * 0.25, 0.33, t[2] + Math.sin(a) * 0.25], [[0.035, 0], [0.045, 0.02], [0.045, 0.1]], { mat, sharp: true, ghost: true });
    window_(S, 1.95); for (const s of [-1.55, 1.55]) plant(at(S, R - 0.5, 0, s), 0.95);
  }
  /** The lift, in a wooden surround. */
  function lift() { const [x, z] = from(LIFT.deg, R); cabin(k, x, z, LIFT.deg); for (const s of [-1, 1]) face(LIFT.deg, R - 0.1, 1.3, [0.2, 2.6, 0.24], { side: s * 1.03, mat: 'honey', round: 0.03 }); face(LIFT.deg, R - 0.12, 2.68, [2.5, 0.52, 0.26], { mat: 'honey', round: 0.04 }); k.disc(at(LIFT.deg, R - 0.9, 0.008), 0.7, 0.02, { mat: 'coral', ghost: true }); k.disc(at(LIFT.deg, R - 0.9, 0.014), 0.58, 0.02, { mat: 'oat', ghost: true }); }
  /** Bean bags by the sofa. */
  function nest() { for (const [d, r, mat, q] of [[197, 4.9, 'coral', 0.5], [168, 5.0, 'butter', 0.52]]) pouf(at(d, r, 0), mat, q); plant(at(NEST + 9, R - 0.42, 0), 0.7); }
  function hoop() {
    const { deg, out, y } = TOYS.hoop, c = at(deg, R - out, y), r = 0.2; face(deg, R - 0.13, y + 0.2, [0.95, 0.72, 0.06], { mat: 'oat', round: 0.02 }); face(deg, R - 0.165, y + 0.13, [0.42, 0.03, 0.02], { mat: 'coral', ghost: true }); for (const s of [-1, 1]) face(deg, R - 0.165, y + 0.0 + 0.0, [0.03, 0.26, 0.02], { side: s * 0.2, mat: 'coral', ghost: true });
    k.sweep(Array.from({ length: 13 }, (_, i) => [c[0] + Math.cos(i * 0.5236) * r, y, c[2] + Math.sin(i * 0.5236) * r]), Array(13).fill(0.013), { mat: 'coral', ghost: true, per: 2, sides: 7 }); k.bar(at(deg, R - 0.16, y), at(deg, R - out + r, y), 0.018, 0.018, { mat: 'coral', ghost: true });
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { const a = (i / 10) * 6.28319, b = a + s * 0.63; k.bar([c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r], [c[0] + Math.cos(b) * r * 0.62, y - 0.3, c[2] + Math.sin(b) * r * 0.62], 0.005, 0.005, { mat: 'oat', ghost: true, sides: 4 }); }
  }
  function trampoline() { const { r, h } = TOYS.tramp; k.disc([0, h / 2, 0], r, h, { mat: 'sky' }); k.disc([0, h + 0.004, 0], r - 0.13, 0.02, { mat: 'black', ghost: true }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.28319; k.bar([Math.cos(a) * (r - 0.14), h + 0.014, Math.sin(a) * (r - 0.14)], [Math.cos(a) * (r - 0.05), h + 0.006, Math.sin(a) * (r - 0.05)], 0.007, 0.007, { mat: 'steel', ghost: true, sides: 4 }); } }
  /** A tree stump with roots, a ring of glowing mushrooms, a little lectern for the buttons and a sign behind. */
  function podium({ deg, r, ring }) {
    const c = at(deg, r, 0), t = PODIUM.top; k.turned(c, [[0.5, -0.05], [0.42, 0.05], [0.36, 0.16], [0.345, t - 0.06], [0.36, t - 0.02], [0.35, t]], { mat: 'bark' }); k.disc([c[0], t, c[2]], 0.345, 0.02, { mat: 'oak' }); k.disc([c[0], t + 0.014, c[2]], 0.262, 0.03, { mat: 'copper' }); k.disc([c[0], t + 0.024, c[2]], 0.225, 0.026, { mat: ring });
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + deg, C = Math.cos(a), S = Math.sin(a); k.sweep([[c[0] + C * 0.3, 0.22, c[2] + S * 0.3], [c[0] + C * 0.42, 0.08, c[2] + S * 0.42], [c[0] + C * 0.56, 0.015, c[2] + S * 0.56]], [0.07, 0.055, 0.02], { mat: 'bark', ghost: true, per: 3 }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28319 + 0.3, q = 0.315, x = c[0] + Math.cos(a) * q, z = c[2] + Math.sin(a) * q, h = 0.035 + (i % 3) * 0.012; k.bar([x, t, z], [x, t + h, z], 0.006, 0.005, { mat: 'oat', ghost: true, sides: 5 }); k.ball([x, t + h + 0.004, z], [0.02, 0.013, 0.02], { mat: i % 2 ? 'bulb' : ring, ghost: true }); } // little mushrooms
    face(deg, r - PODIUM.desk, PODIUM.low / 2 - 0.03, [0.13, PODIUM.low - 0.06, 0.1], { mat: 'oak' }); face(deg, r - PODIUM.desk + 0.012, PODIUM.low - 0.02, [0.62, 0.035, 0.39], { mat: 'honey', pitch: 0.72, ghost: true, round: 0.014 });
    for (const s of [-1, 1]) { const p = at(deg, r + 0.34, 0, s * 0.42); k.bar([p[0], 0, p[2]], [p[0], 1.42, p[2]], 0.022, 0.018, { mat: 'oak', sides: 7 }); } face(deg, r + 0.34, 1.3, [1.08, 0.26, 0.05], { mat: 'honey', round: 0.02 });
  }
  /** Soft lamps, and a string of little bulbs all the way round. */
  function lights() {
    light([0, 3.3, 0], 8); for (const [d, r, p] of [[SPOTS.computer + 9, 5.5, 2.6], [SHOP.deg, 5.6, 3], [SPOTS.mirror, 5.6, 2.6], [BOOKS, 5.5, 2.8], [SOFA, 5.4, 2.8], [NEST, 5.4, 2.8], [FIRE, 4.9, 2.4]]) light(at(d, r, 2.6), p);
    const n = 14, r = R - 0.42; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, b = ((i + 1) / n) * 6.28319, p = t => { const q = a + (b - a) * t; return [Math.cos(q) * r, 3.48 - Math.sin(t * Math.PI) * 0.22, Math.sin(q) * r]; }; k.sweep([0, 0.25, 0.5, 0.75, 1].map(p), Array(5).fill(0.007), { mat: 'honey', ghost: true, sides: 4 }); for (let j = 0; j < 6; j++) { const q = p((j + 0.5) / 6); k.ball([q[0], q[1] - 0.045, q[2]], [0.032, 0.042, 0.032], { mat: 'bulb', ghost: true }); } }
  }

  // ---- small things ----
  /** A squashy bean bag. */
  function pouf([x, y, z], mat, r) { k.ball([x, y + r * 0.42, z], [r, r * 0.52, r], { mat, lumps: 0.12, sides: 22 }); k.ball([x, y + r * 0.9, z], [r * 0.1, r * 0.06, r * 0.1], { mat: 'oat', ghost: true }); }
  function sprig([x, y, z], s) { for (let i = 0; i < 7; i++) { const a = i * 2.4, o = i ? 0.2 + (i % 3) * 0.07 : 0.03, h = 0.34 - (i % 3) * 0.06; k.sweep([[x, y - 0.03, z], [x + Math.cos(a) * o * 0.4 * s, y + h * 0.7 * s, z + Math.sin(a) * o * 0.4 * s], [x + Math.cos(a) * o * s, y + h * s, z + Math.sin(a) * o * s], [x + Math.cos(a) * o * 1.5 * s, y + h * 0.86 * s, z + Math.sin(a) * o * 1.5 * s]], [0.01 * s, 0.035 * s, 0.045 * s, 0.006 * s], { mat: 'leaf', ghost: true, per: 3 }); } }
  function plant([x, , z], s) { k.turned([x, 0, z], [[0.15 * s, 0], [0.19 * s, 0.2 * s], [0.22 * s, 0.3 * s], [0.22 * s, 0.34 * s], [0.18 * s, 0.34 * s]], { mat: 'clay' }); for (let i = 0; i < 11; i++) { const a = i * 2.4, o = 0.12 + (i % 4) * 0.075, h = 0.95 - (i % 4) * 0.17; k.sweep([[x, 0.3 * s, z], [x + Math.cos(a) * o * 0.5 * s, (0.3 + h * 0.5) * s, z + Math.sin(a) * o * 0.5 * s], [x + Math.cos(a) * o * s, (0.3 + h * 0.85) * s, z + Math.sin(a) * o * s], [x + Math.cos(a) * o * 1.7 * s, (0.3 + h * 0.84) * s, z + Math.sin(a) * o * 1.7 * s]], [0.012, 0.03 * s, 0.06 * s, 0.008], { mat: 'leaf', ghost: true, per: 4 }); } }
  function picture(deg, r, y, w, h, mat, side = 0) { face(deg, r, y, [w, h, 0.05], { side, mat: 'honey', ghost: true }); face(deg, r - 0.02, y, [w - 0.1, h - 0.1, 0.05], { side, mat: 'oat', ghost: true, round: 0.005 }); const p = at(deg, r - 0.045, y - h * 0.06, side), o = { mat, ghost: true }; k.ball([p[0], p[1], p[2]], h * 0.17, o); k.ball([p[0], p[1] + h * 0.17, p[2]], h * 0.1, o); } // a pear, of course
  /** A window with a golden glow behind it, and curtains. */
  function window_(deg, y) {
    face(deg, R - 0.06, y, [1.3, 1, 0.08], { mat: 'oat', ghost: true }); face(deg, R - 0.09, y, [1.14, 0.84, 0.06], { mat: 'pane', ghost: true, round: 0.005 }); face(deg, R - 0.12, y, [0.05, 0.9, 0.05], { mat: 'oat', ghost: true }); face(deg, R - 0.12, y, [1.2, 0.05, 0.05], { mat: 'oat', ghost: true });
    k.bar(at(deg, R - 0.2, y + 0.6, -1), at(deg, R - 0.2, y + 0.6, 1), 0.02, 0.02, { mat: 'honey', ghost: true }); for (const s of [-1, 1]) { const a = at(deg, R - 0.2, 0, s * 0.94), b = at(deg, R - 0.2, 0, s * 0.56); k.drape(a[0], a[2], b[0], b[2], y - 0.62, y + 0.58, { mat: 'coral', ghost: true, folds: 4, gather: 0.15, deep: 0.03 }); }
  }
}
