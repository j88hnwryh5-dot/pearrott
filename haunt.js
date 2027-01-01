// The owner's SOUNDBOARD and GHOST pages: scary sounds and harmless hauntings sent to other players' headsets.
// Each headset makes its own effect happen and checks the request first. Never in public servers or during a match.
import { makeBeast, BUILD } from './beasts.js';
import { BOARD, WHERE, WORDS, flickerAt } from './tricks.js';

const WHERE_NAMES = { behind: 'BEHIND THEM', around: 'ALL AROUND THEM', me: 'FROM YOU' }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), REST = { sound: 0.25, steps: 2.5, tap: 0.5, flicker: 4, dark: 7, pears: 1.5, figure: 5, words: 3 };

export class Haunt {
  /** g = the game component in main.js. */
  constructor(g) { this.g = g; this.ghosts = new Set(); this.aim = 0; this.where = 'behind'; this.word = 0; this.sent = {}; this.felt = {}; this.time = 0; this.flick = -1; this.out = 0; this.soft = 1; this.figure = null; }
  get me() { return this.g.modes.me; }
  get list() { const n = this.g.net; return n.online ? [...n.players.values()] : []; }
  /** The one player being haunted, or null for everybody. */
  get target() { return this.list.find(p => p.id === this.aim) || null; }
  get isGhost() { return this.ghosts.has(this.me); }

  // ---- The menu ----
  label(id) {
    const k = id.slice(4), t = this.target; if (id.startsWith('snd-') && BOARD[k]) return BOARD[k][0]; if (k === 'who') return `HAUNT:\n${t ? t.look.n : this.list.length ? 'EVERYONE' : 'YOURSELF (TEST)'}`; if (k === 'where') return `SOUND COMES\n${WHERE_NAMES[this.where]}`;
    return { ghost: this.isGhost ? 'GHOST: ON' : 'BE A GHOST', goto: 'GO BEHIND\nTHEM', steps: 'FOOTSTEPS\nBEHIND THEM', tap: 'TAP THEIR\nWING', flicker: 'FLICKER\nTHE LIGHTS', dark: 'LIGHTS OUT', pears: 'THROW PEARS\nAT THEM', figure: 'FIGURE IN\nTHE DARK', words: `GHOST WORDS:\n${WORDS[this.word]}` }[k] || '';
  }
  lit(id) { return id === 'gst-ghost' && this.isGhost; }
  press(id) {
    const g = this.g, k = id.slice(4), l = this.list; if (!g.mods.allowed) return g.modes.playing ? 'NOT DURING A MATCH' : 'OFF IN PUBLIC SERVERS';
    if (k === 'who') { if (!l.length) return 'NOBODY ELSE IS HERE: TEST IT ON YOURSELF'; const i = l.findIndex(p => p.id === this.aim); this.aim = i + 1 < l.length ? l[i + 1].id : 0; return ''; } if (k === 'where') { this.where = WHERE[(WHERE.indexOf(this.where) + 1) % WHERE.length]; return ''; }
    if (k === 'ghost') { this.become(!this.isGhost); return this.isGhost ? 'NOBODY CAN SEE YOU. SQUEEZE TO FLY' : 'THEY CAN SEE YOU AGAIN'; } if (k === 'goto') return this.goTo();
    const a = id.startsWith('snd-') ? 'sound' : k; if (this.sent[a] > this.time) return 'WAIT A MOMENT'; this.sent[a] = this.time + REST[a]; const m = { t: 'spook', a, who: this.target ? this.aim : 0, n: a === 'sound' ? k : this.word, w: this.where }; if (a === 'words') this.word = (this.word + 1) % WORDS.length;
    if (!l.length) { this.feel(m, this.me); return 'TESTED ON YOURSELF'; } g.net.send(m); if (a === 'sound' && g.sound) { const [, name, level, rate] = BOARD[k], o = this.target && g.others.get(this.aim); g.sound.play(name, { level: level * 0.45, rate, at: this.where !== 'me' && o && o.seen ? [...o.pose.head] : null }); } return this.target ? `SENT TO ${this.target.look.n}` : 'SENT TO EVERYONE';
  }
  become(on) { const g = this.g; if (on === this.isGhost) return; if (on) { if (g.modes.shapes.has(this.me)) g.modes.become(''); this.ghosts.add(this.me); } else { this.ghosts.delete(this.me); if (g.solidAll(...g.body.head) < 0.12) { const z = g.world.zoneAt(g.body.head); g.goTo(z && z.open ? z.id : 'hub'); } } /* never left stuck inside a wall */ this.tell(true); }
  tell(always = false) { const n = this.g.net; if (n.online && (this.isGhost || always)) n.send({ t: 'spook', a: 'ghost', who: 0, n: this.isGhost ? 1 : 0, w: 'me' }); }
  goTo() { const g = this.g, t = this.target || this.list[0], o = t && g.others.get(t.id); if (!o || !o.seen) return 'NOBODY TO GO TO'; const p = o.pose.head, spot = this.behind(p, o.pose.headQuat, 1.5), f = [p[0] - spot[0], p[2] - spot[2]]; g.body.teleport(spot, Math.atan2(-f[0], -f[1]), g.xr.head); g.body.stuck = false; g.fade.dark = 1; g.fade.to(0, 0.4); return `BEHIND ${t.look.n}`; }

