// The roller coaster in the carnival: the train, and riding it. The track itself is in track.js.
import { MapKit } from './mapkit.js';
import { toGeometry, actorMaterial } from './materials.js';

import { CARS, SEAT, train, car } from './track.js';

function model(front, paint) { // origin on the track, facing -Z
  const k = new MapKit(); k.box([0, 0.2, 0], [0.96, 0.16, 1.24], { mat: 'metal', round: 0.05 }); k.box([0, 0.3, 0.02], [0.9, 0.1, 1.16], { mat: paint, round: 0.04 }); for (const e of [-1, 1]) { k.box([e * 0.46, 0.48, 0.06], [0.07, 0.36, 1.1], { mat: paint, round: 0.032 }); k.sweep([[e * 0.46, 0.46, -0.52], [e * 0.465, 0.62, -0.36], [e * 0.465, 0.68, 0.1], [e * 0.46, 0.86, 0.5], [e * 0.44, 0.98, 0.58]], [0.03, 0.034, 0.034, 0.034, 0.03], { mat: 'gold' }); k.ball([e * 0.5, 0.44, 0.05], [0.02, 0.1, 0.34], { mat: 'cream' }); for (const z of [-0.42, 0.42]) { k.turned([e * 0.42, 0.06, z], [[0.02, -0.03], [0.1, -0.03], [0.11, 0], [0.1, 0.03], [0.02, 0.03]], { mat: 'black' }); } k.ball([e * 0.22, 0.44, 0.2], [0.2, 0.07, 0.24], { mat: 'leather' }); k.ball([e * 0.22, 0.72, 0.5], [0.2, 0.3, 0.085], { mat: 'leather' }); }
  k.box([0, 0.66, 0.58], [0.9, 0.62, 0.06], { mat: paint, round: 0.03 }); k.sweep([[-0.43, 0.5, -0.34], [-0.38, 0.74, -0.26], [0, 0.77, -0.24], [0.38, 0.74, -0.26], [0.43, 0.5, -0.34]], [0.022, 0.024, 0.026, 0.024, 0.022], { mat: 'steel' }); k.box([0, 0.5, -0.56], [0.9, 0.36, 0.06], { mat: paint, round: 0.03 });
  if (front) { k.ball([0, 0.42, -0.72], [0.46, 0.27, 0.34], { mat: paint }); k.ball([0, 0.4, -1.03], [0.12, 0.09, 0.08], { mat: 'gold' }); for (const e of [-1, 1]) { k.ball([e * 0.19, 0.56, -0.94], 0.075, { mat: 'white' }); k.ball([e * 0.19, 0.565, -1.0], 0.035, { mat: 'black' }); } for (let i = 0; i < 7; i++) k.bar([-0.24 + i * 0.08, 0.3, -1.0 + Math.abs(i - 3) * 0.03], [-0.24 + i * 0.08, 0.22, -1.01 + Math.abs(i - 3) * 0.03], 0.02, 0.004, { mat: 'cream' }); }
  else k.bar([0, 0.2, -0.6], [0, 0.2, -0.9], 0.03, 0.03, { mat: 'steel' }); const m = k.mesh(); delete m.kind; delete m.skin; return toGeometry(m);
}

