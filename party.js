// The three newer games on your headset: INFECTION, HOT PEAR and PEAR RUSH. The rules are in match.js; this is what you see, hear and touch.
import { RULES } from './match.js';
import { actorMaterial } from './materials.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, GAMES = ['infect', 'hot', 'rush'];

export class Party {
  constructor(modes) { this.M = modes; this.g = modes.g; this.ill = new Set(); this.holder = 0; this.beat = 0; this.rest = 0; this.time = 0; this.gold = []; this.asked = new Map(); this.stock = 0; }
  get on() { return this.M.playing && GAMES.includes(this.M.v.m); }
  say(...a) { this.M.hud.say(...a); }
  /** Host only: what the other headsets ask for. */
  handle(id, m) {
    const M = this.M, h = M.host, who = m.who | 0; if (m.a === 'pass') { const a = M.headOf(id), b = M.headOf(who); if (a && b && far(a, b) < 2.6) h.pass(id, who); } if (m.a === 'oops') h.drop(id);
    if (m.a === 'take') { const q = h.v.q.find(b => b[0] === who), a = M.headOf(id), z = this.g.world.zones[h.v.z]; if (q && a && far(a, this.g.world.toWorld(z, q.slice(1))) < 3) h.take(id, who); }
  }
  /** The match has moved on. Returns true if that has been announced. */
  follow(v) {
    const M = this.M, g = this.g; if (!GAMES.includes(v.m)) return false; if (v.p === 'hide' || v.p === 'roles') { this.ill = new Set(v.i); this.holder = 0; this.asked.clear(); }
    if (v.p === 'roles') { this.say(v.m === 'hot' ? 'HOT PEAR\nTOUCH SOMEBODY TO PASS IT ON. DO NOT BE LEFT WITH IT' : 'PEAR RUSH\n3 MINUTES. GRAB GOLD PEARS. DO NOT GET CAUGHT', 6, '#ffd070'); return true; }
    if (v.p === 'play') { g.fade.to(0, 0.5); if (v.m === 'infect') { this.say(v.i.includes(M.me) ? 'GO!\nEVERYBODY YOU CATCH JOINS YOU' : 'IT IS LOOSE\nDO NOT LET IT TOUCH YOU', 4, '#ff7a62'); if (g.sound) g.sound.play('howl', { level: 1 }); } else { this.say(v.m === 'hot' ? 'HERE IT COMES!' : 'GO!', 2, '#b9e07c'); if (g.sound) g.sound.play('ding', { level: 1 }); } return true; } return false;
  }
  /** Says who won. Returns false if this is not one of our games. */
  finish() {
    const M = this.M, v = M.v, g = this.g, me = M.me; if (!GAMES.includes(v.m)) return false; let pay = 40, head = '', good = false; if (v.m === 'infect') { const ill = v.i.includes(me); good = v.g === 'monster' ? v.x === me : !ill; pay = good ? 180 : ill ? 80 : 60; head = v.g === 'monster' ? 'EVERYBODY IS INFECTED' : 'THE BIRDS HELD OUT'; }
    if (v.m === 'hot') { good = v.o === me; pay = good ? 170 : 50; head = v.o ? `${M.nameOf(v.o)} ${v.o === me ? '(YOU) ' : ''}WINS` : 'NOBODY WINS'; } if (v.m === 'rush') { const n = v.h[me] || 0; good = v.w.length < 2 ? n > 0 : v.o === me; pay = 20 + n * 12 + (v.w.length > 1 && good ? 80 : 0); head = v.w.length < 2 ? `YOU GOT ${n} PEAR${n === 1 ? "" : "S"}` : v.o ? `${M.nameOf(v.o)} WINS WITH ${v.h[v.o] || 0}` : 'IT IS A TIE'; }
    g.fade.to(0, 0.4); g.save.earn(pay, 'MATCH'); g.save.write(); M.played(good); this.say(`${head}\n+${pay} PEAR COINS`, 9, good ? '#b9e07c' : '#ffd070'); return true;
  }
  status() {
    const M = this.M, v = M.v, me = M.me; if (!this.on || this.g.xr.holding > 0.35) return ''; if (v.p === 'roles') return `STARTING IN ${Math.ceil(v.t)}`; if (v.p !== 'play' || M.hold.by === me) return '';
    if (v.m === 'infect') return v.i.includes(me) ? `${clock(v.t)}   ${v.w.filter(i => !v.i.includes(i)).length} LEFT TO CATCH` : `${clock(v.t)}   ${v.i.length} INFECTED`; if (v.m === 'hot') return M.spirit ? 'GHOST' : v.b === me ? 'YOU HAVE IT! TOUCH SOMEBODY' : v.b ? `${M.nameOf(v.b)} HAS IT. KEEP AWAY` : 'NEXT PEAR COMING'; const top = Object.entries(v.h).filter(([i]) => +i !== me).sort((a, b) => b[1] - a[1])[0]; return `${clock(v.t)}   PEARS: ${v.h[me] || 0}${top ? `   ${M.nameOf(+top[0])}: ${top[1]}` : ''}`;
  }
  /** The wild monster got you during a rush. */
  caught() { if (this.on && this.M.v.m === 'rush' && this.M.v.p === 'play') this.lost = true; }
  back() { if (this.lost) { this.lost = false; if (this.on && this.M.v.m === 'rush') { this.M.ask({ a: 'oops' }); this.M.pending = 'start'; this.say('IT GOT YOU\nYOU DROPPED 2 PEARS', 3, '#ff7a62'); } } }