  // ---- What arrives ----
  event(e) {
    if (e.t === 'joined' || e.t === 'left') { this.ghosts.clear(); this.aim = 0; } if (e.t === 'gone') this.ghosts.delete(e.id); if (e.t === 'owners') for (const k of [...this.ghosts]) if (k !== this.me && !this.g.net.isOwner(k)) this.ghosts.delete(k); if (e.t === 'add' || e.t === 'owners') this.tell(); if (e.t !== 'spook') return;
    if (e.a === 'ghost') { e.n ? this.ghosts.add(e.id) : this.ghosts.delete(e.id); return; } if (!e.who || e.who === this.me) this.feel(e, e.id);
  }
  /** Something haunts this headset. Hiding a player on the PLAYERS page stops their tricks. */
  feel(m, from) {
    const g = this.g, s = g.sound, h = g.body.head, q = g.pose.headQuat, scary = g.save.data.settings.jumpscare; if (g.modes.playing || g.net.hidden.has(from) || this.felt[m.a] > this.time) return; this.felt[m.a] = this.time + REST[m.a] * 0.7;
    const say = (n, o) => s && s.play(n, o), back = d => this.behind(h, q, d);
    if (m.a === 'sound') { const [, name, level, rate] = BOARD[m.n], o = g.others.get(from), at = m.w === 'around' ? null : m.w === 'me' ? (o && o.seen ? [...o.pose.head] : back(1.5)) : back(1.2), soft = scary ? 1 : 0.5; if (m.n === 'steps') for (let i = 0; i < 4; i++) say(name, { at: at || back(3 - i * 0.6), level: level * soft, rate, delay: i * 0.42 }); else say(name, { at, level: level * soft * (at ? 1 : 0.7), rate }); }
    if (m.a === 'steps') { for (let i = 0; i < 6; i++) say('claw', { at: back(4.2 - i * 0.7), level: 1.3, rate: 0.8, delay: i * 0.46 }); say('breath', { at: back(0.7), level: 1.5, rate: 0.8, delay: 2.9 }); }
    if (m.a === 'tap') { const i = Math.random() < 0.5 ? 0 : 1; g.xr.pulse(i, 0.9, 90); this.tapAgain = { i, t: 0.28 }; say('cloth', { at: back(0.45), level: 1.2 }); }
    if (m.a === 'flicker') { this.flick = 0; say('creak', { at: back(2), level: 0.8 }); } if (m.a === 'dark') { this.out = 5; say('boom', { level: 0.3, rate: 0.7 }); } if (m.a === 'words') { g.modes.hud.say(WORDS[m.n], 2.6, '#c6d8ff'); say('whisper', { at: back(0.8), level: 1.3 }); } if (m.a === 'pears') this.hurl(h); if (m.a === 'figure') scary ? this.appear() : say('whisper', { at: back(1), level: 1 });
  }
  /** A free spot d metres behind somebody's back. */
  behind(p, q, d) { const g = this.g, f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), l = Math.hypot(f.x, f.z) || 1; for (; d > 0.35; d -= 0.15) { const at = [p[0] + f.x / l * d, p[1], p[2] + f.z / l * d]; if (g.solidAll(...at) > 0.22) return at; } return [...p]; }
  /** Every loose pear nearby rises up and flies at you. They only bounce off. */
  hurl(h) { const g = this.g, near = g.pears.list.filter(p => p.heldBy < 0 && !p.carried && far(p.pos, h) < 7 && far(p.pos, h) > 0.5).sort((a, b) => far(a.pos, h) - far(b.pos, h)).slice(0, 6); for (const p of near) { const d = far(p.pos, h), t = 0.35 + d * 0.11; p.vel = h.map((v, a) => (v - p.pos[a]) / t + (a === 1 ? 4.9 * t : 0)); p.still = 0; p.mine = 3; } if (g.sound) g.sound.play('swoosh', { at: this.behind(h, g.pose.headQuat, 1.5), level: 1.2, rate: 0.7 }); return near.length; }
  /** A still, tall shape some way in front of you. It fades when you have seen it, or if you come close. */
  appear() {
    if (this.figure) return; const g = this.g, h = g.body.head, f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), yaw = Math.atan2(-f.x, -f.z); let spot = null; for (const [d, a] of [[4.5, 0], [4.5, 0.35], [4.5, -0.35], [3.4, 0], [3.4, 0.5], [3.4, -0.5], [2.4, 0], [2.4, 0.5], [2.4, -0.5]]) { const x = h[0] - Math.sin(yaw + a) * d, z = h[2] - Math.cos(yaw + a) * d; if (g.solidAll(x, h[1] + 0.2, z) > 0.3 && g.modes.clear(h, [x, h[1] + 0.2, z])) { spot = [x, z]; break; } } if (!spot) return;
    const y = g.modes.floor(spot[0], h[1] + 0.2, spot[1]) + BUILD.hunter.eye, turn = Math.atan2(spot[0] - h[0], spot[1] - h[2]), quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), c = Math.cos(turn), s = Math.sin(turn); this.figure = { t: 0, fade: 0, beast: makeBeast(g.scene, 'hunter'), pose: { head: [spot[0], y, spot[1]], headQuat: quat, velocity: [0, 0, 0], glide: 0, hands: [-1, 1].map(k => ({ pos: [spot[0] + k * 0.45 * c, y - 0.75, spot[1] - k * 0.45 * s], quat: new THREE.Quaternion().copy(quat), grip: 0, visible: true, touching: false, normal: [0, 1, 0] })) } }; if (g.sound) g.sound.play('strings', { level: 0.45 });
  }

  update(dt) {
    const g = this.g; this.time += dt; if (this.isGhost && !g.mods.allowed) this.become(false); if (this.flick >= 0 && (this.flick += dt) > 3.3) this.flick = -1; this.out = Math.max(this.out - dt, 0); this.light = this.out > 0 ? 0.02 : flickerAt(this.flick); this.soft += ((this.out > 0 ? 0.15 : 1) - this.soft) * (1 - Math.exp(-4 * dt));
    if (this.tapAgain && (this.tapAgain.t -= dt) <= 0) { g.xr.pulse(this.tapAgain.i, 0.9, 90); this.tapAgain = null; }
    const f = this.figure; if (f) { f.t += dt; if (far(f.pose.head, g.body.head) < 1.7) f.t = Math.max(f.t, 2.4); f.fade += ((f.t < 2.4 ? 0.95 : 0) - f.fade) * (1 - Math.exp(-5 * dt)); if (f.t > 3.4 || g.modes.playing) { f.beast.remove(); this.figure = null; } else f.beast.update(dt, f.pose, { self: false, fade: f.fade, ground: (x, y, z) => g.modes.floor(x, y, z) }); }
  }
}