export class Ride {
  /** g = the game component in main.js. */
  constructor(g) {
    this.g = g; this.zone = g.world.zones.find(z => z.id === 'carnival'); this.clock = 0; this.on = null; this.shut = [false, false]; this.sendIn = 0; this.click = 0; this.e = new THREE.Euler(0, 0, 0, 'YXZ'); const skin = actorMaterial(g.lamp, { roughness: 0.4, side: THREE.DoubleSide });
    this.cars = Array.from({ length: CARS }, (_, i) => { const m = new THREE.Mesh(model(!i, ['red', 'yellow', 'teal', 'blue'][i]), skin); m.castShadow = m.receiveShadow = true; m.visible = false; g.scene.add(m); return m; });
  }
  get riding() { return !!this.on; }
  seat(s, i, side) { const c = car(s, i), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), x = side * SEAT.x, z = SEAT.z - Math.sin(c.pitch) * -0.3; return { at: this.g.world.toWorld(this.zone, [c.p[0] + x * cy + z * sy, c.p[1] + SEAT.y, c.p[2] - x * sy + z * cy]), yaw: c.yaw + this.zone.yaw }; }
  /** Everybody in a room sees the same train: the host's clock counts. */
  hear(v) { if (Number.isFinite(v)) { const d = v - this.clock; this.clock += Math.abs(d) > 0.3 ? d : d * 0.3; } }

  /** Runs before you move. Returns true if the train is carrying you. */
  carry(dt, tracked) {
    const g = this.g, b = g.body, net = g.net; this.clock += dt; if (net.online && net.host && (this.sendIn -= dt) <= 0) { this.sendIn = 4; net.send({ t: 'clock', v: Math.round(this.clock * 1000) / 1000 }); } const grip = g.xr.hands.map(h => h.grip > 0.6), fresh = grip.map((v, i) => v && !this.shut[i]); this.shut = grip; this.now = train(this.clock); if (!this.zone.open) return false; const T = this.now;
    if (!this.on) { this.near = null; const at = b.head, home = g.world.toWorld(this.zone, [-12.6, 1.5, -20]); if (!T.waiting || T.left < 0.6 || Math.hypot(at[0] - home[0], at[2] - home[2]) > 7 || g.modes.held || g.modes.spirit || g.scare >= 0) return false; let best = 2; for (let i = 0; i < CARS; i++) for (const side of [-1, 1]) { const q = this.seat(T.s, i, side), d = Math.hypot(...q.at.map((v, a) => v - at[a])); if (d < best && ![...g.others.values()].some(o => o.seen && Math.hypot(...q.at.map((v, a) => v - o.pose.head[a])) < 0.33)) { best = d; this.near = { i, side, q }; } } if (!this.near || !(fresh[0] || fresh[1])) return false;
      this.on = { ...this.near, from: [...g.xr.head], yaw: this.near.q.yaw, slide: [...at], k: 0 }; b.turn(this.on.yaw - b.yaw, g.xr.head); g.modes.hud.say('HOLD TIGHT!\nPRESS A TO JUMP OFF', 3, '#ffd070'); if (g.sound) g.sound.play('clang', { level: 0.9, rate: 0.8 }); g.xr.pulse(0, 0.7, 120); g.xr.pulse(1, 0.7, 120); }
    if (g.scare >= 0 || g.modes.held) { this.on = null; return false; } const o = this.on, q = this.seat(T.s, o.i, o.side), h = g.xr.head, turn = Math.atan2(Math.sin(q.yaw - o.yaw), Math.cos(q.yaw - o.yaw)); o.yaw = q.yaw; b.turn(turn, h, true); o.k = Math.min(o.k + dt * 2.5, 1); const k = o.k * o.k * (3 - 2 * o.k), c = Math.cos(b.yaw), s = Math.sin(b.yaw), lx = Math.max(-0.35, Math.min(0.35, h[0] - o.from[0])), ly = Math.max(-0.5, Math.min(0.4, h[1] - o.from[1])), lz = Math.max(-0.35, Math.min(0.35, h[2] - o.from[2])), to = [q.at[0] + lx * c + lz * s, q.at[1] + ly, q.at[2] - lx * s + lz * c], want = o.slide.map((v, a) => v + (to[a] - v) * k), here = b.toWorld(h); for (let a = 0; a < 3; a++) b.rig[a] += want[a] - here[a];
    b.still = true; b.settle = false; b.step(dt, tracked); b.stuck = false; const was = o.last || want; o.last = want; b.velocity = want.map((v, a) => Math.max(-9, Math.min(9, (v - was[a]) / dt))); if (T.v > 3.5) { g.xr.pulse(0, Math.min(T.v / 30, 0.3), 16); g.xr.pulse(1, Math.min(T.v / 30, 0.3), 16); } if (!T.waiting) o.left = true;
    if (g.xr.power && !T.waiting && !g.modes.beastly(g.modes.me)) { const v = b.velocity; this.on = null; b.velocity = [v[0] * 0.5, 3.6, v[2] * 0.5]; for (const q2 of b.hands) q2.active = false; } else if (T.waiting && o.left) { const p = g.world.toWorld(this.zone, [-11.3, 1.62, car(T.s, o.i).p[2]]), yaw = b.yaw; this.on = null; b.teleport(p, yaw, h); g.reward('time'); g.quest('ride'); g.save.data.stats.rides++; g.modes.hud.say('THANK YOU FOR RIDING', 2, '#ffd070'); } return !!this.on;
  }
  /** What to show at the bottom of your view. */
  get tip() { return this.on ? (this.now.waiting ? `LEAVING IN ${Math.ceil(this.now.left)}` : '') : this.near ? 'SQUEEZE TO SIT DOWN' : ''; }
  /** Puts the cars where they belong and makes the noise. */
  update(dt) {
    const g = this.g, z = this.zone, T = this.now || train(this.clock), show = z.open && g.world.visible(z, g.body.head); this.cars.forEach((m, i) => { m.visible = show; if (!show) return; const c = car(T.s, i); m.position.set(...g.world.toWorld(z, c.p)); m.quaternion.setFromEuler(this.e.set(c.pitch, c.yaw + z.yaw, 0)); }); if (!show || !g.sound) return;
    const at = [this.cars[1].position.x, this.cars[1].position.y, this.cars[1].position.z], far = Math.hypot(...at.map((v, a) => v - g.body.head[a])); if (far > 24 || T.waiting) return; if ((this.click -= dt) <= 0) { const up = T.v < 3.2; this.click = up ? 0.24 : Math.max(1.5 / T.v, 0.2); g.sound.play(up ? 'tick' : 'hard', { at, level: up ? 0.9 : 0.5, rate: up ? 0.7 : 0.55 }); } if ((this.groan = (this.groan || 0) - dt) <= 0) { this.groan = 1.6; g.sound.play(T.v > 5 ? 'whoosh' : 'creak', { at, level: Math.min(0.4 + T.v * 0.12, 1.3), rate: 0.7 + T.v * 0.03 }); }
  }
}
