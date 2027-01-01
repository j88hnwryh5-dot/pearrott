// CIRCUS and CARNIVAL: open-air grounds under the moon, ringed by a fence.
import { MapKit, groundPanel, meadow } from './mapkit.js';
import { noise, smoothstep } from './math.js';

function grounds(radius, flat = () => 1) {
  const k = new MapKit(), path = (x, z) => smoothstep(1.3, 2.8, Math.abs(x)) + (1 - smoothstep(1.3, 2.8, Math.abs(x))) * smoothstep(radius - 3, radius - 6, z), ground = (x, z) => path(x, z) * ((noise(x * 0.25 + 3, 0, z * 0.25) - 0.5) * 0.5 + (noise(x * 1.2, 5, z * 1.2) - 0.5) * 0.07) * flat(x, z) - (z > radius - 0.9 && Math.abs(x) < 1.6 ? 0.025 : 0); k.ground = ground; k.base = (x, y, z) => (y - ground(x, z)) * 0.95;
  const n = Math.round(radius * 2.2); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, x = Math.cos(a) * radius, z = Math.sin(a) * radius; if (z > 0 && Math.abs(x) < 2.9) continue; k.box([x, ground(x, z) + 1.2, z], [(radius * 6.28319) / n * 0.96, 2.8 + (i % 3) * 0.12, 0.12], { yaw: -a + Math.PI / 2, mat: i % 7 === 3 ? 'rust' : 'wood' }); }
  for (const s of [-1, 1]) k.wall(s * 1.1, radius, s * 4.2, radius - 0.35, { y: -0.2, h: 2.8, t: 0.14, mat: 'wood' }); // either side of the way out
  return k;
}
const FULL = Math.PI * 2;

