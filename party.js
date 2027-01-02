// The newer games on your headset: INFECTION, HOT PEAR, PEAR RUSH, FREEZE TAG and LIGHTS OUT. The rules are in match.js; this is what you see, hear and touch.
import { RULES } from './match.js';
import { actorMaterial, toGeometry } from './materials.js';
import { lathe, paint, merge } from './sculpt.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, GAMES = ['infect', 'hot', 'rush', 'freeze', 'dark'];

export class Party {
  constructor(modes) { this.M = modes; this.g = modes.g; this.ill = new Set(); this.holder = 0; this.beat = 0; this.rest = 0; this.time = 0; this.gold = []; this.asked = new Map(); this.stock = 0; this.blocks = new Map(); this.ices = new Set(); this.warm = new Map(); }
  get on() { return this.M.playing && GAMES.includes(this.M.v.m); }
  /** Is this player a block of ice right now? */
  iced(id) { const v = this.M.v; return v.m === 'freeze' && v.p === 'play' && v.i.includes(id); }
  say(...a) { this.M.hud.say(...a); }
  /** Host only: what the other headsets ask for. */
  handle(id, m) {
    const M = this.M, h = M.host, who = m.who | 0; if (m.a === 'pass') { const a = M.headOf(id), b = M.headOf(who); if (a && b && far(a, b) < 2.6) h.pass(id, who); } if (m.a === 'thaw') { const a = M.headOf(id), b = M.headOf(who); if (a && b && far(a, b) < 2.6) h.thaw(id, who); } if (m.a === 'oops') h.drop(id); if (m.a === 'out') h.out(id);
    if (m.a === 'take') { const q = h.v.q.find(b => b[0] === who), a = M.headOf(id), z = this.g.world.zones[h.v.z]; if (q && a && far(a, this.g.world.toWorld(z, q.slice(1))) < 3) h.take(id, who); }
  }
  /** The match has moved on. Returns true if that has been announced. */
  follow(v) {
    const M = this.M, g = this.g; if (!GAMES.includes(v.m)) return false; if (v.p === 'hide' || v.p === 'roles') { this.ill = new Set(v.i); this.holder = 0; this.asked.clear(); }
    if (v.p === 'roles') { this.say(v.m === 'dark' ? 'LIGHTS OUT\nSURVIVE 4 MINUTES. YOUR FLASHLIGHT NEEDS BATTERIES' : v.m === 'hot' ? 'HOT PEAR\nTOUCH SOMEBODY TO PASS IT ON. DO NOT BE LEFT WITH IT' : 'PEAR RUSH\n3 MINUTES. GRAB GOLD PEARS. DO NOT GET CAUGHT', 6, '#ffd070'); return true; }
    if (v.p === 'play') { g.fade.to(0, 0.5); if (v.m === 'infect') { this.say(v.i.includes(M.me) ? 'GO!\nEVERYBODY YOU CATCH JOINS YOU' : 'IT IS LOOSE\nDO NOT LET IT TOUCH YOU', 4, '#ff7a62'); if (g.sound) g.sound.play('howl', { level: 1 }); } else if (v.m === 'freeze') { this.say(v.x === M.me ? 'GO!\nFREEZE EVERYBODY BEFORE THE TIME IS UP' : 'IT IS LOOSE\nHOLD A WING ON A FROZEN FRIEND TO THAW THEM', 5, '#8fdcff'); if (g.sound) g.sound.play('howl', { level: 1 }); } else { this.say(v.m === 'dark' ? 'SOMETHING IS DOWN HERE' : v.m === 'hot' ? 'HERE IT COMES!' : 'GO!', 2, '#b9e07c'); if (g.sound) g.sound.play('ding', { level: 1 }); } return true; } return false;
  }
  /** Says who won. Returns false if this is not one of our games. */
  finish() {
    const M = this.M, v = M.v, g = this.g, me = M.me; if (!GAMES.includes(v.m)) return false; let pay = 40, head = '', good = false; if (v.m === 'infect') { const ill = v.i.includes(me); good = v.g === 'monster' ? v.x === me : !ill; pay = good ? 180 : ill ? 80 : 60; head = v.g === 'monster' ? 'EVERYBODY IS INFECTED' : 'THE BIRDS HELD OUT'; }
    if (v.m === 'freeze') { good = (v.g === 'monster') === (v.x === me); pay = good ? 180 : 60; head = v.g === 'monster' ? 'EVERYBODY IS FROZEN' : 'THE BIRDS HELD OUT'; }
    if (v.m === 'dark') { good = !v.d.includes(me); pay = good ? 200 : 60; head = v.g === 'monster' ? 'NOBODY MADE IT OUT' : good ? 'YOU MADE IT OUT' : 'SOME OF YOU MADE IT OUT'; }
    if (v.m === 'hot') { good = v.o === me; pay = good ? 170 : 50; head = v.o ? `${M.nameOf(v.o)} ${v.o === me ? '(YOU) ' : ''}WINS` : 'NOBODY WINS'; } if (v.m === 'rush') { const n = v.h[me] || 0; good = v.w.length < 2 ? n > 0 : v.o === me; pay = 20 + n * 12 + (v.w.length > 1 && good ? 80 : 0); head = v.w.length < 2 ? `YOU GOT ${n} PEAR${n === 1 ? "" : "S"}` : v.o ? `${M.nameOf(v.o)} WINS WITH ${v.h[v.o] || 0}` : 'IT IS A TIE'; }
    g.fade.to(0, 0.4); g.save.earn(pay, 'MATCH'); g.save.write(); M.played(good); this.say(`${head}\n+${pay} PEAR COINS`, 9, good ? '#b9e07c' : '#ffd070'); return true;
  }
  status() {
    const M = this.M, v = M.v, me = M.me; if (!this.on || this.g.xr.holding > 0.35) return ''; if (v.p === 'roles') return `STARTING IN ${Math.ceil(v.t)}`; if (v.p !== 'play' || M.hold.by === me) return '';
    if (v.m === 'freeze') { const n = v.w.length - 1 - v.i.length; return this.iced(me) ? `${clock(v.t)}   FROZEN. A FRIEND CAN THAW YOU` : v.x === me ? `${clock(v.t)}   ${n} LEFT TO FREEZE` : this.warming ? `THAWING ${M.nameOf(this.warming)}...` : `${clock(v.t)}   ${v.i.length} FROZEN`; }
    if (v.m === 'dark') return `${clock(v.t)}   ${v.w.length - v.d.length} ALIVE   ${M.spirit ? 'GHOST' : `LIGHT ${Math.ceil(this.g.torch.charge * 100)}%`}`;
    if (v.m === 'infect') return v.i.includes(me) ? `${clock(v.t)}   ${v.w.filter(i => !v.i.includes(i)).length} LEFT TO CATCH` : `${clock(v.t)}   ${v.i.length} INFECTED`; if (v.m === 'hot') return M.spirit ? 'GHOST' : v.b === me ? 'YOU HAVE IT! TOUCH SOMEBODY' : v.b ? `${M.nameOf(v.b)} HAS IT. KEEP AWAY` : 'NEXT PEAR COMING'; const top = Object.entries(v.h).filter(([i]) => +i !== me).sort((a, b) => b[1] - a[1])[0]; return `${clock(v.t)}   PEARS: ${v.h[me] || 0}${top ? `   ${M.nameOf(+top[0])}: ${top[1]}` : ''}`;
  }
  /** The wild monster got you during a rush. */
  caught() { if (this.on && this.M.v.m === 'dark' && this.M.v.p === 'play') this.lost = true; if (this.on && this.M.v.m === 'rush' && this.M.v.p === 'play') this.lost = true; }
  back() { if (this.lost) { this.lost = false; if (this.on && this.M.v.m === 'dark') { this.M.ask({ a: 'out' }); this.M.pending = 'start'; } if (this.on && this.M.v.m === 'rush') { this.M.ask({ a: 'oops' }); this.M.pending = 'start'; this.say('IT GOT YOU\nYOU DROPPED 2 PEARS', 3, '#ff7a62'); } } }

