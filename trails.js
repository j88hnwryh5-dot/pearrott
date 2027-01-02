// The effects some birds wear: leaves, bubbles, hearts, embers, gold dust and snow. One small mesh shared by everybody.
import { Swarm } from './gore.js';

const COUNT = 150, rnd = (a, b) => a + Math.random() * (b - a);
/** up = how it drifts, life = seconds, size in metres, rate = per second, glow = brighter than the light around it. */
export const EFFECTS = {
  'fx-leaves': { up: -0.28, life: 2.6, size: 0.022, rate: 5, flat: 0.25, sway: 0.5, colours: [[0.75, 0.3, 0.06], [0.8, 0.5, 0.1], [0.5, 0.16, 0.05]] },
  'fx-bubbles': { up: 0.34, life: 2.2, size: 0.016, rate: 6, flat: 1, sway: 0.25, colours: [[0.45, 0.75, 0.95], [0.7, 0.9, 1]] },
  'fx-hearts': { up: 0.26, life: 1.9, size: 0.021, rate: 4, flat: 0.5, sway: 0.2, heart: true, colours: [[0.95, 0.15, 0.3], [1, 0.4, 0.55]] },
  'fx-embers': { up: 0.55, life: 1.2, size: 0.0085, rate: 14, flat: 1, sway: 0.5, colours: [[1, 0.45, 0.05], [1, 0.2, 0.02], [1, 0.75, 0.2]] },
  'fx-gold': { up: -0.1, life: 1.8, size: 0.0075, rate: 16, flat: 0.5, sway: 0.2, colours: [[1, 0.78, 0.2], [1, 0.92, 0.55]] },
  'fx-stars': { up: -0.75, life: 1.1, size: 0.013, rate: 9, flat: 0.35, sway: 0.08, heart: true, colours: [[1, 1, 0.8], [0.7, 0.85, 1], [1, 0.9, 0.5]] },
  'fx-confetti': { up: -0.5, life: 1.9, size: 0.0125, rate: 15, flat: 0.15, sway: 0.45, colours: [[0.95, 0.2, 0.25], [0.2, 0.6, 0.95], [0.98, 0.8, 0.15], [0.3, 0.8, 0.35], [0.85, 0.4, 0.9]] },
  'fx-smoke': { up: 0.32, life: 1.7, size: 0.034, rate: 9, flat: 1, sway: 0.3, colours: [[0.1, 0.13, 0.13], [0.16, 0.2, 0.19], [0.07, 0.1, 0.09]] },
  'fx-snow': { up: -0.4, life: 1.9, size: 0.0095, rate: 13, flat: 1, sway: 0.3, colours: [[0.95, 0.97, 1]] },
};
export class Trails {
  constructor(scene) {
    const p = [0, 1, 0, 1, 0, 0, 0, 0, 1, -1, 0, 0, 0, 0, -1, 0, -1, 0], i = [0, 2, 1, 0, 1, 4, 0, 4, 3, 0, 3, 2, 5, 1, 2, 5, 4, 1, 5, 3, 4, 5, 2, 3]; this.swarm = new Swarm(scene, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), p, p, i, COUNT); this.list = Array.from({ length: COUNT }, () => ({ t: 0 })); this.next = 0; this.due = new Map();
  }
  /** birds = [{ id, fx, head, velocity }] that can be seen right now. amount = 0 to 1. */
  update(dt, birds, amount = 1) {
    for (const b of birds) { const k = EFFECTS[b.fx]; if (!k || !amount) continue; let due = (this.due.get(b.id) || 0) + dt * k.rate * amount; while (due > 1) { due--; const n = this.next; this.next = (n + 1) % COUNT; const a = rnd(0, 6.283), r = rnd(0.16, 0.34); Object.assign(this.list[n], { t: k.life * rnd(0.7, 1.1), life: k.life, k, at: [b.head[0] + Math.cos(a) * r, b.head[1] + (k.up < 0 ? rnd(0, 0.35) : rnd(-0.5, -0.05)), b.head[2] + Math.sin(a) * r], w: rnd(0, 6), s: k.size * rnd(0.7, 1.3) }); this.swarm.colour(n, k.colours[n % k.colours.length]); this.swarm.mesh.visible = true; } this.due.set(b.id, due); }
    if (!this.swarm.mesh.visible) return; let any = false; this.list.forEach((q, n) => { if (q.t <= 0) return; if ((q.t -= dt) <= 0) return this.swarm.hide(n); any = true; q.w += dt * 2.4; q.at[1] += q.k.up * dt; q.at[0] += Math.sin(q.w) * q.k.sway * dt; q.at[2] += Math.cos(q.w * 0.8) * q.k.sway * dt; const fade = Math.min(q.t / q.life * 3, 1, (q.life * 1.1 - q.t) * 6 + 0.2), s = q.s * fade, c = Math.cos(q.w), v = Math.sin(q.w), f = q.k.flat; this.swarm.set(n, q.at, [c * s, 0, -v * s], [v * s * 0.2, s * (q.k.heart ? 1.1 : 1), 0], [v * s * f, 0, c * s * f]); }); this.swarm.send(); this.swarm.mesh.visible = any;
  }
}

/** Snow falling all around you on the mountain. It stays where it is in the world while you move through it, and never falls through a roof. */
export class Snowfall {
  constructor(scene, count = 240) { const p = [0, 1, 0, 0.87, -0.5, 0, -0.87, -0.5, 0, 0, 0, 0.9], i = [0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3]; this.count = count; this.swarm = new Swarm(scene, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, side: THREE.DoubleSide }), p, p, i, count); this.list = Array.from({ length: count }, () => ({ at: [rnd(-5, 5), rnd(0, 6), rnd(-5, 5)], w: rnd(0, 6), s: rnd(0.006, 0.0135), v: rnd(0.55, 1.1) })); for (let i = 0; i < count; i++) this.swarm.colour(i, [0.8, 0.88, 1]); this.time = 0; }
  /** zone = where you are, or null. amount = 0 turns it off. */
  update(dt, head, zone, world, amount = 1) {
    const roofs = zone && zone.map.snow, on = !!roofs && amount > 0; this.swarm.mesh.visible = on; if (!on) return; this.time += dt; const gust = 0.5 + 0.5 * Math.sin(this.time * 0.23), mid = [head[0], head[1] + 1, head[2]], half = [5, 3.4, 5];
    this.list.forEach((q, n) => { q.w += dt * 1.6; q.at[0] += (0.25 + gust * 0.9 + Math.sin(q.w) * 0.25) * dt; q.at[1] -= q.v * dt; q.at[2] += Math.cos(q.w * 0.7) * 0.25 * dt; for (let a = 0; a < 3; a++) { const d = q.at[a] - mid[a], w = half[a] * 2; if (d > half[a] || d < -half[a]) q.at[a] = mid[a] + ((((d + half[a]) % w) + w) % w) - half[a]; } const l = world.toLocal(zone, q.at); if (roofs.some(([x0, x1, z0, z1, h]) => l[0] > x0 && l[0] < x1 && l[2] > z0 && l[2] < z1 && l[1] < h)) { this.swarm.hide(n); return; } const s = q.s, c = Math.cos(q.w), v = Math.sin(q.w); this.swarm.set(n, q.at, [c * s, 0, -v * s], [0, s, 0], [v * s, 0, c * s]); }); this.swarm.send();
  }
}
