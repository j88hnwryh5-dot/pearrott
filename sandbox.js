// The sandbox beyond building: carrying and throwing things, extra monsters, and changing the light, mist and gravity for everybody.
import { SHAPES } from './blocks.js';
import { Hunter } from './hunter.js';
import { tuned } from './game.js';
import { KINDS, KIND } from './kinds.js';
import { PuppetHunter, packHunter } from './puppets.js';
import { HunterBody } from './hunterbody.js';
import { Roamer } from './roam.js';
import { denAt } from './map-dens.js';
import { SETTINGS } from './settings.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), r2 = v => Math.round(v * 100) / 100, names = Object.keys(SHAPES);
export const CROWD = 5, LIGHT = ['NORMAL', 'BRIGHT', 'DARK'], MIST = ['NORMAL', 'NONE', 'THICK'], PULL = ['NORMAL', 'LOW', 'MOON'];

export class Sandbox {
  /** M = modes.js */
  constructor(M) { this.M = M; this.g = M.g; this.world = [0, 0, 0]; this.held = [null, null]; this.shut = [false, false]; this.flying = new Map(); this.mine = []; this.theirs = new Map(); this.bodies = []; this.kind = 0; this.next = 0; this.clock = 0; this.g.mods.sand = this; this.near = false; }
  get on() { return this.M.sandbox; }
  reset() { this.world = [0, 0, 0]; this.held = [null, null]; this.flying.clear(); this.mine = []; this.theirs.clear(); for (const b of this.bodies) b.group.visible = false; this.near = false; }

  // ---- The WORLD page ----
  get gravity() { return this.on && this.world[2] ? PULL[this.world[2]] : ''; }
  label(id) { const k = ['random', ...KINDS][this.kind]; return { 'world-light': 'LIGHT: ' + LIGHT[this.world[0]], 'world-fog': 'MIST: ' + MIST[this.world[1]], 'world-gravity': 'GRAVITY: ' + PULL[this.world[2]], 'world-kind': 'MONSTER: ' + (k === 'random' ? 'ANY' : KIND[k].name), 'world-add': `ADD MONSTER (${this.crowd}/${CROWD})`, 'world-clear': 'REMOVE MINE' }[id]; }
  lit(id) { return { 'world-light': this.world[0], 'world-fog': this.world[1], 'world-gravity': this.world[2] }[id] > 0; }
  press(id) {
    const i = ['world-light', 'world-fog', 'world-gravity'].indexOf(id); if (i >= 0) { this.world[i] = (this.world[i] + 1) % 3; this.g.net.send({ t: 'wld', v: this.world }); return 'CHANGED FOR EVERYBODY HERE'; }
    if (id === 'world-kind') { const n = KINDS.length + 1, ready = this.g.bodies.ready(KINDS); do this.kind = (this.kind + 1) % n; while (this.kind && !ready.includes(KINDS[this.kind - 1])); return ''; } if (id === 'world-add') return this.add(); if (id === 'world-clear') { const n = this.mine.length; this.mine = []; this.tell(true); return n ? 'GONE' : 'YOU HAVE NOT ADDED ANY'; } return '';
  }
  /** Everybody's light and mist. */
  air(a) { if (!this.on) return; const [l, m] = this.world; if (l === 1) { a.ambient = Math.max(a.ambient, 3.2); a.outside = a.outside && Math.max(a.outside, 1); } if (l === 2) a.ambient *= 0.3; if (m === 1) a.fog *= 0.25; if (m === 2) a.fog = Math.max(a.fog * 2.2, 0.13); }

  // ---- Messages ----
  event(e) {
    if (e.t === 'wld' && (this.on || e.id === this.g.net.hostId)) this.world = e.v.map(v => Math.min(Math.max(v | 0, 0), 2)); if (e.t === 'gone') for (const k of [...this.theirs.keys()]) if (k.startsWith(e.id + ':')) this.theirs.delete(k); if (e.t === 'joined' || e.t === 'left') this.reset(); if (!this.on) return;
    if (e.t === 'pack' && this.g.world.zones[e.z]) { const seen = new Set(); for (const q of e.l) { const k = e.id + ':' + q[0]; seen.add(k); let p = this.theirs.get(k); if (!p) { if (this.crowd >= CROWD + 3) continue; this.theirs.set(k, (p = { zone: e.z, n: q[0], by: e.id, pup: new PuppetHunter(this.g.world.zones[e.z].map.solid) })); } p.pup.take(q.slice(1)); } for (const [k, p] of this.theirs) if (p.by === e.id && p.zone === e.z && !seen.has(k)) this.theirs.delete(k); }
    if (e.t === 'pkh' && e.who === this.g.net.me) { const q = this.mine.find(q => q.n === e.n); if (q && q.h.hittable) q.h.stagger(e.v, this.g.near(e.id)); }
  }

