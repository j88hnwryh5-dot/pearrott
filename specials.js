// What the monsters with a tool for a hand do with it. Pure logic: hunter.js runs this, hazards.js shows it.
import { clamp } from './math.js';

/** reach = how near you have to be, wind = seconds of warning, lock = when it stops following you with its aim, after = a moment to recover (your chance), rest = until the next one. */
export const SPECIAL = {
  gun: { reach: [2.6, 14], wind: 1.25, lock: 0.38, after: 0.75, rest: 4.5, event: 'shot' },
  flip: { reach: [0, 1.75], wind: 0.34, lock: 0.1, after: 0.7, rest: 7, event: 'flip' },
  plunge: { reach: [2.2, 9], wind: 0.85, lock: 0.25, after: 1.3, rest: 6, event: 'plunge' },
  slam: { reach: [0, 4], wind: 0.95, lock: 0.3, after: 0.85, rest: 5, event: 'slam' },
  needle: { reach: [0, 2.5], wind: 0.8, lock: 0.15, after: 0.8, rest: 9, event: 'jab' },
  hook: { reach: [2, 8], wind: 0.95, lock: 0.3, after: 1.4, rest: 7, event: 'hook' },
  web: { reach: [1.9, 10], wind: 0.82, lock: 0.22, after: 0.6, rest: 7, event: 'web' },
  saw: { first: 1, reach: [0, 3.4], wind: 0.82, lock: 0.12, after: 1.15, rest: 4, event: 'saw' },
  flame: { reach: [0, 6], wind: 0.95, lock: 0.3, after: 1.5, rest: 5.5, event: 'flame' },
  bees: { reach: [1.5, 13], wind: 1.1, lock: 0.1, after: 0.9, rest: 11, event: 'bees' },
  scythe: { reach: [0, 2.9], wind: 0.8, lock: 0.2, after: 0.9, rest: 5, event: 'reap' },
};
/** Everything a tool can do to somebody. These are also the only ones another player's headset may announce. */
export const EFFECTS = ['shot', 'flip', 'plunge', 'slam', 'jab', 'hook', 'reap', 'web', 'saw', 'flame', 'bees'];
export const SHOT = { far: 20, wide: 0.34 }, SLAM = { far: 4.4 }, JAB = { far: 2.9, sleep: 6 }, REAP = { far: 3.1, wide: 0.35 }, WEB = { far: 11, wide: 0.62, time: 4, shakes: 7 }, SAW = { far: 3 }, FLAME = { far: 6.2, wide: 0.7, time: 1.15, burns: 9 }, BEES = { time: 9, speed: 2.9, sting: 0.45 }, PULL = { time: 1.5, speed: 5.2, flaps: 0.42 };

/** Every frame while it is awake. Returns true while it stands still to use its tool. h = the Hunter. */
export function wield(h, dt, player, dist, events) {
  const k = SPECIAL[h.s.special]; if (!k) return false; h.recharge = Math.max((h.recharge ?? k.first ?? 2.5) - dt, 0); const p = player.head;
  if (h.cast < 0) { h.charge = -1; if (h.state !== 'hunt' || !h.sees || player.hidden || h.recharge > 0 || h.attack >= 0 || h.stretch > 0.6 || h.climbing || dist < k.reach[0] || dist > k.reach[1]) return false; h.cast = 0; h.mark = [...p]; events.push({ type: 'wind', kind: h.s.special, at: [...h.head], who: player.id }); }
  const was = h.cast; h.cast += dt; if (h.cast < k.wind - k.lock && h.sees) h.mark = [...p]; h.charge = h.cast < k.wind ? h.cast / k.wind : Math.min(1 + (h.cast - k.wind) / k.after, 2);
  if (was < k.wind && h.cast >= k.wind) events.push({ type: k.event, at: muzzle(h), to: [...h.mark], who: player.id });
  if (h.cast >= k.wind + k.after) { h.cast = h.charge = -1; h.recharge = k.rest * (0.8 + h.rnd() * 0.5); return false; } return true;
}
/** Where the end of its tool is when it is pointed at h.mark. */
export function muzzle(h) { const m = h.mark, e = h.head, side = 0.24, s = Math.sin(h.yaw), c = Math.cos(h.yaw), at = [e[0] + c * side, e[1] - 0.24, e[2] - s * side], d = [m[0] - at[0], m[1] - 0.12 - at[1], m[2] - at[2]], l = Math.hypot(...d) || 1, far = clamp(l - 0.2, 0.2, 1.05); return at.map((v, i) => v + d[i] / l * far); }

/** How near a straight line from a to b passes to point p. */
export function missBy(a, b, p) { const d = b.map((v, i) => v - a[i]), l = d.reduce((t, v) => t + v * v, 0) || 1, t = clamp(d.reduce((q, v, i) => q + v * (p[i] - a[i]), 0) / l, 0, 1); return Math.hypot(...p.map((v, i) => v - a[i] - d[i] * t)); }
/** Two hits and you are caught. They heal with time. */
export class Wounds { constructor() { this.left = 0; } /** Returns true if that was one too many. */ hit() { const second = this.left > 0; this.left = second ? 0 : 22; return second; } update(dt) { this.left = Math.max(this.left - dt, 0); } }
