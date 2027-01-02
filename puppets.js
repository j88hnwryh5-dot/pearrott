// Online, one player's headset runs the monsters in each area. These copies let everybody else see,
// hear and be caught by the very same ones.
import { Hunter } from './hunter.js';
import { Mimic, STATES as MIMIC } from './mimic.js';
import { KINDS, KIND } from './kinds.js';
const HUNTER = ['buried', 'rising', 'stalk', 'search', 'hunt', 'sinking'], IDLE = ['listen', 'twitch', 'sniff', 'crack', 'peer'], r3 = a => a.map(v => Math.round(v * 1000) / 1000);

export const packHunter = h => r3([HUNTER.indexOf(h.state), ...h.pos, h.yaw, ...h.head, h.lean, h.stretch, h.roll, h.attack, Math.max(h.stun, 0), ...h.vel, ...h.feet[0].pos, ...h.feet[1].pos, h.feet[0].t, h.feet[1].t, h.grab, ...h.claw, (h.frozen ? 1 : 0) + (h.sees ? 2 : 0) + (h.gone ? 4 : 0) + (h.knows ? 8 : 0), h.idle ? IDLE.indexOf(h.idle.kind) : -1, h.idle ? h.idle.t : 0, KINDS.indexOf(h.kind), h.charge ?? -1]);
export const packMimic = m => r3([MIMIC.indexOf(m.state), m.reveal, ...m.pos, ...m.head, m.yaw || 0, m.face || 0, m.pitch || 0, m.tilt || 0, ...m.hands[0].pos, ...m.hands[1].pos, (m.hands[0].touching ? 1 : 0) + (m.hands[1].touching ? 2 : 0), m.outfit % 1000, ...m.vel, Math.max(m.stun, 0), 0]);

const spin = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** Moves every number of `now` towards `next`; indexes in `snap` change at once, `turns` go the short way round. */
function ease(now, next, k, snap, turns) { for (let i = 0; i < next.length; i++) now[i] = snap.includes(i) ? next[i] : turns.includes(i) ? spin(now[i], next[i], k) : now[i] + (next[i] - now[i]) * k; }

export class PuppetHunter {
  constructor(solid) { const h = (this.body = Object.create(Hunter.prototype)); h.solid = solid; h.state = 'buried'; h.feet = [0, 1].map(() => ({ pos: [0, -4, 0], t: 1 })); h.pos = [0, -4, 0]; h.head = [0, -4, 0]; h.claw = [0, -4, 0]; h.vel = [0, 0]; h.yaw = h.lean = h.stretch = h.roll = h.stun = h.grab = 0; h.attack = -1; h.idle = null; this.age = 9; }
  take(v) { this.next = v; this.age = 0; }
  update(dt) { const h = this.body, v = this.next; if (!v || (this.age += dt) > 3) { h.state = 'buried'; return h; } const far = !this.now || Math.hypot(v[1] - this.now[1], v[2] - this.now[2], v[3] - this.now[3]) > 3; if (far) this.now = [...v]; const n = this.now; ease(n, v, 1 - Math.exp(-14 * dt), [0, 27, 28, 21, 22, 30, 31], [4]);
    h.state = HUNTER[n[0]] || 'buried'; h.pos = n.slice(1, 4); h.yaw = n[4]; h.head = n.slice(5, 8); [h.lean, h.stretch, h.roll] = n.slice(8, 11); h.attack = v[11] < 0 ? -1 : n[11]; h.stun = n[12]; h.vel = n.slice(13, 15); h.feet[0].pos = n.slice(15, 18); h.feet[1].pos = n.slice(18, 21); h.feet[0].t = v[21]; h.feet[1].t = v[22]; h.grab = n[23]; h.claw = n.slice(24, 27); h.frozen = !!(v[27] & 1); h.sees = !!(v[27] & 2); h.gone = !!(v[27] & 4); h.knows = !!(v[27] & 8); const kind = KINDS[v[30]] || 'hunter'; if (!h.s || h.s.kind !== kind) h.s = { kind, body: KIND[kind].set.body, special: KIND[kind].set.special }; h.charge = v[31]; h.idle = v[28] >= 0 ? { kind: IDLE[v[28]], t: v[29] } : null; return h; }
}
export class PuppetMimic {
  constructor(solid) { const m = (this.body = Object.create(Mimic.prototype)); m.solid = solid; m.state = 'away'; m.hands = [0, 1].map(() => ({ pos: [0, -6, 0], touching: false, grip: 0.1 })); m.pos = [0, -6, 0]; m.head = [0, -6, 0]; m.vel = [0, 0]; m.reveal = m.yaw = m.face = m.pitch = m.tilt = m.stun = 0; m.outfit = 1; this.age = 9; }
  take(v, look) { this.next = v; this.age = 0; if (look) this.body.guise = look; }
  update(dt) { const m = this.body, v = this.next; if (!v || (this.age += dt) > 3) { m.state = 'away'; return m; } const far = !this.now || Math.hypot(v[5] - this.now[5], v[6] - this.now[6], v[7] - this.now[7]) > 3; if (far) this.now = [...v]; const n = this.now; ease(n, v, 1 - Math.exp(-14 * dt), [0, 18, 19], [8, 9]);
    m.state = MIMIC[n[0]] || 'away'; m.reveal = n[1]; m.pos = n.slice(2, 5); m.head = n.slice(5, 8); [m.yaw, m.face, m.pitch, m.tilt] = n.slice(8, 12); m.hands[0].pos = n.slice(12, 15); m.hands[1].pos = n.slice(15, 18); m.hands[0].touching = !!(v[18] & 1); m.hands[1].touching = !!(v[18] & 2); m.outfit = v[19]; m.vel = n.slice(20, 22); m.velocity = [m.vel[0], 0, m.vel[1]]; m.stun = n[22]; return m; }
}
