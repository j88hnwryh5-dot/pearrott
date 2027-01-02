// Dens: places small enough for a bird and too small for a monster. You are hidden while you are inside one.
// A curtain hangs across the front. It is only cloth: you push straight through, and can peep out between the halves.
import { MapKit } from './mapkit.js';

const W = 0.9, D = 0.88, H = 1.06, rad = d => (d * Math.PI) / 180;
/** [x, floor, z, degrees, style]. Found with a search for spots that back on to something and never block a path. */
export const PLACES = {
  mansion: [[-3.25, 0, -2.25, 180, 'wardrobe'], [-12, 0, 10, 0, 'wardrobe'], [9.5, 3.4, -10, 90, 'wardrobe'], [3, 3.4, -3, 90, 'wardrobe'], [5, 0, 1, 0, 'wardrobe'], [-4.75, 3.4, 2.75, 180, 'wardrobe'], [-2, 0, -38, 270, 'wardrobe'], [9.25, 0, -35, 90, 'wardrobe']],
  pizzeria: [[11.25, 0, 6.25, 90, 'locker'], [-12.5, 0, -12.5, 270, 'crate'], [3, 0, 0, 180, 'locker'], [-4.25, 0, -4.75, 0, 'crate'], [5, 0, -7.5, 270, 'locker'], [-10, 0, 0, 270, 'crate'], [9.5, 0, -36, 270, 'locker'], [-12.75, 0, -27, 270, 'crate']],
  circus: [[-13.5, 0.06, -4.5, 180, 'crate'], [4.75, 0.05, -14.75, 90, 'booth'], [-12, -0.18, 8, 210, 'crate'], [7.75, -0.03, 13.25, 270, 'booth'], [3.25, 0.02, -3.25, 240, 'crate'], [1.5, 0, 5.5, 30, 'booth'], [-0.5, 0.03, -35.25, 180, 'crate'], [17.25, 0.18, -35.5, 90, 'booth']],
  carnival: [[9.75, 0.31, 1.75, 270, 'booth'], [-11.25, -0.05, 13.75, 330, 'crate'], [-6.25, 0.02, -25.75, 0, 'booth'], [7.75, -0.04, 13.75, 120, 'crate'], [-3.25, 0.21, -3.75, 270, 'booth'], [5.75, 0.16, -5.75, 0, 'crate'], [-15.5, -0.02, -33, 240, 'booth'], [17.75, 0.14, -36.5, 60, 'crate']],
  forest: [[-10.75, 0.08, -6.75, 60, 'stump'], [-10.25, 0.03, -26.75, 0, 'stump'], [-0.25, 0.17, 3.25, 30, 'stump'], [-15, 1.15, -14.5, 330, 'stump'], [10.5, 0.04, 5.5, 30, 'stump'], [1.5, -0.09, -17, 90, 'stump'], [12.75, -0.02, -42.25, 30, 'stump'], [-12, 0.44, -31, 240, 'stump']],
  orchard: [[-6.5, -0.14, 0, 240, 'stump'], [-7, -0.11, -18, 330, 'stump'], [5, 0, -1.5, 150, 'stump'], [-5, 0.17, -7, 330, 'stump'], [8.75, -0.05, -13.75, 210, 'stump'], [3.5, 0.12, -8.5, 300, 'stump'], [-5.25, -0.09, -29, 210, 'stump'], [10.75, 0.15, -31.5, 120, 'crate']],
  caves: [[-11.5, 0.03, 5.5, 240, 'rock'], [6.5, 0.03, -24, 90, 'rock'], [-3, -0.1, -27.5, 210, 'rock'], [2.25, -0.02, 2.25, 0, 'rock'], [-7, -0.02, -9, 180, 'rock'], [11.75, 0.01, -7.75, 120, 'rock'], [5.25, -0.03, -39, 60, 'rock'], [-12.5, 0.06, -38.5, 270, 'rock']],
  hospital: [[-11.75, 0, -7.75, 270, 'locker'], [12.25, 0, 10.25, 90, 'wardrobe'], [10, 0, -23.25, 180, 'locker'], [-7.25, 0, 10.75, 0, 'wardrobe'], [5.5, 0, -6.75, 0, 'locker'], [-2.75, 0, 0.5, 90, 'locker'], [3, 0, -30, 180, 'locker'], [-11.75, 0, -35.25, 270, 'wardrobe']],
  harbour: [[-2.75, 0.36, 6.5, 180, 'crate'], [2, 0.21, -26.75, 90, 'rock'], [-11.25, 0.02, -9.25, 210, 'booth'], [-10.25, -0.01, -25.5, 120, 'rock'], [-4, 0.16, -18.5, 90, 'booth'], [-11.25, 0.02, 0, 180, 'crate'], [-2, 0.08, -35.75, 270, 'crate'], [-15.25, 0.22, -32.25, 180, 'rock']],
  museum: [[-15.25, 0, 10.65, 270, 'wardrobe'], [11.5, 0, -33.1, 180, 'locker'], [15.25, 0, 0.65, 90, 'crate'], [-15.25, 0, -19.85, 270, 'wardrobe'], [3.75, 0, -14.85, 0, 'locker'], [-7.75, 0, -3.6, 90, 'crate'], [-5.75, 0, -33.1, 180, 'wardrobe'], [5.25, 0, 11.15, 0, 'locker']],
  peak: [[-16.75, -0.09, -33.75, 240, 'stump'], [13.5, 0.15, 6.5, 330, 'rock'], [17, -0.27, -31.75, 90, 'crate'], [-15.75, 0.2, -2, 60, 'stump'], [6.75, -0.48, -12.25, 210, 'rock'], [0.5, 0.1, -40.5, 0, 'crate'], [-5, 0.63, -21.5, 0, 'stump'], [-1.5, 0, 11.5, 270, 'rock']],
};