/** Big top with a ring, crawl space under the seats, a backstage maze of canvas, rides and caravans. */
export function circus() {
  const R = 18.5, k = grounds(R, (x, z) => 1 - 0.97 * smoothstep(12, 9.5, Math.hypot(x, z + 3)) * 1), S = Math.PI / 2, tx = 0, tz = -3;
  k.shell([tx, 0, tz], [[9.5, -0.3], [9.5, 3.12]], 0.06, { mat: 'red', stripe: true, sides: 30, gaps: [[S, 2.6, 2.7], [Math.PI, 2, 2.4], [0, 2, 2.4]] }); k.shell([tx, 0, tz], [[9.9, 2.85], [5, 5.6], [0.05, 9.2]], 0.06, { mat: 'red', stripe: true, sides: 30 });
  for (const [x, z] of [[-4.6, -3], [4.6, -3], [0, -7.6]]) k.bar([x, 0, z], [x, 6, z], 0.13, 0.1, { mat: 'cream' });
  k.shell([tx, 0, tz], [[4, 0], [4, 0.34]], 0.14, { mat: 'red', stripe: true, sides: 20, gaps: [[S, 1.8, 2], [-S, 1.8, 2], [0, 1.8, 2], [Math.PI, 1.8, 2]] }); k.disc([tx, 0.01, tz], 3.9, 0.04, { mat: 'yellow' });
  // Seats: three tiers each side, hollow underneath
  for (const c of [-2.35, -0.79]) for (let i = -3; i <= 3; i++) { const a = c + i * 0.155; for (let t = 0; t < 3; t++) { const r = 6.5 + t * 0.95, x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r; k.box([x, 0.52 + t * 0.52, z], [r * 0.157, 0.09, 0.85], { yaw: -a + S, mat: 'wood' }); if (i % 3 === 0) k.bar([x, 0, z], [x, 0.5 + t * 0.52, z], 0.05, 0.05, { mat: 'metal', sides: 6 }); } }
  // Ring props: cannon, podiums, cage, trapeze
  k.bar([1.6, 0.9, -3.6], [2.9, 1.7, -4.2], 0.36, 0.3, { mat: 'blue', sides: 14 }); k.box([2.15, 0.55, -3.87], [1.2, 0.5, 0.42], { mat: 'wood', yaw: 0.43 }); for (const s of [-1, 1]) k.bar([2.15 + s * 0.11, 0.42, -3.87 + s * 0.28], [2.15 + s * 0.16, 0.42, -3.87 + s * 0.4], 0.42, 0.42, { mat: 'wood', sides: 14 }); k.disc([-1.8, 0.25, -4.4], 0.7, 0.5, { mat: 'blue', stripe: true }); k.disc([-1.8, 0.62, -4.4], 0.45, 0.28, { mat: 'red', stripe: true }); k.ball([-0.4, 0.45, -5.2], 0.45, { mat: 'red', stripe: true });
  for (let i = 0; i < 11; i++) if (i !== 2) { const a = (i / 11) * FULL; k.bar([-7 + Math.cos(a) * 1.05, 0, -0.4 + Math.sin(a) * 1.05], [-7 + Math.cos(a) * 1.05, 2.5, -0.4 + Math.sin(a) * 1.05], 0.035, 0.035, { mat: 'rust', sides: 5 }); } k.disc([-7, 2.5, -0.4], 1.15, 0.1, { mat: 'rust' });
  k.box([-4.6, 4.3, -3], [1.3, 0.1, 1.3], { mat: 'wood' }); k.box([4.6, 4.3, -3], [1.3, 0.1, 1.3], { mat: 'wood' }); for (const s of [-0.5, 0.5]) k.bar([0.6, 6.9, -3 + s], [0.6, 4.3, -3 + s], 0.02, 0.02, { mat: 'cream', sides: 4 }); k.bar([0.6, 4.3, -3.5], [0.6, 4.3, -2.5], 0.035, 0.035, { mat: 'yellow' });
  k.clown([0, 4.5, 7], 1.5, 0); k.clown([12.3, 0.75, 1.2], 0.8, -0.9);
  // Backstage: dark canvas corridors with a low roof
  const C = (a, b, c, d, doors = []) => k.wall(a, b, c, d, { h: 2.6, t: 0.14, mat: 'canvas', doors }); C(-13, 7, -4, 7, [[1.5, 1.4, 2.2]]); C(-4, 7, -4, 14, [[1.5, 1.4, 2.2]]); C(-13, 14, -4, 14); C(-13, 7, -13, 14); C(-10, 7, -10, 11.5); C(-7, 9.5, -7, 14); k.slab(-13.1, 6.9, -3.9, 14.1, 2.7, { t: 0.1, mat: 'canvas' }); k.lamp([-8.5, 1.9, 12.8], 1.5, 0.6); k.lamp([-5.4, 1.9, 12.2], 1.3, 0.6); k.crate(-11.9, 13.2, 0, 0.8, 0.3); k.crate(-5.2, 13.3, 0, 0.7, 0.7); k.box([-12.5, 1, 10], [0.6, 2, 1.4], { mat: 'darkwood' });
  // Rides, stalls, caravans
  k.carousel(10.5, 9.5, 3.1); k.stall(5.4, 14, Math.PI, 'yellow'); k.bar([14, 0, -6], [14, 6.2, -6], 1.15, 0.75, { mat: 'cream', sides: 16 }); k.shell([14, 0, -6], [[1.3, 6], [0.02, 7.6]], 0.06, { mat: 'red', stripe: true, sides: 12 });
  for (let i = 0; i < 26; i++) { const a = i * 0.48, y = 5.4 - i * 0.2, r = 1.75 - y * 0.06; k.box([14 + Math.cos(a) * r, y, -6 + Math.sin(a) * r], [0.95, 0.1, 1], { yaw: -a, mat: 'yellow' }); }
  const van = (x, z, yaw, mat) => { const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b) => [x + a * c + b * s, z - a * s + b * c], W = (a, b, d, e, doors) => k.wall(...P(a, b), ...P(d, e), { y: 0.02, h: 2.4, t: 0.12, mat, doors }); W(-2.6, -1.4, 2.6, -1.4); W(-2.6, 1.4, 2.6, 1.4, [[2, 1.4, 2.1]]); W(-2.6, -1.4, -2.6, 1.4); W(2.6, -1.4, 2.6, 1.4); k.box([x, 2.48, z], [5.5, 0.14, 3.1], { yaw, mat: 'cream' }); k.box([x, 0.02, z], [5.2, 0.06, 2.8], { yaw, mat: 'floorboards' }); k.box([P(1.8, -0.7)[0], 0.35, P(1.8, -0.7)[1]], [1.3, 0.5, 1.1], { yaw, mat: 'cloth' }); }; van(-14.2, -3, 1.45, 'teal'); van(3, -15.2, 0.1, 'blue');
  k.post(3.2, 9.3); k.post(-2.6, 10.2); k.post(12.6, 5, 0, 2.6); k.post(-13, 2.8, 0, 2.6); k.post(7, -13.6, 0, 2.4); k.post(-7.6, -14.4, 0, 2.2); k.lamp([-2.7, 3.2, -1.4], 4, 2.6); k.lamp([2.7, 3.2, -5], 4, 2.4);
  k.pears = [[1, 11, 0.5], [-1, 12, 0.5], [2, 7.6, 0.5], [0, -1.6, 0.4], [-3, -3, 0.4], [6.3, -3, 0.4], [10.5, 5.5, 0.5], [-8.5, 9, 0.3], [-14, 1.5, 0.5]]; k.hides = [[-5, 0, -10], [5, 0, -10], [-11.5, 0, 12], [-5.5, 0, 11.5], [-14, 0, -3], [3, 0, -15], [13, 0, -9], [11, 0, 14]];
  return { id: 'circus', name: 'Circus', kit: k, spawn: { x: 0.8, z: 12.4, yaw: 0 }, gate: [0, 18.5], radius: R - 0.2, extras: [groundPanel(k.ground, 20, 0.5, meadow, 19.2)], grass: { count: 500, radius: 17.5 }, nav: { min: [-19, -1, -19], max: [19, 2.4, 19] }, ceiling: 9.5, ambient: 1, fog: 0.04 };
}