  shape(kind) { const g = this.g, hot = kind === 'hot', group = new THREE.Group(), m = new THREE.Mesh(g.pearMeshes[0].geometry, actorMaterial(g.lamp, { color: hot ? 0xff5a2a : 0xffd24a, roughness: 0.3, metalness: hot ? 0 : 0.4, emissive: hot ? 0xff2200 : 0xc07a08, emissiveIntensity: hot ? 1 : 0.55 })); m.scale.setScalar(hot ? 1.9 : 1.6); group.add(m);
    if (!this.haloMap) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.35, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); this.haloMap = new THREE.CanvasTexture(c); } const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloMap, color: hot ? 0xff5a1e : 0xffc04a, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(hot ? 0.6 : 0.75); group.add(halo); group.visible = false; g.scene.add(group); return { group, m, halo }; }

  update(dt) {
    const M = this.M, v = M.v, g = this.g, me = M.me; this.time += dt; this.rest = Math.max(this.rest - dt, 0); const on = this.on && (v.p === 'play' || v.p === 'roles');
    if (on && v.m === 'infect') for (const id of v.i) if (!this.ill.has(id)) { this.ill.add(id); const at = M.headOf(id); if (g.sound && at) { g.sound.play('bones', { at: [...at], level: 2 }); g.sound.play('growl', { at: [...at], level: 1.4, delay: 0.3 }); } const bird = M.birdOf(id); if (bird && at) M.gore.plume([at[0], at[1] - 0.25, at[2]], 16, bird.geo); if (id === me) { M.release(); M.hitWait = RULES.turned; M.powerRest = RULES.turned; g.xr.pulse(0, 1, 500); g.xr.pulse(1, 1, 500); this.say('YOU ARE INFECTED\nNOW CATCH THE OTHERS', 4, '#ff7a62'); } else this.say(`${M.nameOf(id)} IS INFECTED`, 2.5, '#ff7a62'); }
    this.hot(dt, on && v.m === 'hot'); this.rush(dt, on && v.m === 'rush');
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
    if (M.boss && z && z.open && (this.stock -= dt) <= 0) { this.stock = 0.4; if (v.q.length < RULES.pears) { const p = this.spot(z, M.host.v.q); if (p) M.host.grow(...p); } }
    while (this.gold.length < v.q.length) this.gold.push(this.shape('gold')); const h = g.body.head; this.gold.forEach((G, i) => { const q = v.q[i]; G.group.visible = !!q; if (!q) return; const p = g.world.toWorld(z, q.slice(1)); G.group.position.set(p[0], p[1] + Math.sin(this.time * 2 + q[0]) * 0.05, p[2]); G.m.rotation.y = this.time * 1.5 + q[0]; const t = this.asked.get(q[0]) || 0; if (t > this.time) { G.group.visible = false; return; }
      if (v.p === 'play' && !M.pending && g.scare < 0 && (far(p, h) < 0.55 || far(p, [h[0], h[1] - 0.3, h[2]]) < 0.5 || g.pose.hands.some(w => w.visible && far(p, w.pos) < 0.3))) { this.asked.set(q[0], this.time + 1.2); M.ask({ a: 'take', who: q[0] }); if (g.sound) g.sound.play('ding', { level: 1.1, rate: 1.2 }); g.xr.pulse(0, 0.7, 90); g.xr.pulse(1, 0.7, 90); } });
  }
  /** Somewhere in the map anybody can get to, away from the other pears and from the players. */
  spot(z, taken) {
    const nav = z.map.getNav(), g = this.g, people = [g.body.head, ...[...g.others.values()].filter(o => o.seen).map(o => o.pose.head)].map(p => g.world.toLocal(z, p)); let best = null, top = -1; for (let i = 0; i < 24; i++) { const n = nav.nodes[Math.floor(Math.random() * nav.nodes.length)]; if (n.tight > 1) continue; const p = [n.x, n.y + 0.55 + (Math.random() < 0.3 ? 0.9 : 0), n.z]; if (z.map.solid(...p) < 0.25) continue; if (g.world.waterAt(g.world.toWorld(z, p)) !== null) continue; const d = Math.min(...taken.map(q => far(q.slice(1), p)), ...people.map(q => far(q, p)), 14); if (d > top) { top = d; best = p; } } return best;
  }
}
