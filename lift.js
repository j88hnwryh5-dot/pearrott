// The lift in the lobby. It goes to the maps that lie too far out for a tunnel. Every stop has an identical cabin, so the
// move from one to the next cannot be seen: you only feel it. Each player rides by themselves.

/** Where the lobby's cabin is, and the size of every cabin. half = half its width, deep = front to back. */
export const LIFT = { deg: 232, half: 0.85, deep: 1.9, tall: 2.25 };
const rad = d => (d * Math.PI) / 180;
/** Turns cabin measurements into a map's. (x, z) = the middle of the door sill, deg = which way you face going in. a = to your right, b = inwards. */
export const inCabin = (x, z, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return (a, h, b) => [x + a * c - b * s, h, z - a * s - b * c]; };
/** The other way round: [a, h, b] of a point. */
export const cabinSpot = (x, z, deg, p) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), X = p[0] - x, Z = p[2] - z; return [X * c - Z * s, p[1], -X * s - Z * c]; };

/** Builds one cabin into a map: brass and dark wood, a folding seat nobody uses, and a light that buzzes. */
export function cabin(k, x, z, deg) {
  const P = inCabin(x, z, deg), yaw = rad(deg), { half: W, deep: D, tall: T } = LIFT, B = (q, size, mat, o = {}) => k.box(P(...q), size, { yaw, mat, ...o }), see = (q, size, mat, o = {}) => B(q, size, mat, { ghost: true, ...o });
  B([0, -0.094, D / 2 + 0.05], [W * 2 + 0.3, 0.2, D + 0.3], 'floorboards', { round: 0 }); B([0, T + 0.1, D / 2 + 0.05], [W * 2 + 0.3, 0.2, D + 0.3], 'darkwood', { round: 0 }); for (const s of [-1, 1]) B([s * (W + 0.1), T / 2, D / 2 + 0.05], [0.2, T + 0.3, D + 0.3], 'darkwood', { round: 0 }); B([0, T / 2, D + 0.1], [W * 2 + 0.3, T + 0.3, 0.2], 'darkwood', { round: 0 });
  for (const s of [-1, 1]) { for (const b of [0.5, 1.35]) { see([s * (W - 0.012), 1.5, b], [0.03, 1.1, 0.66], 'leather', { round: 0.012 }); see([s * (W - 0.012), 0.45, b], [0.03, 0.66, 0.66], 'darkwood', { round: 0.012 }); } k.bar(P(s * (W - 0.07), 0.92, s > 0 ? 1.0 : 0.25), P(s * (W - 0.07), 0.92, D - 0.1), 0.02, 0.02, { mat: 'gold', ghost: true }); see([s * (W - 0.02), 2.12, D / 2], [0.05, 0.08, D], 'gold', { round: 0.02 }); see([s * (W - 0.02), 0.05, D / 2], [0.04, 0.1, D], 'gold', { round: 0.015 }); }
  see([0, 2.12, D - 0.02], [W * 2, 0.08, 0.05], 'gold', { round: 0.02 }); see([0, 0.05, D - 0.02], [W * 2, 0.1, 0.04], 'gold', { round: 0.015 }); see([0, 1.35, D - 0.012], [1.2, 1.3, 0.03], 'glass', { round: 0.01 }); for (const s of [-1, 1]) { see([s * 0.62, 1.35, D - 0.025], [0.05, 1.4, 0.05], 'gold', { round: 0.015 }); see([0, 1.35 + s * 0.67, D - 0.025], [1.29, 0.05, 0.05], 'gold', { round: 0.015 }); }
  k.disc(P(0, 0.005, D / 2), 0.55, 0.012, { mat: 'carpet', ghost: true }); k.disc(P(0, 0.009, D / 2), 0.46, 0.012, { mat: 'gold', ghost: true }); k.disc(P(0, 0.013, D / 2), 0.43, 0.012, { mat: 'carpet', ghost: true }); k.turned(P(0, T - 0.09, D / 2), [[0.1, 0], [0.24, 0.03], [0.28, 0.09]], { mat: 'tube', ghost: true }); k.lanterns.push({ p: P(0, T - 0.3, D / 2), power: 1.9, color: [1, 0.84, 0.6], hidden: true });
  see([0, T + 0.02, -0.06], [W * 2 + 0.5, 0.2, 0.16], 'gold', { round: 0.03 }); for (const s of [-1, 1]) see([s * (W + 0.1), T / 2, -0.06], [0.16, T + 0.1, 0.16], 'gold', { round: 0.03 }); // the brass surround
}