  // ---- Carrying ----
  /** A block somebody else is moving. */
  moved(raw) { const B = this.M.blocks, b = B.list.get(raw[0]); if (!b) return; for (const h of this.held) if (h && h.id === raw[0]) return; this.flying.delete(raw[0]); B.move(raw); b.glide = 0.4; }
  /** The smallest gap between its underside and the world, were it standing at p. */
  under(b, p) { const s = this.g.solidAll, [hx, hy, hz] = b.h; let m = 9; for (const [x, z] of [[0, 0], [0.85, 0.85], [-0.85, 0.85], [0.85, -0.85], [-0.85, -0.85]]) m = Math.min(m, s(p[0] + x * hx * b.c + z * hz * b.s, p[1] - hy, p[2] - x * hx * b.s + z * hz * b.c)); return m; }
  /** Where something should rest: on the first floor under p, or lifted out of it, if there is one within reach. */
  floor(p, half, reach, yaw = 0) { const b = { h: half, c: Math.cos(yaw), s: Math.sin(yaw) }, q = [...p]; let up = 0; while (this.under(b, q) < 0.01 && up < 1.5) { q[1] += 0.05; up += 0.05; } for (let d = 0; d < reach + up; ) { const gap = this.under(b, q); if (gap < 0.015) return r2(q[1]); const by = Math.max(gap * 0.8, 0.01); q[1] -= by; d += by; } return p[1]; }
  carry(dt) {
    const g = this.g, M = this.M, B = M.blocks, ready = this.on && !M.beastly(M.me) && !M.spirit && g.scare < 0;
    g.pose.hands.forEach((h, i) => {
      const grip = ready && h.visible && h.grip > 0.6, fresh = grip && !this.shut[i]; this.shut[i] = grip; const q = this.held[i], f = (this.f || (this.f = new THREE.Vector3())).set(0, 0, -1).applyQuaternion(h.quat), yaw = Math.atan2(-f.x, -f.z);
      if (fresh && !q && !(M.tool && i === (g.xr.lefty ? 0 : 1)) && !g.pears.list.some(p => p.heldBy === i) && !(g.mods.get('fly') || g.mods.get('ghost'))) { const at = [h.pos[0] + f.x * 0.07, h.pos[1] + f.y * 0.07, h.pos[2] + f.z * 0.07], id = B.near(at, 0.14), b = id && B.list.get(id); if (b && !this.held.some(o => o && o.id === id)) { this.flying.delete(id); const dx = b.p[0] - h.pos[0], dz = b.p[2] - h.pos[2], c = Math.cos(yaw), s = Math.sin(yaw); b.held = true; this.held[i] = { id, off: [dx * c - dz * s, b.p[1] - h.pos[1], dx * s + dz * c], turn: b.raw[5] - yaw, was: [...b.p], v: [0, 0, 0], send: 0 }; g.xr.pulse(i, 0.5, 40); if (g.sound) g.sound.play('cloth', { at: b.p, level: 0.6 }); } return; }
      if (!q) return; const b = B.list.get(q.id); if (!b) { this.held[i] = null; return; }
      if (grip) { const c = Math.cos(yaw), s = Math.sin(yaw), p = [h.pos[0] + q.off[0] * c + q.off[2] * s, h.pos[1] + q.off[1], h.pos[2] - q.off[0] * s + q.off[2] * c]; for (let a = 0; a < 3; a++) q.v[a] += ((p[a] - q.was[a]) / dt - q.v[a]) * (1 - Math.exp(-14 * dt)); q.was = p; const to = [...b.p]; B.skip = q.id; if (this.hits(b, to)) { for (let a = 0; a < 3; a++) to[a] = p[a]; } else for (const a of [1, 0, 2]) { const old = to[a]; to[a] += Math.max(-0.25, Math.min(0.25, p[a] - old)); if (this.hits(b, to)) to[a] = old; } B.skip = 0; if (far(to, p) > 0.9) { q.v = [0, 0, 0]; h.grip = 0; this.letGo(b, q, i); return; } this.put(b, to, yaw + q.turn); // it stops at walls, and slips out of your wing if you go on without it
        if ((q.send -= dt) <= 0) { q.send = 0.1; this.share(b); } return; }
      this.letGo(b, q, i);
    });
    for (const [id, q] of this.flying) { const b = B.list.get(id); if (!b) { this.flying.delete(id); continue; } this.fall(dt, b, q, id); }
    for (const b of B.list.values()) { if (!b.mesh) continue; const k = b.glide > 0 ? 1 - Math.exp(-14 * dt) : 1; if (b.glide > 0) b.glide -= dt; const m = b.mesh.position; if (b.glide !== undefined || b.held || this.flying.has(b.raw[0])) { m.set(m.x + (b.p[0] - m.x) * k, m.y + (b.p[1] - m.y) * k, m.z + (b.p[2] - m.z) * k); b.mesh.rotation.y = b.raw[5]; } }
  }
  letGo(b, q, i) { b.held = false; this.held[i] = null; const speed = Math.hypot(...q.v); if (speed > 0.9 || b.falls) this.flying.set(q.id, { v: q.v.map(v => Math.max(-9, Math.min(9, v * 1.15))), t: 0, send: 0 }); this.share(b); } // building blocks stay where you leave them unless you throw them
  put(b, p, yaw) { b.p = p; b.c = Math.cos(yaw); b.s = Math.sin(yaw); b.raw = [...b.raw.slice(0, 2), ...p.map(v => Math.round(v * 1000) / 1000), Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 1000) / 1000, ...b.raw.slice(6)]; b.glide = 0; }
  share(b) { this.g.net.send({ t: 'blk', a: 3, b: b.raw }); }
  /** Is any corner of it inside something? */
  hits(b, p) { const s = this.g.solidAll, [hx, hy, hz] = b.h; for (const x of [-0.85, 0, 0.85]) for (const y of [-1, 0, 1]) for (const z of [-0.85, 0, 0.85]) if (s(p[0] + x * hx * b.c + z * hz * b.s, p[1] + y * hy, p[2] - x * hx * b.s + z * hz * b.c) < 0) return true; return false; }
  fall(dt, b, q, id) {
    const B = this.M.blocks; B.skip = id; q.t += dt; q.v[1] -= 9 * (this.world[2] === 2 ? 0.2 : this.world[2] ? 0.5 : 1) * dt; let stuck = this.hits(b, b.p); if (stuck) for (let up = 0.05; up <= 0.4; up += 0.05) { const q2 = [b.p[0], b.p[1] + up, b.p[2]]; if (!this.hits(b, q2)) { b.p = q2; stuck = false; break; } } const p = [...b.p]; let rest = false; for (const a of [0, 2, 1]) { const was = p[a]; p[a] += Math.max(-0.3, Math.min(0.3, q.v[a] * dt)); if (!stuck && this.hits(b, p)) { p[a] = was; if (a === 1) { const hit = -q.v[1]; if (hit > 1.2 && this.g.sound) this.g.sound.play('hard', { at: p, level: Math.min(hit / 5, 1), rate: 1.1 }); rest = hit >= 0 && hit < 1.3; q.v = [q.v[0] * 0.5, hit > 0 ? hit * 0.22 : 0, q.v[2] * 0.5]; } else q.v[a] *= -0.3; } } B.skip = 0;
    if (stuck) { q.v = [0, 0, 0]; rest = true; } this.put(b, p, b.raw[5]); const done = rest || q.t > 6; if (done || (q.send -= dt) <= 0) { q.send = 0.1; this.share(b); } if (p[1] < -8) { B.remove(id); this.g.net.send({ t: 'blk', a: 0, n: id }); } if (done || p[1] < -8) this.flying.delete(id);
  }

  // ---- Extra monsters ----
  get crowd() { return this.mine.length + this.theirs.size; }
  add() {
    const g = this.g, z = g.zone; if (!z || !z.open) return 'GO INTO AN AREA FIRST'; if (this.crowd >= CROWD) return 'THAT IS AS MANY AS FIT'; if (g.mods.get('freeze')) return 'UNFREEZE THEM FIRST'; const ready = g.bodies.ready(KINDS), kind = this.kind ? KINDS[this.kind - 1] : ready[Math.floor(Math.random() * ready.length)], s = { ...tuned(SETTINGS, g.theRules().level, 'monster', kind).hunter, special: '' };
    const h = new Hunter(z.map.solid, s, z.map, 100 + Math.floor(Math.random() * 9000)), f = this.f || (this.f = new THREE.Vector3()); f.set(0, 0, -1).applyQuaternion(g.pose.headQuat); h.wake(g.world.toLocal(z, g.body.head), g.world.turnLocal(z, [f.x, 0, f.z])); this.mine.push({ n: ++this.next, h, zone: z.index }); if (g.sound) g.sound.play('howl', { at: g.world.toWorld(z, h.pos), level: 1.3 }); return KIND[kind].name + ' IS HERE';
  }
  /** Only the headset that added a monster thinks for it. The others are told where it is. */
  tell(now = false) { const g = this.g; if (!g.net.online) return; for (const z of new Set([...this.mine.map(q => q.zone), ...(this.told || [])])) g.net.send({ t: 'pack', z, l: this.mine.filter(q => q.zone === z).map(q => [q.n, ...packHunter(q.h)]) }); this.told = [...new Set(this.mine.map(q => q.zone))]; void now; }
  pack(dt) {
    const g = this.g, M = this.M, W = g.world, head = g.body.head, zone = g.zone, kin = M.beastly(M.me) || M.isGhost(M.me) || M.spirit || M.falling > 0, safe = kin || g.mods.get('safe') || g.ride.riding || g.scare >= 0; this.near = false; const seen = [];
    for (const q of this.mine) {
      const z = W.zones[q.zone], local = p => W.toLocal(z, p), all = [], look = this.f.set(0, 0, -1).applyQuaternion(g.pose.headQuat); if (zone === z && !kin && !g.mods.get('unseen') && g.scare < 0) all.push({ id: g.net.me, head: local(head), look: W.turnLocal(z, [look.x, look.y, look.z]), noise: Math.min(g.voice.level * 5, 0.9), stillness: 0, hands: g.pose.hands.map(h => (h.visible ? local(h.pos) : null)), hidden: denAt(z.map, local(head)) >= 0 });
      for (const [id, o] of g.others) if (o.zone === q.zone && o.seen && !M.beastly(id) && !M.isGhost(id)) all.push({ id, head: local(o.pose.head), look: W.turnLocal(z, o.look), noise: o.loud, stillness: 0, hands: o.pose.hands.map(h => local(h.pos)), hidden: denAt(z.map, local(o.pose.head)) >= 0 });
      if (all.length && !g.mods.get('freeze')) { let best = all[0]; for (const a of all) if (far(a.head, q.h.pos) - (a.id === q.after ? 3 : 0) < far(best.head, q.h.pos) - (best.id === q.after ? 3 : 0)) best = a; q.after = best.id; if (q.h.state === 'buried') { q.nap = (q.nap ?? 4) - dt; if (q.nap <= 0) { q.nap = 6; q.h.wake(best.head, null); } } for (const e of q.h.update(dt, best, 0.3, all)) this.hear(e, z); }
      if (zone === z) seen.push({ h: q.h, kind: q.h.kind, mine: q }); }
    for (const p of this.theirs.values()) { const h = p.pup.update(dt); if (zone && zone.index === p.zone) seen.push({ h, kind: h.kind, theirs: p }); }
    for (const b of this.bodies) b.used = false; for (const q of seen) { const h = q.h; let b = this.bodies.find(b => !b.used && b.look === q.kind); if (!b) { b = q.kind === 'hunter' ? new HunterBody(g.scene) : new Roamer(g.scene, q.kind); b.look = q.kind; this.bodies.push(b); } b.used = true; b.group.position.set(zone.at[0], 0, zone.at[1]); b.group.rotation.set(0, zone.yaw, 0); const me = W.toLocal(zone, head); b.update(dt, h, me);
      if (h.state === 'hunt' && far(h.pos, me) < 11) this.near = true; if (!safe && h.state === 'hunt' && denAt(zone.map, me) < 0 && h.touches(me) && h.clear(h.head, me)) { g.react({ type: 'caught', by: 'hunter', kind: q.kind }, zone, false); return; }
      for (const p of g.pears.list) if (p.heldBy < 0 && (!g.net.online || p.mine > 0) && Math.hypot(...p.vel) > 2.5 && h.hittable && h.gap(W.toLocal(zone, p.pos), 0.12, true) < 0) { const v = W.turnLocal(zone, p.vel); if (q.mine) h.stagger(v, me); else g.net.send({ t: 'pkh', who: q.theirs.by, n: q.theirs.n, v: v.map(r2) }); p.vel = p.vel.map(n => n * -0.25); if (g.sound) g.sound.play('hurt', { at: p.pos, level: 1.6, rate: 0.85 }); } }
    for (const b of this.bodies) if (!b.used) b.group.visible = false; if ((this.clock += dt) > 0.1) { this.clock = 0; if (this.mine.length || (this.told || []).length) this.tell(); }
  }
  hear(e, z) { const s = this.g.sound; if (!s || !e.at || this.g.zone !== z) return; const at = this.g.world.toWorld(z, e.at); if (e.type === 'step') s.step(at); if (e.type === 'spot') s.play('growl', { at, level: 1.8, rate: 0.9 }); if (e.type === 'lose') s.play('groan', { at, level: 0.9 }); if (e.type === 'attack') s.play('hurt', { at, level: 1.3, rate: 0.7 }); }

  update(dt) { if (!this.on) return; this.f = this.f || new THREE.Vector3(); this.carry(dt); this.pack(dt); }
}
