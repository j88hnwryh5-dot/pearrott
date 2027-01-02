// When the lights go out in a map, and the torch on your head. The timing is worked out from the room's shared clock,
// so everybody in a map goes dark together without any extra messages.
import { torchLight, torchAt, torchTo, actorMaterial, toGeometry } from './materials.js';
import { lathe, paint, merge, place } from './sculpt.js';

const SLOT = 85, odd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const TORCH = { lasts: 120, refills: 50, least: 0.1, seen: 1.35, dark: 0.6 };
/** How the lamps of a map are doing at this moment. off = they are out. level = how bright they are. left = seconds until they are back. */
export function power(clock, zone) {
  const n = Math.floor(clock / SLOT), t = clock - n * SLOT; if (n < 0 || odd(n, zone + 1) > 0.45) return { off: false, level: 1, left: 0 }; const start = 18 + odd(n, zone + 31) * 42, long = 13 + odd(n, zone + 67) * 8;
  if (t >= start && t < start + long) return { off: true, level: 0.03, left: start + long - t }; return { off: false, level: t > start - 2 && t < start ? 0.55 : 1, left: 0 }; // they sink a little just before
}

export class Torch {
  /** g = the game component in main.js. */
  constructor(g) { this.g = g; this.on = false; this.charge = 1; this.was = false; this.beams = new Map(); }
  get may() { const M = this.g.modes; return !M.beastly(M.me) && !M.spirit && !M.isGhost(M.me) && this.g.scare < 0; }
  toggle(quiet = false) {
    const g = this.g; if (!this.may) return; if (!this.on && this.charge < TORCH.least) { g.modes.hud.say('FLASHLIGHT IS FLAT\nIT FILLS UP WHILE IT IS OFF', 2, '#ffb763'); if (g.sound) g.sound.play('tick', { level: 0.8 }); return; }
    this.on = !this.on; if (g.sound) g.sound.play('press', { level: 0.9, rate: this.on ? 1.3 : 1 }); g.xr.pulse(0, 0.4, 30); g.xr.pulse(1, 0.4, 30); if (!quiet && this.on && this.charge < 0.995) g.modes.hud.say(`FLASHLIGHT ${Math.ceil(this.charge * 100)}%`, 1, '#ffe2a8');
  }
  fill(n) { this.charge = Math.min(this.charge + n, 1); this.g.modes.hud.say(`FLASHLIGHT ${Math.ceil(this.charge * 100)}%`, 1.2, '#8fe07c'); if (!this.on && this.may) this.toggle(true); }
  /** How easily a monster sees somebody: a torch gives you away, and a dark map hides you. */
  shown(lit) { return lit ? TORCH.seen : this.dark ? TORCH.dark : 1; }
  /** zone = where you are, or null. Returns how bright the lamps should be. */
  update(dt, zone) {
    const g = this.g; if (this.on && !this.may) this.on = false; this.charge = this.on ? this.charge - dt / (g.modes.v.m === 'dark' ? 75 : TORCH.lasts) : Math.min(this.charge + dt / (g.modes.v.m === 'dark' ? 200 : TORCH.refills), 1); if (this.on && this.charge <= 0) { this.charge = 0; this.on = false; g.modes.hud.say('FLASHLIGHT IS FLAT', 1.6, '#ffb763'); if (g.sound) g.sound.play('press', { level: 0.9, rate: 0.8 }); }
    const want = this.on ? (this.charge < 0.12 ? 0.3 + this.charge * 5.8 : 1) : 0; torchLight.value += (want - torchLight.value) * (1 - Math.exp(-14 * dt)); if (torchLight.value < 0.002) torchLight.value = 0; g.pose.torch = this.on; this.aim();
    for (const [id, o] of g.others) { const lit = o.torch && o.group.visible; let b = this.beams.get(id); if (!lit) { if (b) b.visible = false; continue; } if (!b) { b = this.beam(); this.beams.set(id, b); } b.visible = true; const q = o.pose.hands[1], hand = q.visible && !o.onHead; b.position.set(...(hand ? q.pos : o.pose.head)); b.quaternion.copy(hand ? q.quat : o.pose.headQuat); if (b.stick) b.stick.visible = hand; } for (const [id, b] of this.beams) if (!g.others.has(id)) { g.scene.remove(b); this.beams.delete(id); }
    if (g.world.low) { this.dark = this.was = true; return 1; } const p = zone && g.save.data.settings.cuts ? power(g.ride.clock, zone.index) : null; this.dark = !!p && p.off;
    if (this.dark !== this.was) { this.was = this.dark; if (this.dark) { if (g.sound) { g.sound.play('boom', { level: 0.5, rate: 0.7 }); g.sound.play('creak', { level: 0.6, delay: 1.2 }); } if (!this.on && !g.modes.beastly(g.modes.me)) g.modes.hud.say(`THE LIGHTS ARE OUT\n${g.save.data.settings.lefty ? 'A' : 'X'}: FLASHLIGHT`, 3, '#ffd070'); } else if (p && g.sound) g.sound.play('press', { level: 0.7, rate: 0.6 }); }
    return p ? p.level : 1;
  }
  /** The beam you see coming from somebody else's head. */
  beam() {
    if (!this.cone) { const P = [], C = [], I = [], n = 20, rows = [[0.16, 0.045, 1], [0.7, 0.19, 0.5], [1.8, 0.5, 0.2], [3.6, 1, 0.05], [5, 1.4, 0]]; rows.forEach(([z, r, v], k) => { for (let i = 0; i <= n; i++) { const a = (i / n) * 6.28319; P.push(Math.cos(a) * r, Math.sin(a) * r + 0.09, -z); C.push(v, v * 0.88, v * 0.66); if (k && i) { const q = k * (n + 1) + i, w = q - n - 1; I.push(w - 1, q - 1, q, w - 1, q, w); } } }); const G = (this.cone = new THREE.BufferGeometry()); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); G.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); G.computeBoundingSphere(); this.skin = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }); }
    const m = new THREE.Mesh(this.cone, this.skin); m.renderOrder = 4; m.stick = this.stick(); m.add(m.stick); this.g.scene.add(m); return m;
  }
  /** The flashlight itself, held so that it points the way the wing points. */
  stick() { if (!this.shape) { const R = (p, c) => paint(lathe(p, 16), () => c), m = merge([R([[0.001, -0.085], [0.019, -0.083], [0.021, -0.07], [0.0185, -0.064], [0.0185, 0.03], [0.021, 0.036]], [0.06, 0.07, 0.08]), R([[0.021, 0.036], [0.034, 0.062], [0.036, 0.088], [0.032, 0.09]], [0.75, 0.55, 0.1]), R([[0.032, 0.088], [0.001, 0.082]], [1, 0.95, 0.75])]); for (const a of [m.pos, m.nor]) for (let i = 0; i < a.length; i += 3) { const y = a[i + 1], z = a[i + 2]; a[i + 1] = z; a[i + 2] = -y; } this.shape = toGeometry(m); this.metal = actorMaterial(this.g.lamp, { roughness: 0.35 }); } const m = new THREE.Mesh(this.shape, this.metal); m.position.set(0, -0.035, -0.06); return m; }
  /** Where your own light comes from. */
  aim() {
    const g = this.g, side = g.save.data.settings.lefty ? 0 : 1, h = g.pose.hands[side], hand = !g.save.data.settings.headLamp && h.visible && !g.modes.armless(side), from = hand ? h.pos : g.pose.head, q = hand ? h.quat : g.pose.headQuat, f = (this.f || (this.f = new THREE.Vector3())).set(0, 0, -1).applyQuaternion(q); g.pose.headTorch = !hand; torchAt.value.x = from[0] + f.x * 0.08; torchAt.value.y = from[1] + f.y * 0.08; torchAt.value.z = from[2] + f.z * 0.08; torchTo.value.x = f.x; torchTo.value.y = f.y; torchTo.value.z = f.z;
    if (!this.mine) { this.mine = new THREE.Group(); this.mine.add(this.stick()); g.scene.add(this.mine); } this.mine.visible = hand && this.may && (this.on || !!g.world.low); if (this.mine.visible) { this.mine.position.set(...h.pos); this.mine.quaternion.copy(h.quat); }
  }
}
