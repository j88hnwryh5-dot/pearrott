// What moves in the lift: the doors, the buttons and the ride itself. The cabins are built into the maps by lift.js.
import { LIFT, inCabin, cabinSpot } from './lift.js';
import { MapKit } from './mapkit.js';
import { toGeometry, actorMaterial } from './materials.js';
import { Board } from './board.js';

const RIDE = { shut: 0.9, hop: 2.3, arrive: 3.6, open: 0.9 }, rad = d => (d * Math.PI) / 180;

export class LiftCar {
  /** g = the game component in main.js. */
  constructor(g) {
    this.g = g; this.t = -1; this.goal = null; this.shut = 0; this.here = null; const w = g.world;
    this.stops = [{ name: 'LOBBY', id: 'hub', sill: w.sill, deg: LIFT.deg }, { name: 'LOWER LOBBY', id: 'low', sill: w.sill, deg: LIFT.deg }, ...w.zones.filter(z => z.lift).map(z => ({ name: z.name.toUpperCase(), id: z.id, zone: z, sill: z.gate, deg: 180 }))];
    const k = new MapKit(), W = LIFT.half; k.box([W / 2, LIFT.tall / 2, 0], [W, LIFT.tall, 0.04], { mat: 'steel', round: 0.006 }); for (const y of [0.6, 1.55]) k.box([W / 2, y, 0], [W - 0.16, y > 1 ? 1 : 0.7, 0.056], { mat: 'darkwood', round: 0.01 }); k.box([0.05, 1.1, 0], [0.03, 0.4, 0.09], { mat: 'gold', round: 0.01 }); for (const y of [0.04, 2.2]) k.box([W / 2, y, 0], [W, 0.07, 0.06], { mat: 'gold', round: 0.01 });
    const m = k.mesh(); delete m.kind; delete m.skin; const geo = toGeometry(m), skin = actorMaterial(g.lamp, { roughness: 0.45, side: THREE.DoubleSide }); this.doors = [-1, 1].map(s => { const d = new THREE.Mesh(geo, skin); d.castShadow = true; d.userData.side = s; g.scene.add(d); return d; });
    this.panel = new Board(g.scene, { w: 0.62, h: 0.1 + Math.ceil(this.stops.length / 2) * 0.15, px: 800 }); this.stops.forEach((s, i) => this.panel.button(s.id, 0.03 + (i % 2) * 0.29, 0.085 + Math.floor(i / 2) * 0.145, 0.27, 0.12, s.name, '#7a5420')); this.panel.draw = (c, K) => { c.fillStyle = '#2a1c12'; c.fillRect(0, 0, 999, 999); c.fillStyle = '#c99a4a'; c.fillRect(0.01 * K, 0.01 * K, 0.6 * K, 0.055 * K); c.fillStyle = '#2a1c12'; c.font = `800 ${0.036 * K}px ui-rounded, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.world.low ? 'LOWER FLOOR' : 'WHERE TO?', 0.31 * K, 0.04 * K); for (const b of this.panel.buttons) { const at = this.here && this.here.id === b.id, s = this.stops.find(q => q.id === b.id); b.colour = at ? '#3a3128' : b.id === 'low' ? '#5a1512' : s.zone && !s.zone.open ? '#4a4038' : this.goal === s ? '#b9862f' : '#7a5420'; this.panel.drawButton(c, K, b, 0.032); } };
    this.sign = new Board(g.hubGroup, { deg: LIFT.deg, r: 6.94, y: 2.68, w: 2.2, h: 0.4, px: 300 }); this.sign.draw = (c, K) => { c.fillStyle = '#f0e2bf'; c.fillRect(0, 0, 999, 999); c.fillStyle = '#5b3a1e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${0.15 * K}px ui-rounded, system-ui, sans-serif`; c.fillText('LIFT', 1.1 * K, 0.12 * K); c.font = `700 ${0.11 * K}px ui-rounded, system-ui, sans-serif`; c.fillText(this.stops.filter(s => s.zone).map(s => s.name).join('  ·  '), 1.1 * K, 0.29 * K, 2.05 * K); }; this.sign.paint();
  }
  /** The cabin you are in or next to, and where you are in it. */
  nearest(p) { let best = null; for (const s of this.stops) { if (s.id === (this.g.world.low ? 'hub' : 'low')) continue; const q = cabinSpot(...s.sill, s.deg, p), d = Math.hypot(q[0], q[2] - 1); if (d < 9 && (!best || d < best.d)) best = { s, q, d }; } return best; }
  /** The doors are solid while they are shut. Used by your movement only. */
  solid(x, y, z) { if (this.shut < 0.55 || !this.here) return 9; const q = cabinSpot(...this.here.sill, this.here.deg, [x, y, z]); return Math.abs(q[0]) > LIFT.half + 0.3 || q[1] > LIFT.tall + 0.3 ? 9 : Math.abs(q[2] - 0.02) - 0.05; }
  inside(q) { return Math.abs(q[0]) < LIFT.half && q[2] > 0.12 && q[2] < LIFT.deep && q[1] < LIFT.tall + 0.1; }
  press(id) {
    const s = this.stops.find(q => q.id === id), g = this.g; if (this.t >= 0 || !s) return ''; if (s === this.here) return 'YOU ARE HERE'; if (g.modes.playing && !g.modes.sandbox) return 'NOT DURING A GAME'; if (s.zone && !s.zone.open) return 'STILL BEING BUILT. TRY AGAIN SOON'; if (s.id === 'low' && g.modes.sandbox) return 'NOT IN THE SANDBOX'; this.goal = s; this.t = 0; this.hopped = false; this.panel.paint(); g.sound && g.sound.play('scratch', { level: 0.5, rate: 1.3 }); return 'GOING TO ' + s.name;
  }
  update(dt) {
    const g = this.g, b = g.body, n = this.nearest(b.head), here = n ? n.s : null; if (here !== this.here) { this.here = here; this.panel.paint(); } const on = !!here; this.near = on && n.d < 1.9; this.panel.mesh.visible = on; for (const d of this.doors) d.visible = on; if (!on) { this.t = -1; this.shut = 0; this.goal = null; return; }
    if (this.t >= 0) {
      const was = this.t; this.t += dt; if (!this.hopped && !this.inside(n.q)) { this.t = -1; this.goal = null; this.panel.paint(); } // you stepped out again
      else if (this.t < RIDE.arrive) { this.shut = Math.min(this.t / RIDE.shut, 1); if (was < RIDE.shut && this.t >= RIDE.shut && g.sound) { g.sound.play('hard', { level: 0.8, rate: 0.7 }); g.sound.play('creak', { level: 0.5, rate: 0.7 }); } if (this.shut === 1) { const k = 0.12 + 0.1 * Math.sin(this.t * 31); g.xr.pulse(0, k, 30); g.xr.pulse(1, k, 30); } if (!this.hopped && this.t >= RIDE.hop) this.hop(n.q); if (was < RIDE.arrive - 0.15 && this.t >= RIDE.arrive - 0.15 && g.sound) g.sound.play('hard', { level: 0.7, rate: 1.1 }); }
      else { this.shut = Math.max(1 - (this.t - RIDE.arrive) / RIDE.open, 0); if (this.shut === 0) { this.t = -1; this.goal = null; this.panel.paint(); } }
    } else this.shut = Math.max(this.shut - dt / RIDE.open, 0);
    const P = inCabin(...here.sill, here.deg), ease = this.shut * this.shut * (3 - 2 * this.shut); for (const d of this.doors) { const s = d.userData.side; d.position.set(...P(s * LIFT.half, 0, 0.03 + s * 0.002)); d.rotation.set(0, rad(here.deg), 0); d.scale.set(-s * Math.max(ease, 0.07), 1, 1); } // they fold away like a concertina
    const yaw = rad(here.deg), c = Math.cos(yaw), s = Math.sin(yaw); this.panel.place(P(LIFT.half - 0.035, 0.66, 0.6), [s, 0, c], [0, 1, 0], [-c, 0, s]); this.panel.mesh.visible = n.d < 6; this.panel.update(dt); if ((this.stale = (this.stale || 0) + dt) > 1) { this.stale = 0; this.panel.paint(); }
    const tip = i => (g.tips[i].visible ? [g.tips[i].position.x, g.tips[i].position.y, g.tips[i].position.z] : null); for (const t of this.panel.touch([tip(0), tip(1)])) { const say = this.press(t.id); if (say) g.modes.hud.say(say, 1.6); g.xr.pulse(t.hand, 0.7, 60); g.sound && g.sound.play('hard', { level: 0.5, rate: 1.8 }); }
  }
  /** Moves you to the same spot in the other cabin, facing the same way inside it. */
  hop(q) { const g = this.g, to = this.goal, p = inCabin(...to.sill, to.deg)(q[0], Math.max(q[1], 0.3), q[2]), v = g.body.velocity; this.hopped = true; g.body.teleport(p, g.body.yaw + rad(to.deg - this.here.deg), g.xr.head); g.body.velocity = [0, Math.min(v[1], 0), 0]; g.body.stuck = false; if (!to.zone) g.below.set(to.id === 'low'); this.here = to; this.panel.paint(); }
}