  shape(kind) { const g = this.g, hot = kind === 'hot', group = new THREE.Group(), m = new THREE.Mesh(g.pearMeshes[0].geometry, actorMaterial(g.lamp, { color: hot ? 0xff5a2a : 0xffd24a, roughness: 0.3, metalness: hot ? 0 : 0.4, emissive: hot ? 0xff2200 : 0xc07a08, emissiveIntensity: hot ? 1 : 0.55 })); m.scale.setScalar(hot ? 1.9 : 1.6); group.add(m);
    if (!this.haloMap) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.35, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); this.haloMap = new THREE.CanvasTexture(c); } const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloMap, color: hot ? 0xff5a1e : 0xffc04a, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(hot ? 0.6 : 0.75); group.add(halo); group.visible = false; g.scene.add(group); return { group, m, halo }; }

  /** A battery: a fat little thing with a faint green glow, so you can find it in the dark. */
  battery() { const q = this.shape('gold'), R = (p, c) => paint(lathe(p, 16), () => c); q.group.remove(q.m); q.m = new THREE.Mesh(this.cell || (this.cell = toGeometry(merge([R([[0.001, -0.075], [0.038, -0.075], [0.04, -0.07], [0.04, 0.03]], [0.1, 0.11, 0.1]), R([[0.04, 0.03], [0.04, 0.065], [0.036, 0.07], [0.001, 0.07]], [0.7, 0.5, 0.15]), R([[0.014, 0.07], [0.014, 0.085], [0.001, 0.085]], [0.7, 0.7, 0.7])]))), actorMaterial(this.g.lamp, { emissive: 0x1f5a12, emissiveIntensity: 0.5, roughness: 0.4 })); q.m.rotation.z = 0.35; q.group.add(q.m); q.halo.material.color.set(0x5aff4a); q.halo.material.opacity = 0.35; q.halo.scale.setScalar(0.4); return q; }
  update(dt) {
    const M = this.M, v = M.v, g = this.g, me = M.me; this.time += dt; this.rest = Math.max(this.rest - dt, 0); const on = this.on && (v.p === 'play' || v.p === 'roles');
    if (on && v.m === 'infect') for (const id of v.i) if (!this.ill.has(id)) { this.ill.add(id); const at = M.headOf(id); if (g.sound && at) { g.sound.play('bones', { at: [...at], level: 2 }); g.sound.play('growl', { at: [...at], level: 1.4, delay: 0.3 }); } const bird = M.birdOf(id); if (bird && at) M.gore.plume([at[0], at[1] - 0.25, at[2]], 16, bird.geo); if (id === me) { M.release(); M.hitWait = RULES.turned; M.powerRest = RULES.turned; g.xr.pulse(0, 1, 500); g.xr.pulse(1, 1, 500); this.say('YOU ARE INFECTED\nNOW CATCH THE OTHERS', 4, '#ff7a62'); } else this.say(`${M.nameOf(id)} IS INFECTED`, 2.5, '#ff7a62'); }
    this.ice(dt, on && v.m === 'freeze' && v.p === 'play'); this.hot(dt, on && v.m === 'hot'); this.rush(dt, on && (v.m === 'rush' || v.m === 'dark'));
  }
  // ---- Freeze Tag ----
  block() { if (!this.iceShape) { const q = new THREE.IcosahedronGeometry(1, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.93 + 0.14 * Math.abs(Math.sin(x * 7.1 + y * 11.3 + z * 5.7)); p.setXYZ(i, x * 0.36 * k, y * 0.47 * k, z * 0.38 * k); } q.computeVertexNormals(); this.iceShape = q; this.iceSkin = new THREE.MeshLambertMaterial({ color: 0xa6e2ff, emissive: 0x24556e, transparent: true, opacity: 0.5, flatShading: true, depthWrite: false }); } const m = new THREE.Mesh(this.iceShape, this.iceSkin); m.renderOrder = 4; this.g.scene.add(m); return m; }
  ice(dt, on) {
    const M = this.M, v = M.v, g = this.g, me = M.me, now = on ? v.i : [];
    for (const id of now) if (!this.ices.has(id)) { const at = M.headOf(id); if (g.sound && at) { g.sound.play('bones', { at: [...at], level: 1.5, rate: 1.7 }); g.sound.play('ding', { at: [...at], level: 1, rate: 0.6 }); } if (id === me) { M.release(); g.xr.pulse(0, 1, 400); g.xr.pulse(1, 1, 400); this.say('FROZEN!\nSHOUT FOR A FRIEND', 3, '#8fdcff'); } else this.say(`${M.nameOf(id)} IS FROZEN`, 2, '#8fdcff'); }
    for (const id of this.ices) if (on && !now.includes(id)) { const at = M.headOf(id); if (g.sound && at) g.sound.play('splash', { at: [...at], level: 1, rate: 1.3 }); if (id === me) { g.xr.pulse(0, 0.7, 150); g.xr.pulse(1, 0.7, 150); this.say('THAWED. RUN!', 2, '#b9e07c'); } } this.ices = new Set(now);
    for (const id of now) { if (id === me) continue; const at = M.headOf(id); let b = this.blocks.get(id); if (!b) { b = this.block(); this.blocks.set(id, b); } b.visible = !!at; if (at) { b.position.set(at[0], at[1] - 0.17, at[2]); const w = this.warm.get(id) || 0; b.scale.setScalar(1 - w * 0.12); } } for (const [id, b] of this.blocks) if (!now.includes(id) || id === me) { g.scene.remove(b); this.blocks.delete(id); }
    this.warming = 0; if (!on || v.x === me || now.includes(me) || M.spirit) { this.warm.clear(); return; }
    for (const id of now) { const p = M.headOf(id); let w = this.warm.get(id) || 0; if (!p) continue; const low = [p[0], p[1] - 0.3, p[2]], touch = g.pose.hands.map(h => h.visible && (far(h.pos, p) < 0.5 || far(h.pos, low) < 0.52)); if (touch[0] || touch[1]) { w += dt / 1.2; this.warming = id; touch.forEach((t, i) => { if (t) g.xr.pulse(i, 0.2 + Math.min(w, 1) * 0.5, 25); }); } else w = Math.max(w - dt * 0.8, 0); if (w >= 1 && this.rest <= 0) { this.rest = 0.5; M.ask({ a: 'thaw', who: id }); } this.warm.set(id, Math.min(w, 1)); } for (const id of this.warm.keys()) if (!now.includes(id)) this.warm.delete(id);
  }
  // ---- Hot Pear ----
  hot(dt, on) {
    const M = this.M, v = M.v, g = this.g, me = M.me; if (M.boss && M.host.blast) { const who = M.host.blast; M.host.blast = 0; const b = M.headOf(who); if (b) { const e = { t: 'torn', who, by: who, at: b.map(n => Math.round(n * 100) / 100), dir: [0, 1, 0], how: 'rip' }; if (g.net.online) g.net.send(e); M.torn(e); } }
    if (this.was && !v.b && v.d.includes(this.was) && this.M.v.m === 'hot') { const at = M.headOf(this.was); if (g.sound && at) g.sound.play('boom', { at: [...at], level: 3, rate: 1.5 }); if (v.p !== 'end') this.say(`${this.was === me ? 'YOU' : M.nameOf(this.was)} WENT BANG`, 2.5, '#ff7a62'); } this.was = v.m === 'hot' && v.p === 'play' ? v.b : 0;
    const at = on && v.b ? M.headOf(v.b) : null; if (!at) { if (this.bomb) this.bomb.group.visible = false; this.holder = 0; return; } if (!this.bomb) this.bomb = this.shape('hot'); const B = this.bomb, speed = [3, 3, 7, 14][v.f] || 3, throb = 0.5 + 0.5 * Math.sin(this.time * speed), mine = v.b === me; B.group.visible = true; if (v.b !== this.holder) { this.holder = v.b; if (g.sound) g.sound.play(mine ? 'scream' : 'pop', { at: [...at], level: mine ? 0.5 : 1.2, rate: mine ? 1.8 : 1 }); if (mine) { this.say('YOU HAVE IT!\nTOUCH SOMEBODY', 2, '#ff7a62'); g.xr.pulse(0, 1, 300); g.xr.pulse(1, 1, 300); } }
    const hand = mine && g.pose.hands[1].visible ? g.pose.hands[1].pos : null; if (hand) B.group.position.set(hand[0], hand[1] + 0.14, hand[2]); else B.group.position.set(at[0], at[1] + 0.34 + Math.sin(this.time * 3) * 0.02, at[2]); B.m.rotation.y = this.time * 2; B.m.scale.setScalar(1.7 + throb * 0.35); B.m.material.emissiveIntensity = 0.5 + throb * 0.9; B.halo.scale.setScalar(0.5 + throb * 0.35); // it swells slowly: never a hard flash
    if ((this.beat -= dt) <= 0) { this.beat = [0.9, 0.9, 0.45, 0.2][v.f] || 0.9; if (g.sound) g.sound.play('tick', { at: [...at], level: mine ? 1.3 : 1, rate: 0.9 + v.f * 0.15 }); if (mine) { g.xr.pulse(0, 0.25 + v.f * 0.2, 30); g.xr.pulse(1, 0.25 + v.f * 0.2, 30); } }
    if (!mine || M.spirit || this.rest > 0) return; for (const [id, o] of g.others) { if (!o.seen || !M.inMatch(id) || M.dead(id)) continue; const p = o.pose.head, low = [p[0], p[1] - 0.3, p[2]]; if (far(p, g.body.head) < 0.62 || g.pose.hands.some(h => h.visible && (far(h.pos, p) < 0.36 || far(h.pos, low) < 0.38))) { this.rest = 0.5; M.ask({ a: 'pass', who: id }); return; } }
  }
  // ---- Pear Rush ----
  rush(dt, on) {
    const M = this.M, v = M.v, g = this.g, z = g.world.zones[v.z]; if (!on) { for (const q of this.gold) q.group.visible = false; return; }
    if (M.boss && z && z.open && (this.stock -= dt) <= 0) { this.stock = 0.4; if (v.q.length < (v.m === 'dark' ? RULES.batteries : RULES.pears)) { const p = this.spot(z, M.host.v.q); if (p) M.host.grow(...p); } }
    if (this.goldFor !== v.m) { for (const q of this.gold) g.scene.remove(q.group); this.gold = []; this.goldFor = v.m; } while (this.gold.length < v.q.length) this.gold.push(v.m === 'dark' ? this.battery() : this.shape('gold')); const h = g.body.head; this.gold.forEach((G, i) => { const q = v.q[i]; G.group.visible = !!q; if (!q) return; const p = g.world.toWorld(z, q.slice(1)); G.group.position.set(p[0], p[1] + Math.sin(this.time * 2 + q[0]) * 0.05, p[2]); G.m.rotation.y = this.time * 1.5 + q[0]; const t = this.asked.get(q[0]) || 0; if (t > this.time) { G.group.visible = false; return; }
      if (v.p === 'play' && !M.pending && !M.spirit && g.scare < 0 && (far(p, h) < 0.55 || far(p, [h[0], h[1] - 0.3, h[2]]) < 0.5 || g.pose.hands.some(w => w.visible && far(p, w.pos) < 0.3))) { this.asked.set(q[0], this.time + 1.2); M.ask({ a: 'take', who: q[0] }); if (v.m === 'dark') g.torch.fill(0.5); if (g.sound) g.sound.play('ding', { level: 1.1, rate: 1.2 }); g.xr.pulse(0, 0.7, 90); g.xr.pulse(1, 0.7, 90); } });
  }
  /** Somewhere in the map anybody can get to, away from the other pears and from the players. */
  spot(z, taken) {
    const nav = z.map.getNav(), g = this.g, people = [g.body.head, ...[...g.others.values()].filter(o => o.seen).map(o => o.pose.head)].map(p => g.world.toLocal(z, p)); let best = null, top = -1; for (let i = 0; i < 24; i++) { const n = nav.nodes[Math.floor(Math.random() * nav.nodes.length)]; if (n.tight > 1) continue; const p = [n.x, n.y + 0.55 + (Math.random() < 0.3 ? 0.9 : 0), n.z]; if (z.map.solid(...p) < 0.25) continue; if (g.world.waterAt(g.world.toWorld(z, p)) !== null) continue; const d = Math.min(...taken.map(q => far(q.slice(1), p)), ...people.map(q => far(q, p)), 14); if (d > top) { top = d; best = p; } } return best;
  }
}
