// Webs, a chainsaw, fire and bees: the weapons of the Spider, the Lumberjack, the Stoker and the Beekeeper. Like the other
// weapons in hazards.js, each headset decides for itself whether IT was hit.
import { Swarm } from './gore.js';
import { missBy, WEB, SAW, FLAME, BEES } from './specials.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), rnd = (a, b) => a + Math.random() * (b - a), FLAMES = 130, BEE = 46, FIRES = 14;
export class WildHazards {
  /** H = the Hazards this belongs to. */
  constructor(H) {
    this.H = H; this.g = H.g; this.webbed = 0; this.shakes = 0; this.nets = new Map(); this.fires = []; this.jets = []; this.swarms = []; this.hunted = null; this.burnt = 0; this.time = 0; this.saw = 0;
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), P = [0, 1, 0, 0.5, 0, 0, 0, 0, 0.5, -0.5, 0, 0, 0, 0, -0.5, 0, -0.45, 0], I = [0, 2, 1, 0, 1, 4, 0, 4, 3, 0, 3, 2, 5, 1, 2, 5, 4, 1, 5, 3, 4, 5, 2, 3];
    this.fire = new Swarm(this.g.scene, glow, P, P, I, FLAMES); this.f = Array.from({ length: FLAMES }, () => ({ t: 0 })); this.next = 0; this.bees = new Swarm(this.g.scene, new THREE.MeshBasicMaterial({ vertexColors: true, fog: true }), P, P, I, BEE); this.b = Array.from({ length: BEE }, (_, i) => ({ a: rnd(0, 6.28), b: rnd(0, 6.28), s: rnd(3, 8) * (i % 2 ? 1 : -1), r: rnd(0.12, 0.42) })); for (let i = 0; i < BEE; i++) this.bees.colour(i, i % 3 ? [0.75, 0.42, 0.03] : [0.05, 0.035, 0.02]);
  }
  /** A tangle of white threads round somebody. */
  net() {
    if (!this.webShape) { const pos = [], idx = [], line = (a, b) => { const d = b.map((v, i) => v - a[i]), n = [d[1] - d[2], d[2] - d[0], d[0] - d[1]], l = Math.hypot(...n) || 1, w = 0.0035, o = pos.length / 3; for (const s of [-1, 1]) for (const p of [a, b]) pos.push(...p.map((v, i) => v + n[i] / l * w * s)); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }, at = (i, j) => { const v = 0.35 + j * 0.34, a = i * 0.7854 + j * 0.16, r = Math.sin(v) * (j % 2 ? 0.36 : 0.31); return [Math.cos(a) * r, Math.cos(v) * 0.42 - 0.22, Math.sin(a) * r]; }; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { line(at(i, j), at(i + 1, j)); if (j < 7) line(at(i, j), at(i, j + 1)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); q.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); q.computeBoundingSphere && q.computeBoundingSphere(); this.webShape = q; this.silk = new THREE.MeshBasicMaterial({ color: 0xc8cdd2, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }); }
    const m = new THREE.Mesh(this.webShape, this.silk); m.renderOrder = 4; this.g.scene.add(m); return m;
  }
  flame(at, v, life, size) { const n = this.next; this.next = (n + 1) % FLAMES; this.f[n] = { t: life, life, at: [...at], v, s: size, w: rnd(0, 6) }; const k = Math.random(); this.fire.colour(n, [1, 0.28 + k * 0.4, 0.03 + k * 0.1]); this.fire.mesh.visible = true; }
  floor(x, y, z) { return this.g.modes.floor(x, y, z); }
  /** The player whose bees these are wants to know when they arrive. */
  chase(id) { this.hunted = id || null; }

  /** Returns true if this was one of ours. */
  happen(type, { a, b, who = 0, by = 0, kind = '', hurt = true }) {
    const H = this.H, g = this.g, s = g.sound, me = g.body.head, mine = who === 0 || who === g.modes.me || !g.net.online, play = (n, o) => s && s.play(n, o), near = Math.max(0, 1 - far(a, me) / 12), buzz = (k, ms) => { g.xr.pulse(0, k, ms); g.xr.pulse(1, k, ms); };
    if (type === 'wind') {
      if (kind === 'web') { play('squish', { at: a, level: 1.3, rate: 0.6 }); play('tick', { at: a, level: 1.2, rate: 1.9 }); } if (kind === 'saw') { play('reload', { at: a, level: 1.6, rate: 0.6 }); play('scratch', { at: a, level: 1.8, rate: 1.9, delay: 0.25 }); play('growl', { at: a, level: 1.2, rate: 1.9, delay: 0.2 }); } if (kind === 'flame') { play('breath', { at: a, level: 1.8, rate: 0.6 }); play('press', { at: a, level: 1.4, rate: 0.7, delay: 0.5 }); } if (kind === 'bees') { play('feathers', { at: a, level: 1.2, rate: 2.6 }); play('creak', { at: a, level: 1, rate: 1.6 }); }
      const warn = { web: 'IT IS GOING TO SPIT\nMOVE!', saw: 'THE SAW IS UP\nBACK AWAY!', flame: 'HE IS LIGHTING UP\nGET OUT OF THE WAY!', bees: 'THE HIVE IS OPEN\nRUN!' }[kind]; if (!warn) return false; if (mine && !by && H.open(0)) { buzz(0.5, 120); if ((H.told[kind] = (H.told[kind] || 0) + 1) < 4) g.modes.hud.say(warn, 1.3, '#ff7a62'); } return true;
    }
    if (type === 'web') {
      play('whoosh', { at: a, level: 1.5, rate: 1.5 }); const hit = H.open(by) && mine && g.modes.clear(a, me) && missBy(a, b.map((v, i) => a[i] + (v - a[i]) * 1.5), me) < WEB.wide; H.barbed = true; H.shoot = { a, b: hit ? me : b, t: 0.35 }; if (hit) { this.webbed = WEB.time; this.shakes = 0; H.grace = Math.max(H.grace, 0.4); buzz(1, 300); play('squish', { level: 1.2, rate: 0.7 }); g.modes.hud.say('YOU ARE STUCK IN THE WEB\nSHAKE YOUR WINGS!', 2, '#dfe6ea'); } else if (who && who !== g.modes.me) { const p = g.modes.headOf(who); if (p && missBy(a, b, p) < 1) this.nets.set(who, { t: 2.5, m: (this.nets.get(who) || {}).m || this.net() }); } return true;
    }
    if (type === 'saw') {
      for (let i = 0; i < 4; i++) play('scratch', { at: a, level: 2, rate: 1.7 + i * 0.12, delay: i * 0.16 }); play('growl', { at: a, level: 1.6, rate: 2 }); buzz(near * 0.7, 300); if (hurt && H.open(by) && far(a, me) < SAW.far && missBy(a, b.map((v, i) => a[i] + (v - a[i]) * 1.4), me) < 1.0 && g.modes.clear(a, me)) { const d = [me[0] - a[0], 0, me[2] - a[2]], l = Math.hypot(...d) || 1; g.body.velocity = [d[0] / l * 2.8, 2, d[2] / l * 2.8]; this.bleed(me, [d[0] / l, 0.5, d[2] / l], 90); H.wound('THE SAW GOT YOU'); } return true;
    }
    if (type === 'flame') {
      const d = far(a, b) || 1, n = b.map((v, i) => (v - a[i]) / d); let len = 0.3; while (len < FLAME.far && g.solidAll(a[0] + n[0] * len, a[1] + n[1] * len, a[2] + n[2] * len) > 0.05) len += 0.2; this.jets.push({ a, n, len, t: FLAME.time, by, hurt, hit: false }); play('whoosh', { at: a, level: 2.2, rate: 0.5 }); play('feathers', { at: a, level: 1.8, rate: 0.7 }); for (const r of [1.6, 3, 4.4, 5.8]) if (r < len + 0.3) { const q = Math.min(r, len), x = a[0] + n[0] * q, z = a[2] + n[2] * q, y = this.floor(x, a[1] + n[1] * q + 0.1, z); if (y > a[1] - 4) { this.fires.push({ at: [x, y, z], t: FLAME.burns * rnd(0.8, 1.1), by }); if (this.fires.length > FIRES) this.fires.shift(); } } return true;
    }
    if (type === 'bees') { play('feathers', { at: a, level: 1.6, rate: 2.8 }); this.swarms.push({ at: [...a], t: BEES.time, who: who === 9999 ? -1 : who || g.modes.me, by, rest: 0, hum: 0 }); if (this.swarms.length > 2) this.swarms.shift(); return true; }
    return false;
  }
  /** A good deal of blood, if that is allowed. */
  bleed(p, dir, n) { const M = this.g.modes; if (!M.gory) return; M.gore.spray([p[0], p[1] - 0.25, p[2]], dir, n, 3, 0.7); M.gore.pool([p[0], p[1] - 0.2, p[2]], rnd(0.25, 0.4)); }
  /** True while threads hold your wings. */
  get held() { return this.webbed > 0; }

  update(dt) {
    const g = this.g, H = this.H, me = g.body.head, M = g.modes; this.time += dt; this.burnt = Math.max(this.burnt - dt, 0); if (!g.zone && !M.playing) { this.webbed = 0; }
    // ---- webs
    if (this.webbed > 0) { this.webbed -= dt; const fast = (M.swing || []).some(v => v > 1.7); if (fast && !this.fast) { this.shakes++; g.xr.pulse(0, 0.5, 40); g.xr.pulse(1, 0.5, 40); if (g.sound) g.sound.play('cloth', { level: 0.8, rate: 1.4 }); } this.fast = fast; H.dazed = Math.max(H.dazed, 0.12); if (this.shakes >= WEB.shakes || g.scare >= 0) { this.webbed = 0; H.dazed = 0; H.grace = Math.max(H.grace, 0.6); if (g.scare < 0) M.hud.say('YOU TORE FREE\nRUN!', 1.5, '#b9e07c'); } const q = this.nets.get(0) || { m: this.net() }; q.t = this.webbed; this.nets.set(0, q); }
    for (const [id, q] of this.nets) { q.t -= id ? dt : 0; const p = id ? M.headOf(id) : me; if (q.t <= 0 || !p) { g.scene.remove(q.m); this.nets.delete(id); continue; } q.m.position.set(p[0], p[1] - (id ? 0.06 : 0.3), p[2]); q.m.rotation.y = this.time * 0.2; }
    // ---- fire
    for (const j of this.jets) { j.t -= dt; for (let i = 0; i < 2; i++) { const v = rnd(5, 7.5), q = Math.min(j.len / v, 0.95); this.flame(j.a, j.n.map(d => d * v + rnd(-0.55, 0.55)), q * rnd(0.85, 1.1), rnd(0.07, 0.17)); } const end = j.a.map((v, i) => v + j.n[i] * j.len); if (j.hurt && !j.hit && H.open(j.by) && missBy(j.a, end, [me[0], me[1] - 0.15, me[2]]) < FLAME.wide && M.clear(j.a, me)) { j.hit = true; this.burn('BURNED'); } } this.jets = this.jets.filter(j => j.t > 0);
    for (const q of this.fires) { q.t -= dt; if (Math.random() < dt * 11) this.flame([q.at[0] + rnd(-0.45, 0.45), q.at[1] + 0.03, q.at[2] + rnd(-0.45, 0.45)], [rnd(-0.1, 0.1), rnd(0.5, 1.1), rnd(-0.1, 0.1)], rnd(0.5, 0.9), rnd(0.06, 0.15) * Math.min(q.t, 1)); if (!q.by && this.burnt <= 0 && Math.hypot(q.at[0] - me[0], q.at[2] - me[2]) < 0.65 && me[1] - q.at[1] < 0.95 && me[1] > q.at[1] - 0.2 && H.open(0)) this.burn('THE FLOOR IS ON FIRE'); } this.fires = this.fires.filter(q => q.t > 0);
    if (this.fire.mesh.visible) { let any = false; this.f.forEach((q, n) => { if (q.t <= 0) return; if ((q.t -= dt) <= 0) return this.fire.hide(n); any = true; q.w += dt * 9; for (let a = 0; a < 3; a++) q.at[a] += q.v[a] * dt; q.v[1] += dt * 1.4; const u = q.t / q.life, r = q.s * (0.5 + 1.2 * (1 - u)) * Math.min(u * 3, 1), c = Math.cos(q.w) * r, v = Math.sin(q.w) * r; this.fire.set(n, q.at, [c, 0, -v], [0, r * 1.7, 0], [v, 0, c]); }); this.fire.send(); this.fire.mesh.visible = any || this.fires.length > 0 || this.jets.length > 0; }
    // ---- bees
    for (const w of this.swarms) {
      w.t -= dt; w.rest = Math.max(w.rest - dt, 0); const mine = w.who === M.me, p = mine ? me : w.who > 0 ? M.headOf(w.who) : M.doll && M.doll.pose.head; if (mine && (g.den >= 0 || g.body.swim.depth > 0.25) && w.t > 0.8) { w.t = 0.8; M.hud.say('THEY LOST YOU', 1.5, '#b9e07c'); } if (p) { const d = p.map((v, i) => v - w.at[i]), l = Math.hypot(...d) || 1, k = (w.rest > 0 ? -1.6 : BEES.speed) * Math.min(l, 1) * dt / l; for (let i = 0; i < 3; i++) w.at[i] += d[i] * k; if (g.solidAll(...w.at) < 0.1) w.at[1] += dt * 1.2;
        if (w.rest <= 0 && l < BEES.sting) { if (mine && H.open(w.by) && !w.by) { w.rest = 3; if (g.sound) g.sound.play('feathers', { level: 0.9, rate: 3 }); H.wound('STUNG'); } else if (w.by === M.me && w.who > 0) { w.rest = 3; M.ask({ a: 'shot', who: w.who }); } else if (w.who === -1 && M.doll) { w.rest = 3; M.hitDoll('keeper'); } else w.rest = 1; } }
      if ((w.hum -= dt) <= 0 && g.sound) { w.hum = 0.55; g.sound.play('feathers', { at: [...w.at], level: 0.8, rate: 2.7 + Math.random() * 0.4 }); }
    } this.swarms = this.swarms.filter(w => w.t > 0); const many = this.swarms.length; this.bees.mesh.visible = many > 0;
    if (many) { this.b.forEach((q, i) => { const w = this.swarms[i % many]; q.a += q.s * dt; q.b += q.s * dt * 0.7; const r = q.r * (w.t < 0.8 ? 1 + (0.8 - w.t) * 4 : 1), at = [w.at[0] + Math.cos(q.a) * Math.cos(q.b) * r, w.at[1] + Math.sin(q.b) * r * 0.8, w.at[2] + Math.sin(q.a) * Math.cos(q.b) * r], z = 0.014, c = Math.cos(q.a) * z, s = Math.sin(q.a) * z; this.bees.set(i, at, [c * 0.6, 0, s * 0.6], [0, z * 0.6, 0], [-s * 1.5, 0, c * 1.5]); }); this.bees.send(); }
  }
  burn(why) { const g = this.g; this.burnt = 3; this.H.wound(why); this.H.grace = Math.max(this.H.grace, 1.6); const v = g.body.velocity; v[1] = Math.max(v[1], 2.6); for (let i = 0; i < 12; i++) this.flame([g.body.head[0] + rnd(-0.25, 0.25), g.body.head[1] - rnd(0.2, 0.5), g.body.head[2] + rnd(-0.25, 0.25)], [0, rnd(0.4, 1), 0], rnd(0.4, 0.8), 0.09); }
}