/** Carnival at the end of the line: a Ferris wheel you can climb, rides, stalls, tents and a fun house. */
export function carnival() {
  const R = 19, k = grounds(R), hub = [0, 6.5, -12], W = 5.3, N = 12, at = (i, r, z) => [hub[0] + Math.cos((i / N) * FULL) * r, hub[1] + Math.sin((i / N) * FULL) * r, hub[2] + z];
  for (const z of [-0.75, 0.75]) { for (let i = 0; i < N; i++) { k.bar(at(i, W, z), at(i + 1, W, z), 0.085, 0.085, { mat: 'rust' }); k.bar(at(i, 0.3, z), at(i, W, z), 0.045, 0.045, { mat: 'steel', sides: 6 }); k.bar(at(i, W * 0.55, z), at(i + 1, W * 0.55, z), 0.04, 0.04, { mat: 'steel', sides: 5 }); } for (const s of [-1, 1]) k.bar([s * 3.1, -0.3, hub[2] + z * 1.9], [0, hub[1], hub[2] + z * 1.5], 0.17, 0.12, { mat: 'metal' }); } k.bar([0, hub[1], hub[2] - 1.5], [0, hub[1], hub[2] + 1.5], 0.32, 0.32, { mat: 'red', sides: 14 });
  for (let i = 0; i < N; i++) { const p = at(i, W, 0); k.bar(at(i, W, -0.75), at(i, W, 0.75), 0.05, 0.05, { mat: 'steel' }); if (i % 2) continue; const m = ['red', 'yellow', 'teal'][(i / 2) % 3]; if (p[1] < 1.6) continue; k.box([p[0], p[1] - 0.95, p[2]], [1.05, 0.08, 1.05], { mat: m }); for (const [a, b, w, d] of [[0, -0.5, 1.05, 0.06], [0, 0.5, 1.05, 0.06], [-0.5, 0, 0.06, 1.05]]) k.box([p[0] + a, p[1] - 0.72, p[2] + b], [w, 0.42, d], { mat: m }); k.bar(p, [p[0], p[1] - 0.95, p[2] - 0.5], 0.025, 0.025, { mat: 'steel', sides: 4 }); k.bar(p, [p[0], p[1] - 0.95, p[2] + 0.5], 0.025, 0.025, { mat: 'steel', sides: 4 }); }
  k.box([0, 0.3, -12], [3.4, 0.6, 3], { mat: 'wood' }); k.box([0, 0.15, -9.9], [3.4, 0.3, 1.2], { mat: 'wood' });
  // The midway: stalls facing each other
  const colours = ['teal', 'red', 'blue', 'yellow']; [-3.5, 0.5, 4.5, 8.5].forEach((z, i) => { k.stall(-5.4, z, Math.PI / 2, colours[i]); if (i !== 2) k.stall(5.4, z, -Math.PI / 2, colours[(i + 2) % 4]); }); k.box([5.2, 0.4, 4.6], [2.4, 0.12, 2], { mat: 'wood', pitch: 0.24, roll: 0.3 }); k.ball([5.8, 0.25, 6.3], 0.25, { mat: 'yellow' });
  // Rides
  k.carousel(-11.5, -7.5, 3.2); k.bar([11.5, 0, -8], [11.5, 6.4, -8], 0.42, 0.3, { mat: 'cream', sides: 14 }); k.disc([11.5, 6.1, -8], 2.7, 0.22, { mat: 'red', stripe: true }); k.shell([11.5, 0, -8], [[2.8, 6.2], [0.02, 7.5]], 0.06, { mat: 'red', stripe: true, sides: 14 }); k.disc([11.5, 0.15, -8], 3.6, 0.3, { mat: 'wood' });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * FULL, x = 11.5 + Math.cos(a) * 2.45, z = -8 + Math.sin(a) * 2.45, drop = i === 4 ? 0.35 : 1.15; for (const s of [-0.18, 0.18]) k.bar([x - Math.sin(a) * s, 6, z + Math.cos(a) * s], [x - Math.sin(a) * s, drop, z + Math.cos(a) * s], 0.016, 0.016, { mat: 'steel', sides: 4 }); k.box([x, drop, z], [0.42, 0.06, 0.42], { yaw: -a, mat: 'yellow' }); k.box([x + Math.cos(a) * 0.18, drop + 0.25, z + Math.sin(a) * 0.18], [0.06, 0.45, 0.42], { yaw: -a, mat: 'yellow' }); }
  // Fun house: clown mouth door, two rooms and a crawl hole
  const H = (a, b, c, d, doors = [], mat = 'blue') => k.wall(a, b, c, d, { h: 3, t: 0.2, doors, mat }); H(9, 1, 9, 9, [[4, 1.6, 2.1]], 'yellow'); H(16.4, 1, 16.4, 9); H(9, 1, 16.4, 1); H(9, 9, 16.4, 9, [[6, 0.95, 0.95]]); H(12.4, 1, 12.4, 9, [[1.5, 1.4, 2.2], [6.5, 1.4, 2.2]], 'canvas'); k.slab(8.9, 0.9, 16.5, 9.1, 3.2, { t: 0.2, mat: 'darkwood' }); k.slab(9, 1, 16.4, 9, 0.3, { t: 0.7, mat: 'tiles' }); k.box([8.4, 0.06, 5], [1.3, 0.3, 1.8], { mat: 'wood', roll: 0.25 }); k.clown([8.9, 3.6, 5], 1.15, -Math.PI / 2); k.lamp([10.7, 2.3, 5], 2.2, 0.6); k.lamp([14.4, 2.3, 4], 1.8, 0.6); for (const z of [2.4, 7.4]) k.clown([15.6, 0.95, z], 0.55, -1.4); k.disc([14.4, 0.42, 5.4], 1, 0.2, { mat: 'red', stripe: true });
  // Tents and oddments
  k.tent(-12.6, 2.6, 3, 2.3, 4.6, [[0, 1.6, 2], [S2(1), 1.3, 2]]); k.tent(-11, 12, 2.7, 2.2, 4.2, [[-0.6, 1.6, 2]]); k.lamp([-12.2, 1.9, 3.6], 1.6, 0.5); k.lamp([-10.4, 1.8, 12.6], 1.3, 0.5); k.crate(-13.9, 1.4, 0, 0.7, 0.4); k.crate(-12.2, 12.9, 0, 0.7, 0.2); k.table(-11.9, 1.4); k.ball([-11.9, 0.9, 1.4], 0.17, { mat: 'teal' });
  k.bar([3.6, -0.2, 13.6], [3.6, 4, 13.6], 0.11, 0.09, { mat: 'red' }); k.disc([3.6, 0.15, 13.6], 0.55, 0.3, { mat: 'yellow' }); k.ball([3.6, 4.2, 13.6], 0.28, { mat: 'yellow' }); for (const [x, z, s] of [[7.9, 12.4, 0.9], [8.7, 13.1, 0.8], [-4.3, -8.6, 0.9], [-7.5, 14.6, 0.8]]) k.crate(x, z, 0, s, x); k.box([7.8, 0.45, 15], [2.2, 0.1, 0.5], { mat: 'wood', yaw: 0.3 });
  for (const [x, z, p] of [[2.4, 11, 3], [-3, 6.6, 3], [2.6, 2.5, 3], [-2.8, -2.2, 3], [3.6, -7, 3], [-7, -11.5, 2.6], [8, -12.6, 2.4], [-9, 7.6, 2.4], [8.1, 11, 2.2]]) k.post(x, z, 0, p);
  k.pears = [[0.8, 12, 0.5], [-0.8, 13, 0.5], [0, 7, 0.5], [0, 2, 0.5], [0, -4, 0.5], [0, -11.4, 1], [-11, -3.6, 0.5], [10.7, 7.5, 0.6], [-12.6, 4.6, 0.4], [14, 12, 0.5]]; k.hides = [[-7.6, 0, 2.6], [-7.6, 0, 6.6], [7.6, 0, 0.5], [14.4, 0.3, 7.6], [-13, 0, 2], [-11, 0, 11], [-3, 0, -14.5], [11.5, 0, -12.4]];
  return { id: 'carnival', name: 'Carnival', kit: k, spawn: { x: 0, z: 14.5, yaw: 0 }, gate: [0, 19], radius: R - 0.2, extras: [groundPanel(k.ground, 20.5, 0.5, meadow, 19.7)], grass: { count: 600, radius: 18 }, nav: { min: [-20, -1, -20], max: [20, 2.4, 20] }, ceiling: 13, ambient: 1, fog: 0.036 };
}
function S2(i) { return Math.PI * i * 0.5; }