/** Which den is this point inside? Returns its number, or -1. Uses the map's own coordinates. */
export function denAt(map, p) {
  const list = map.dens || []; for (let i = 0; i < list.length; i++) { const [x, y, z, yaw] = list[i], dx = p[0] - x, dz = p[2] - z; if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue; const c = Math.cos(yaw), s = Math.sin(yaw), a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) < W / 2 && b > -D / 2 - 0.02 && b < D / 2 + 0.05 && p[1] > y - 0.1 && p[1] < y + H + 0.1) return i; } return -1;
}

const STYLE = { wardrobe: ['darkwood', 'carpet'], locker: ['metal', 'blue'], crate: ['wood', 'canvas'], booth: ['yellow', 'teal'], stump: ['bark', 'moss'], rock: ['rock', 'moss'] };
function den(k, x, y, z, yaw, style) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, h, b) => [x + a * c + b * s, y + h, z - a * s + b * c], [mat, cloth] = STYLE[style], box = (a, h, b, size, o = {}) => k.box(at(a, h, b), size, { yaw, mat, ...o }), flap = (a0, a1) => { const p = at(a0, 0, -D / 2 - 0.02), q = at(a1, 0, -D / 2 - 0.02); k.drape(p[0], p[2], q[0], q[2], y + 0.06, y + H - 0.02, { mat: cloth, ghost: true, folds: 4, gather: 0.12, deep: 0.03 }); };
  const thick = style === 'rock' ? 0.16 : 0.08, tall = H + 0.1; for (const e of [-1, 1]) box(e * (W / 2 + thick / 2), tall / 2 - 0.1, 0, [thick, tall + 0.2, D + thick], { round: 0.02 }); box(0, tall / 2 - 0.1, D / 2 + thick / 2, [W + thick * 2, tall + 0.2, thick], { round: 0.02 }); box(0, H + 0.05, 0, [W + thick * 2, 0.1, D + thick * 1.5], { round: 0.03 }); flap(-W / 2, -0.03); flap(0.03, W / 2);
  if (style === 'wardrobe') { box(0, H + 0.15, -0.02, [W + 0.34, 0.09, D + 0.28], { round: 0.035 }); box(0, H + 0.24, -0.02, [W * 0.6, 0.12, 0.1], { round: 0.05, ghost: true }); for (const e of [-1, 1]) { k.turned(at(e * 0.5, 0, -D / 2 - 0.02), [[0.055, 0], [0.04, 0.08], [0.05, 0.3], [0.035, 0.55], [0.05, 0.85], [0.055, H]], { mat, ghost: true }); } }
  if (style === 'locker') { for (const a of [-0.3, 0, 0.3]) for (const h of [0.85, 0.9, 0.95]) for (const e of [-1, 1]) box(e * (W / 2 + 0.085), h, a, [0.012, 0.012, 0.16], { mat: 'black', ghost: true }); box(0, H + 0.02, -D / 2 - 0.045, [W + 0.16, 0.1, 0.03], { mat: 'rust', ghost: true }); }
  if (style === 'crate') { for (const e of [-1, 1]) { for (const b of [-0.42, 0.42]) box(e * (W / 2 + 0.1), tall / 2, b, [0.05, tall, 0.09], { mat: 'darkwood', ghost: true, round: 0.012 }); box(e * (W / 2 + 0.1), tall * 0.5, 0, [0.045, 0.08, D * 1.1], { mat: 'darkwood', ghost: true, round: 0.012, pitch: 0.78 }); } box(0, H + 0.03, -D / 2 - 0.05, [W + 0.26, 0.13, 0.05], { mat: 'darkwood', ghost: true, round: 0.015 }); }
  if (style === 'booth') { k.scallops(at(-0.56, H + 0.1, -D / 2 - 0.06), at(0.56, H + 0.1, -D / 2 - 0.06), 0.16, 7, 'red'); box(0, H + 0.17, 0, [W + 0.3, 0.08, D + 0.3], { mat: 'red', round: 0.035 }); k.ball(at(0, H + 0.27, 0), 0.08, { mat: 'yellow' }); }
  if (style === 'stump') { for (let i = 0; i < 9; i++) { const t = -0.35 + (i / 8) * 3.84, a = Math.cos(t) * 0.58, b = Math.sin(t) * 0.52; k.bar(at(a * 1.12, -0.15, b * 1.12), at(a * 0.98, H + 0.05 + (i % 3) * 0.12, b * 0.98), 0.17, 0.11, { mat, sides: 9 }); } k.ball(at(0, H + 0.08, 0.05), [0.62, 0.14, 0.58], { mat: 'moss', lumps: 0.3 }); const m = at(0.66, H * 0.0, -0.5); k.mushrooms(m[0], m[2], y, 0.8, 'red'); }
  if (style === 'rock') { for (const [a, h, b, r] of [[-0.68, 0.3, 0.1, 0.42], [0.7, 0.35, 0.15, 0.45], [0, 0.45, 0.72, 0.5], [-0.5, 0.95, 0.4, 0.38], [0.5, 1.0, 0.35, 0.4], [0, H + 0.2, 0.1, 0.5]]) k.ball(at(a, h, b), [r, r * 0.8, r * 0.85].map((v, i) => (h > H && i === 1 ? 0.22 : v)), { mat, lumps: 0.5, ghost: h > H }); }
}
/** Adds a map's dens to it, before anything has been measured. */
export function addDens(m, places = PLACES[m.id] || []) {
  m.dens = places.map(([x, y, z, deg]) => [x, y, z, rad(deg)]); if (!places.length) return m; let k = m.kit || m.parts; if (!k) { k = m.kit = new MapKit(); const far = m.distance, hard = m.solid; m.distance = (x, y, z) => Math.min(far(x, y, z), k.distance(x, y, z)); m.solid = (x, y, z) => Math.min(hard(x, y, z), k.distance(x, y, z)); }
  for (const [x, y, z, deg, style] of places) den(k, x, y, z, rad(deg), style); k.cells.clear(); m.hides = [...m.hides, ...m.dens.map(([x, y, z, a]) => [x - Math.sin(a) * 1.05, y, z - Math.cos(a) * 1.05])]; return m; // monsters check the places in front of them
}
