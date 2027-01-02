// Things to play with in the lobby: a hoop, three targets, a trampoline and a plush monster to punch.
// Each headset works out its own toys. The pears are shared, so everybody sees the same throws.
import { Board, FONT } from './board.js';
import { from, HUB } from './world.js';
import { TOYS } from './lobby.js';
import { worldMaterial, toGeometry } from './materials.js';
import { spun } from './podium.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rad = d => (d * Math.PI) / 180, at = (deg, r, y, side = 0) => { const [x, z] = from(deg, r, side); return [x, y, z]; };

export class Toys {
  /** g = the game component in main.js. group = the lobby. */
  constructor(g, group) {
    this.g = g; this.group = group; this.time = 0; this.score = 0; this.was = []; this.fall = 0; this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(); const H = TOYS.hoop; this.rim = at(H.deg, HUB - H.out, H.y);
    this.count = new Board(group, { deg: H.deg, r: HUB - 0.175, y: H.y + 0.36, w: 0.42, h: 0.24, px: 400 }); this.count.draw = (c, k) => { c.fillStyle = '#2b2320'; c.fillRect(0, 0, 999, 999); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffce5c'; c.font = `800 ${0.18 * k}px ${FONT}`; c.fillText(String(this.score).padStart(2, '0'), 0.21 * k, 0.13 * k); }; this.count.paint();
    const face = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); for (const [r, col] of [[126, '#f0e2bf'], [104, '#c8553d'], [78, '#f0e2bf'], [52, '#c8553d'], [25, '#f2b632']]) { x.fillStyle = col; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), front = new THREE.MeshLambertMaterial({ map: face, transparent: true, alphaTest: 0.5, emissive: 0x332a1c }), back = new THREE.MeshLambertMaterial({ color: 0x8a5c34 });
    this.targets = TOYS.targets.map((t, i) => { const pivot = new THREE.Group(), top = at(t.deg, t.r, t.y + t.drop, t.side); pivot.position.set(...top); pivot.rotation.order = 'YXZ'; pivot.rotation.y = rad(t.deg); const disc = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), front), plate = new THREE.Mesh(spun([[0.001, -0.015], [0.245, -0.015], [0.245, 0.015], [0.001, 0.015]], 28), back), rope = new THREE.Mesh(spun([[0.008, -(t.drop - 0.22) / 2], [0.008, (t.drop - 0.22) / 2]], 5), back); disc.position.set(0, -t.drop, 0.02); plate.rotation.x = Math.PI / 2; plate.position.set(0, -t.drop, 0); rope.position.y = -(t.drop - 0.22) / 2; for (const m of [disc, plate, rope]) { m.castShadow = true; pivot.add(m); } group.add(pivot); return { ...t, pivot, top, swing: 0, v: 0, phase: i * 2.1, rest: 0, place: [...top] }; });
    this.bag = { at: at(TOYS.bag.deg, TOYS.bag.r, 0), high: TOYS.bag.high, long: TOYS.bag.long, x: 0, z: 0, vx: 0, vz: 0, hit: [0, 0], last: [null, null], n: 0 }; this.pivot = new THREE.Group(); this.pivot.position.set(this.bag.at[0], this.bag.high, this.bag.at[2]); group.add(this.pivot); const cord = new THREE.Mesh(spun([[0.013, -(this.bag.long - 0.3) / 2], [0.013, (this.bag.long - 0.3) / 2]], 6), back); cord.position.y = -(this.bag.long - 0.3) / 2; this.pivot.add(cord);
  }
  /** The plush arrives from the background builder a moment later. */
  plush(mesh) { const m = new THREE.Mesh(toGeometry(mesh), worldMaterial({ light: { value: 1 } })); m.castShadow = true; m.position.y = -this.bag.long; m.rotation.y = rad(TOYS.bag.deg) + Math.PI; this.pivot.add(m); this.bag.ready = true; }
  sound(name, o) { if (this.g.sound) this.g.sound.play(name, o); }

  update(dt) {
    const g = this.g, b = g.body, h = b.head; this.time += dt; if (Math.hypot(h[0], h[2]) > HUB + 8) { this.was = []; return; }
    g.pears.list.forEach((p, i) => { if (g.pearZone[i] >= 0 && far(p.pos, [0, 1, 0]) > HUB + 1) return; const old = this.was[i]; this.was[i] = [...p.pos]; const mine = p.mine > 0 || !g.net.online;
      if (g.pearZone[i] < 0) { p.lost = p.heldBy < 0 && !p.carried && p.still > 0.6 && far(p.pos, p.home) > 1 ? (p.lost || 0) + dt : 0; if (p.lost > 14) { p.lost = 0; p.pos = [...p.home]; p.vel.fill(0); p.still = 0; } } // tidies itself up
      if (!old || p.heldBy >= 0 || far(old, p.pos) > 1) return;
      const R = this.rim; if (old[1] > R[1] && p.pos[1] <= R[1] && Math.hypot(p.pos[0] - R[0], p.pos[2] - R[2]) < 0.19) { p.vel[0] *= 0.25; p.vel[2] *= 0.25; p.pos[0] += (R[0] - p.pos[0]) * 0.5; p.pos[2] += (R[2] - p.pos[2]) * 0.5; this.sound('swoosh', { at: [...R], level: 0.8, rate: 1.5 }); if (mine) { this.score = (this.score + 1) % 100; this.count.paint(); g.quest('hoop'); g.modes.hud.say(['SWISH!', 'NICE SHOT!', 'IN IT GOES!'][this.score % 3], 1.3, '#ffce5c'); for (const k of [0, 1]) g.xr.pulse(k, 0.5, 70); } }
      const v = Math.hypot(...p.vel); if (v > 0.8) for (const t of this.targets) if (t.rest <= 0 && far(p.pos, t.place) < 0.3) { t.rest = 0.7; const out = at(t.deg, 1, 0), d = p.vel[0] * out[0] + p.vel[2] * out[2]; t.v += Math.sign(d || 1) * Math.min(2 + v, 7); p.vel = p.vel.map((q, a) => (a === 1 ? q * 0.5 : q - 1.5 * d * out[a])); this.sound('hard', { at: [...t.place], level: 0.9, rate: 1.6 }); if (mine) { g.quest('target'); g.modes.hud.say('BULLSEYE!', 1, '#ffce5c'); g.xr.pulse(0, 0.4, 50); g.xr.pulse(1, 0.4, 50); } } });
    for (const t of this.targets) { t.rest -= dt; t.v += (-9.8 / t.drop * Math.sin(t.swing) * 1.3 - t.v * 1.1) * dt; t.swing += t.v * dt; if (Math.abs(t.swing) > 1.9) { t.swing = Math.sign(t.swing) * 1.9; t.v *= -0.3; } const side = Math.sin(this.time * 0.7 + t.phase) * t.slide, [x, z] = from(t.deg, t.r, t.side + side), k = Math.sin(t.swing) * t.drop, o = at(t.deg, 1, 0); t.pivot.position.x = x; t.pivot.position.z = z; t.pivot.rotation.x = t.swing; t.place = [x + o[0] * k, t.top[1] - Math.cos(t.swing) * t.drop, z + o[2] * k]; }
    this.bounce(b); this.punch(dt);
  }
  /** Drop on to the trampoline and it throws you back up. Walking over it does nothing. */
  bounce(b) {
    const h = b.head, T = TOYS.tramp, over = Math.hypot(h[0], h[2]) < T.r && h[1] < T.h + b.s.bodyDrop + b.s.bodyRadius + 0.12; if (over && this.fall < -1.1 && !b.hands.some(q => q.touching) && !b.float) { b.velocity[1] = Math.min(Math.max(-this.fall * 1.02 + 0.9, 3.4), 6.2); b.grounded = false; this.fall = 0; const g = this.g; g.quest('bounce'); g.xr.pulse(0, 0.5, 60); g.xr.pulse(1, 0.5, 60); this.sound('cloth', { level: 0.9, rate: 0.6 }); this.sound('swoosh', { level: 0.3, rate: 1.2 }); } else this.fall = b.velocity[1];
  }
  /** A heavy pendulum. Your wings push it, and a fast one counts as a punch. */
  punch(dt) {
    const g = this.g, q = this.bag, c = [q.at[0] + Math.sin(q.x) * q.long, q.high - q.long * Math.cos(Math.hypot(q.x, q.z)), q.at[2] + Math.sin(q.z) * q.long]; if (q.ready) g.pose.hands.forEach((w, i) => { q.hit[i] -= dt; const was = q.last[i]; q.last[i] = w.visible ? [...w.pos] : null; if (!was || !w.visible) return; const d = [c[0] - w.pos[0], 0, c[2] - w.pos[2]], l = Math.hypot(d[0], d[2]) || 1, up = w.pos[1] - c[1]; if (Math.abs(up) > 0.45 || l > 0.27) return; const v = [(w.pos[0] - was[0]) / dt, (w.pos[2] - was[2]) / dt], into = (v[0] * d[0] + v[1] * d[2]) / l, push = Math.max(into * 0.26, (0.27 - l) * 3); q.vx += (d[0] / l) * push / q.long; q.vz += (d[2] / l) * push / q.long; if (into > 1.1 && q.hit[i] <= 0) { q.hit[i] = 0.22; q.n++; g.quest('punch'); g.xr.pulse(i, Math.min(0.3 + into * 0.15, 1), 60); this.sound('hard', { at: c, level: Math.min(0.4 + into * 0.2, 1.2), rate: 0.75 }); this.sound('cloth', { at: c, level: 0.8, rate: 0.8 }); if (q.n % 10 === 0) this.sound('groan', { at: c, level: 0.35, rate: 1.9 }); } });
    const k = 9.8 / q.long; q.vx += (-k * Math.sin(q.x) - q.vx * 0.9) * dt; q.vz += (-k * Math.sin(q.z) - q.vz * 0.9) * dt; for (const a of ['x', 'z']) { q[a] += q['v' + a] * dt; if (Math.abs(q[a]) > 0.75) { q[a] = Math.sign(q[a]) * 0.75; q['v' + a] *= -0.3; } } this.pivot.rotation.set(-q.z, 0, q.x);
  }
}
