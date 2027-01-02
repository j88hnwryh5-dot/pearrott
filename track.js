// The roller coaster's track and timetable. Pure numbers: map-more.js builds the rails from it, ride.js runs the train on it.
/** The middle of the track, in the carnival's own coordinates. The first stretch is the station. */
export const WAY = [[-13, 1.0, -17.6], [-13.2, 1.0, -22.6], [-14.6, 1.05, -28], [-15, 2.3, -33.5], [-14.6, 5.6, -39.5], [-12.4, 8.9, -45], [-8, 9.5, -48.6], [-3, 7.6, -49.6], [1.5, 3.0, -48.4], [5.6, 1.5, -45], [9.6, 2.8, -41.6], [13.4, 5.6, -38.6], [14.8, 6.2, -34], [14.6, 3.8, -29], [14.8, 2.4, -24.5], [13.4, 3.4, -20], [10, 4.2, -17.8], [5.8, 3.9, -18.6], [1.5, 3.0, -21], [-3, 2.7, -23.4], [-6.6, 2.4, -21], [-8.4, 1.9, -17.2], [-10.6, 1.3, -14.9]];
export const CARS = 4;
const n = WAY.length, LIFT_END = 6, WAIT = 14, GAP = 1.5, TOP = 9.5;
/** t counts track points. */
export function onTrack(t) { const i = Math.floor(t), u = t - i, g = k => WAY[((k % n) + n) % n], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u)); }
// Distances along the track, and when the train is where
const STEP = 1 / 24, dist = [0], spots = []; for (let i = 0; i <= n / STEP; i++) { const p = onTrack(i * STEP); spots.push(p); if (i) { const q = spots[i - 1]; dist.push(dist[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); } }
export const AROUND = dist[dist.length - 1], START = 5.6; // where the front car waits
function place(s) { s = ((s % AROUND) + AROUND) % AROUND; let lo = 0, hi = dist.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; dist[m] > s ? (hi = m) : (lo = m); } const k = (s - dist[lo]) / (dist[hi] - dist[lo] || 1); return spots[lo].map((v, a) => v + (spots[hi][a] - v) * k); }
/** How fast it goes at a place: pulled slowly up the hill, then it runs by itself and brakes at the end. */
function pace(s) { const from = s - START, left = AROUND + START - s, top = dist[LIFT_END / STEP], h = place(s)[1]; let v = s < top ? 2.9 : Math.min(Math.sqrt(8.4 + 2 * 9.8 * 0.5 * Math.max(TOP - h, 0)), 9); return Math.max(Math.min(v, Math.sqrt(0.16 + 2 * 1.5 * Math.max(from, 0)), Math.sqrt(0.16 + 2 * 2.6 * Math.max(left, 0))), 0.4); }
const BIT = 1 / 30, times = [START]; while (times[times.length - 1] < AROUND + START - 0.02 && times.length < 6000) times.push(times[times.length - 1] + pace(times[times.length - 1]) * BIT);
export const LAP = times.length * BIT, PERIOD = WAIT + LAP;
/** Where the front of the train is at a time, and how fast it goes. */
export function train(clock) { const t = ((clock % PERIOD) + PERIOD) % PERIOD; if (t < WAIT) return { s: START, v: 0, waiting: true, left: WAIT - t }; const k = (t - WAIT) / BIT, i = Math.min(Math.floor(k), times.length - 2); return { s: times[i] + (times[i + 1] - times[i]) * Math.min(k - i, 1), v: (times[i + 1] - times[i]) / BIT, waiting: false, left: PERIOD - t }; }
/** One car: where it is, which way it points, and how steep it is. */
export function car(s, i) { const a = s - i * GAP, p = place(a), f = place(a + 0.45), b = place(a - 0.45), d = [f[0] - b[0], f[1] - b[1], f[2] - b[2]]; return { p, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; }
export const SEAT = { x: 0.22, y: 0.84, z: 0.16 };
