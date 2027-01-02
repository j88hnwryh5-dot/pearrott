// Everything a headset does for the game modes: who looks like a monster, kills, meetings, ghosts, building.
// The referee itself is match.js and only runs on the host's headset.
import { Match, cleanView, MODES, MODE_NAMES, RULES } from './match.js';
import { makeBeast, reachOf, toolTip, BUILD } from './beasts.js';
import { Party } from './party.js';
import { missBy, SHOT, JAB, REAP } from './specials.js';
import { Blocks, SHAPES } from './blocks.js';
import { Board } from './board.js';
import { Avatar } from './avatar.js';
import { Hud } from './hud.js';
import { Sandbox } from './sandbox.js';
import { sculpt, paint } from './sculpt.js';
import { actorMaterial, toGeometry } from './materials.js';
import { FORM_NAMES } from './items.js';
import { Grip, Wild, GRIP } from './grip.js';
import { Gore } from './gore.js';
import { Damage } from './wounds.js';

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** These cut when they swing and grab when they squeeze. */
const CLAWED = ['hunter', 'scare', 'rotten', 'matron', 'drowned', 'gunner', 'cook', 'plumber', 'joiner', 'mummy', 'doll', 'yeti', 'spider', 'logger', 'stoker', 'keeper'], POWERS = { hunter: 'LEAP', rotten: 'BOUNCE', matron: 'NEEDLE', drowned: 'HOOK', gunner: 'SHOOT', cook: 'FLIP', plumber: 'PLUNGE', joiner: 'SLAM', reaper: 'SLICE', mummy: 'FEEL BIRDS', doll: 'LEAP', yeti: 'CHARGE', spider: 'WEB', logger: 'SAW', stoker: 'BURN', keeper: 'BEES' }, SECOND = { matron: 'CHARGE', drowned: 'FIND BIRDS', reaper: 'VANISH' }, TOOL = { gunner: 4, cook: 5, plumber: 6, joiner: 6, matron: 4, drowned: 6, reaper: 3, mummy: 14, doll: 4, yeti: 5, spider: 6, logger: 3, stoker: 5, keeper: 11 }; // A uses the weapon, B the second power. TOOL = seconds between uses

/** What can be taken hold of or hit. The order is how a place is sent to other players. */
const PLACES = ['torso', 'head', 'arm0', 'arm1'], LIMBS = ['arm0', 'arm1'], YANK = 0.5, CLAW = 0.12;
const v0rush = v => v.m !== 'rush' && v.m !== 'dark'; // your wings never tire while you gather pears

export class Modes {
  /** g = the game component in main.js. */
  constructor(g) {
    this.g = g; this.host = new Match(); this.v = cleanView(null); this.role = ''; this.pick = 0; this.zone = 3; this.hud = new Hud(g.camera); this.spirit = false; this.stamina = 1; this.sendWait = 0; this.hitWait = 0; this.powerRest = 0; this.killRest = 0; this.beasts = new Map(); this.corpses = new Map(); this.stand = 0; this.tool = ''; this.seenN = 0; this.phase = 'idle'; this.pending = null; this.away = 0; this.pulses = [];
    this.shapes = new Map(); this.grip = new Grip(); this.wild = new Wild(); this.hold = { by: 0, who: 0 }; this.squeeze = [false, false]; this.grabs = [false, false]; this.arm = [{}, {}]; this.falling = 0; this.doll = null; this.gore = new Gore(g.scene, g.lamp, g.solidAll, (n, o) => g.sound && g.sound.play(n, o));
    this.damage = new Map(); this.tugs = [null, null]; this.part = [null, null]; this.base = [null, null]; this.lostFor = 0; this.fist = [0, 0];
    this.party = new Party(this); this.blockGroup = new THREE.Group(); g.scene.add(this.blockGroup); this.blocks = new Blocks(this.blockGroup); this.setUpBlocks(); this.sand = new Sandbox(this);
    this.poll = new Board(g.scene, { w: 0.6, h: 0.56, px: 1000 }); this.poll.mesh.visible = false; this.poll.draw = (c, k) => this.drawPoll(c, k); this.bell = new Board(g.scene, { w: 0.5, h: 0.3, px: 700 }); this.bell.mesh.visible = false; this.bell.button('ring', 0.05, 0.05, 0.4, 0.2, 'CALL A\nMEETING', '#a52a22'); this.bell.draw = (c, k) => { c.fillStyle = '#241512'; c.fillRect(0, 0, 999, 999); this.bell.drawButton(c, k, this.bell.buttons[0], 0.055); }; this.bell.paint();
    this.door = new Board(g.scene, { w: 0.5, h: 0.3, px: 700 }); this.door.mesh.visible = false; this.door.button('leave', 0.05, 0.05, 0.4, 0.2, '', '#2f6f9a'); this.door.draw = (c, k) => { c.fillStyle = '#142026'; c.fillRect(0, 0, 999, 999); const b = this.door.buttons[0]; b.label = this.sureT > 0 ? 'PRESS AGAIN\nTO LEAVE' : this.boss ? 'END GAME\nBACK TO REGULAR' : 'LEAVE GAME\nBACK TO REGULAR'; this.door.drawButton(c, k, b, 0.044); }; this.door.paint(); this.sureT = 0;
    this.rings = Array.from({ length: 10 }, () => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#ff5a4a'; q.lineWidth = 7; q.beginPath(); q.arc(32, 32, 26, 0, 7); q.stroke(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, fog: false })); s.visible = false; s.renderOrder = 38; g.scene.add(s); return s; });
  }
  get me() { return this.g.net.online ? this.g.net.me : 1; }
  get boss() { return !this.g.net.online || this.g.net.host; }
  get sandbox() { return this.v.m === 'sandbox'; }
  /** A match is going on, and you are part of it. */
  get playing() { return !this.sandbox && this.v.p !== 'idle' && this.v.w.includes(this.me); }
  dead(id) { return this.v.d.includes(id); }
  get fighting() { return this.playing && this.v.p === 'play'; }
  /** Is this player in a match right now? Otherwise an owner may have changed shape: shapes holds { f: which monster, v: invisible }. */
  inMatch(id) { return !this.sandbox && this.v.p !== 'idle' && this.v.w.includes(id); }
  formOf(id) { const g = this.g, s = !this.inMatch(id) && this.shapes.get(id); if (s) return s.f; return id === this.me ? g.save.data.form : (g.net.players.get(id)?.look.f || 'hunter'); }
  nameOf(id) { const g = this.g; return id === this.me ? g.save.data.name : (g.net.players.get(id)?.look.n || 'SOMEBODY'); }
  /** Is this player in monster shape right now? */
  beastly(id) { if (!this.inMatch(id)) return this.shapes.has(id); return (this.v.m === 'infect' ? this.v.i.includes(id) : this.v.s === id) && !this.dead(id) && ['hide', 'play'].includes(this.v.p); }
  veiled(id) { return this.inMatch(id) ? !!this.v.v : !!(this.shapes.get(id) || {}).v; }
  /** May you use your claws now? */
  get armed() { return !this.pinned && this.beastly(this.me) && !this.veiled(this.me) && !this.falling && (this.inMatch(this.me) ? this.v.p === 'play' : true); }
  /** The owner's ghost tricks: see haunt.js. */
  get haunt() { const o = this.g.mods.owner; return o && o.haunt; }
  isGhost(id) { const h = this.haunt; return !!h && h.ghosts.has(id); }
  /** Mouths also fall open when somebody is held or torn at. */
  gasp(id) { if (this.hold.who === id && id) return 0.55 + 0.45 * Math.sin(performance.now() * 0.02); const d = this.damage.get(id); if (!d || !(d.gasp > 0)) return 0; d.gasp -= 0.012; return Math.min(d.gasp * 3, 1); }
  get held() { return (this.g.hazards && this.g.hazards.dazed > 0) || this.pinned || this.party.iced(this.me) || this.hold.who === this.me || this.falling > 0 || this.playing && !this.spirit && (['meeting', 'verdict'].includes(this.v.p) || (this.v.p === 'hide' && this.v.x === this.me)); }
  get blindNow() { return this.beastly(this.me) && (this.v.p === 'play' || !this.inMatch(this.me)) && this.formOf(this.me) === 'blind'; }
  /** Who the computer-run monsters are: none during a match, and tame ones in the sandbox. */
  rules(r) { return this.sandbox ? { level: r.level, which: 'random', guest: true } : this.playing ? (this.v.m === 'rush' || this.v.m === 'dark' ? { level: r.level, which: r.which === 'none' ? 'random' : r.which } : { level: r.level, which: 'none' }) : r; }

  // ---- Talking to the referee ----
  ask(m) { if (this.boss) this.handle(this.me, m); else this.g.net.send({ t: 'play', ...m }); }
  headOf(id) { const o = this.g.others.get(id); return id === this.me ? this.g.body.head : o && o.seen ? o.pose.head : null; }
  /** Host only: somebody asked for something. */
  handle(id, m) {
    const h = this.host, who = m.who | 0; if (['hit', 'grab', 'rip', 'spine', 'arm0', 'arm1', 'shot'].includes(m.a)) { const limb = LIMBS.indexOf(m.a); if (limb >= 0) { const d = this.damage.get(who); if (this.grip.by !== id || this.grip.who !== who || !this.headOf(who)) return; if (!d || !d.lost[1 - limb]) { this.grip.free(); if (!this.inMatch(who)) this.wild.spare(who); const e = { t: 'torn', who, by: id, at: this.headOf(who).map(v => Math.round(v * 100) / 100), dir: [0, 0, 0], how: m.a }; if (this.g.net.online) this.g.net.send(e); return this.torn(e); } m = { ...m, a: 'rip' }; } /* losing the second arm as well is too much */ const spine = m.a === 'spine'; if (spine) m = { ...m, a: 'rip' }; const a = this.headOf(id), b = this.headOf(who); if (!a || !b || far(a, b) > (m.a === 'shot' ? SHOT.far : 5) || (m.a === 'shot' && (!['gunner', 'keeper'].includes(this.formOf(id)) || !this.clear(a, b))) || !this.beastly(id) || this.beastly(who) || this.isGhost(who) || this.inMatch(id) !== this.inMatch(who)) return; const match = this.inMatch(id);
      if (m.a === 'grab') { if (far(a, b) < GRIP.near && (match ? h.open(id, who) : !this.wild.safe(who))) this.grip.grab(id, who); return; } if (m.a === 'rip' && this.grip.rip(id) !== who) return;
      const r = match ? h.hit(id, who, m.a === 'rip' ? 'blind' : this.formOf(id), b) : this.wild.hit(who, m.a === 'rip' ? 'blind' : this.formOf(id)); if (r === 'hurt' && !match) { if (this.g.net.online) this.g.net.send({ t: 'hurt', who }); this.sting(who); } if (r === 'turned') this.grip.gone(who); if (r === 'dead') { this.grip.gone(who); const l = far(a, b) || 1, e = { t: 'torn', who, by: id, at: b.map(v => Math.round(v * 100) / 100), dir: b.map((v, i) => Math.round((v - a[i]) / l * 100) / 100), how: spine ? 'spine' : m.a === 'rip' ? 'rip' : 'cut' }; if (this.g.net.online) this.g.net.send(e); this.torn(e); } }
    this.party.handle(id, m); if (m.a === 'want' && MODES[who - 1]) this.hud.say(`${this.nameOf(id)} WANTS TO PLAY\n${MODE_NAMES[MODES[who - 1]]}`, 5); if (m.a === 'quit') h.gone(id); if (m.a === 'drop' && this.grip.by === id) this.grip.free(); if (m.a === 'shake') this.grip.shake(id); if (m.a === 'shift') h.shift(id); if (m.a === 'hide') h.hide(id, this.formOf(id)); if (m.a === 'bell') h.meet(id); if (m.a === 'body') { const a = this.headOf(id), b = h.v.l.find(q => q[0] === who); if (a && b && far(a, b.slice(1)) < 2.5) h.meet(id, who); } if (m.a === 'vote') h.vote(id, who);
  }
  // ---- The podiums ----
  /** Starts a mode, even if another one is running. Returns a message. */
  play(mode) {
    if (!this.boss) { this.ask({ a: 'want', who: MODES.indexOf(mode) + 1 }); return 'THE HOST HAS BEEN TOLD'; } const bad = this.blocked(mode); if (bad) return bad; if (this.v.p !== 'idle') { this.host.stop(); this.v = cleanView(this.host.view()); this.blocks.clear(); if (this.g.net.online) this.g.net.send({ t: 'blk', a: 2 }); } this.pick = MODES.indexOf(mode); return this.begin();
  }
  /** Why a mode cannot start right now, or ''. */
  blocked(mode) { const g = this.g, n = g.net.count, need = RULES.needed[mode]; if (n < need) return `NEEDS ${need} PLAYERS. HERE NOW: ${n}`; if (mode === 'sandbox') return g.net.online && g.net.room.open ? 'SANDBOX IS FOR PRIVATE ROOMS' : ''; return g.world.zones[this.zone].open ? '' : 'THAT MAP IS STILL BEING BUILT'; }
  /** Back to regular play. The host ends it for everybody; anybody else just walks out. */
  regular() {
    if (this.v.p === 'idle') return 'YOU ARE PLAYING REGULAR'; if (this.boss) { this.host.stop(); return 'BACK TO REGULAR'; } if (!this.playing) return 'ONLY THE HOST CAN STOP IT'; this.ask({ a: 'quit' }); return 'YOU LEFT THE GAME';
  }
  nextMap() { if (!this.boss) return 'THE HOST PICKS THE MAP'; this.zone = (this.zone + 1) % this.g.world.zones.length; return ''; }
  /** From the GAME page. Returns a message. */
  begin() {
    const g = this.g, mode = MODES[this.pick]; if (!this.boss) return 'ONLY THE HOST CAN START A GAME'; if (this.v.p !== 'idle') { this.host.stop(); return 'STOPPED'; } const zone = g.world.zones[this.zone]; if (!zone.open && mode !== 'sandbox') return 'THAT MAP IS STILL BEING BUILT'; if (mode === 'sandbox' && g.net.online && g.net.room.open) return 'SANDBOX IS FOR PRIVATE ROOMS';
    const ids = g.net.online ? [g.net.me, ...g.net.players.keys()] : [1], bad = this.host.start(mode, ids, zone.index); if (bad) return bad; if (mode === 'imposter') for (const id of ids) { const r = id === this.host.secret ? 'shifter' : 'bird'; if (id === this.me) this.role = r; else g.net.tell(id, { t: 'role', r }); } return 'STARTING...';
  }
  /** Messages that arrived from other players. */
  event(e) {
    const g = this.g; if (e.t === 'fx') { if (this.beastly(e.id)) g.hazards.happen(e.k, { a: e.v.slice(0, 3), b: e.v.slice(3), who: e.who, by: e.id, hurt: false }); return; } if (e.t === 'joined' || e.t === 'left') { for (const k of [...this.shapes.keys()]) this.shapes.delete(k); this.grip = new Grip(); this.wild = new Wild(); this.hold = { by: 0, who: 0 }; } if (e.t === 'joined' || e.t === 'left') { for (const k of [...this.damage.keys()]) if (k !== this.me) this.damage.delete(k); this.mend(); } if (e.t === 'limb') { const d = this.hurtOf(e.id); if (d) d.lost = [!!(e.v & 1), !!(e.v & 2)]; } if (e.t === 'punch') this.punched(e.id, e.who, PLACES[e.p], e.at); if (e.t === 'add') this.tellLimbs(); if (e.t === 'gone') { this.damage.delete(e.id); this.shapes.delete(e.id); this.grip.gone(e.id); } if (e.t === 'morph') { if (e.on) this.shapes.set(e.id, { f: e.f, v: e.v }); else this.shapes.delete(e.id); } if (e.t === 'owners') for (const k of [...this.shapes.keys()]) if (k !== this.me && !g.net.isOwner(k)) this.shapes.delete(k); if (e.t === 'add' || e.t === 'owners') this.tell();
    if (this.haunt) this.haunt.event(e); if (e.t === 'hold') this.hold = { by: e.by, who: e.who }; if (e.t === 'hurt') this.sting(e.who); if (e.t === 'torn') this.torn(e); if (e.t === 'banned') g.save.ban(e.b); if (e.t === 'say') g.mods.note = e.s; if (e.t === 'thrown') this.hud.say(e.why === 'ban' ? 'YOU WERE BANNED\nTHE OWNER REMOVED YOU FROM THAT ROOM' : 'YOU WERE KICKED\nAN OWNER OR ADMIN REMOVED YOU FROM THAT ROOM', 7, '#ff7a62');
    if (e.t === 'joined' || e.t === 'left') { const cut = this.playing; this.host.stop(); this.v = cleanView(null); this.blocks.clear(); this.role = ''; if (cut) this.hud.say('THE MATCH ENDED\nTHE ROOM CHANGED', 5); return; }
    if (e.t === 'game' && !this.boss) { this.v = cleanView(e.v); } if (e.t === 'role' && !this.boss) this.role = e.r; if (e.t === 'play' && this.boss) this.handle(e.id, e); if (e.t === 'gone' && this.boss) this.host.gone(e.id);
    if (e.t === 'add' && this.boss) { this.host.changed = true; if (this.sandbox) { for (const b of this.blocks.list.values()) g.net.tell(e.id, { t: 'blk', a: 1, b: b.raw }); g.net.tell(e.id, { t: 'wld', v: this.sand.world }); } } this.sand.event(e);
    if (e.t === 'blk' && (this.sandbox || e.id === g.net.hostId)) { if (e.a === 1) this.blocks.add(e.b); if (e.a === 0) this.blocks.remove(e.n); if (e.a === 3) this.sand.moved(e.b); if (e.a === 2 && e.id === g.net.hostId) this.blocks.clear(); }
  }

  // ---- Every frame ----
  update(dt) {
    const g = this.g, v0 = this.v, hurtBefore = v0.h[this.me]; if (this.boss) { this.host.update(dt); this.sendWait -= dt; if (this.host.changed || this.sendWait <= 0) { const q = this.host.view(); this.host.changed = false; this.sendWait = 1; this.v = cleanView(q); if (g.net.online) g.net.send({ t: 'game', v: q }); } else this.v.t = this.host.v.t; } else this.v.t = Math.max(this.v.t - dt, 0);
    this.follow(); this.party.update(dt); const v = this.v; this.hitWait -= dt; this.powerRest = Math.max(this.powerRest - dt, 0); this.restB = Math.max((this.restB || 0) - dt, 0); if (v.p === 'play') this.killRest = Math.max(this.killRest - dt, 0);
    if (this.hearts !== undefined && v.h[this.me] < this.hearts && !this.dead(this.me)) { g.xr.pulse(0, 1, 300); g.xr.pulse(1, 1, 300); if (g.sound) g.sound.play('hurt', { level: 1 }); this.hud.say('YOU ARE HURT\nONE MORE HIT AND YOU ARE OUT', 3, '#ff7a62'); } this.hearts = v.h[this.me];
    if (this.pending) this.arrive(); this.manners(dt); this.buttons(); if (this.boss) { this.grip.update(dt); this.wild.update(dt); const q = this.grip, a = this.headOf(q.by), b = this.headOf(q.who); if (q.now && (!a || !b || far(a, b) > GRIP.near + 0.8 || !this.beastly(q.by))) q.free(); if (q.changed) { q.changed = false; this.hold = { by: q.by, who: q.who }; if (g.net.online) g.net.send({ t: 'hold', ...this.hold }); } }
    this.swing = g.xr.hands.map((h, i) => { const w = this.wasAt || (this.wasAt = [null, null]), v = h.tracked && w[i] ? far(h.pos, w[i]) / Math.max(g.xr.dt || dt, 0.004) : 0; w[i] = h.tracked ? [...h.pos] : null; return Math.max(v, (this.swing ? this.swing[i] : 0) - dt * 12); });
    if (this.haunt) this.haunt.update(dt); this.grasp(dt); this.caught(dt); this.punch(dt); this.heal(dt); if (this.armed) this.strike(); this.dollUpdate(dt); this.bleeding(dt); this.gore.update(dt); this.bodies(dt); this.panels(dt); this.listen(dt); this.build(dt); this.sand.update(dt); const coin = this.g.toast; this.hud.update(dt, this.status() || this.g.ride.tip || (coin && coin.t > 0 ? `+${coin.n} PEAR COINS   ${coin.why}` : this.g.hiding), this.beastly(this.me) ? '#ff8a70' : '#c9e07c');
  }
  /** Reacts when the referee moves the match on. */
  follow() {
    const v = this.v, g = this.g, fresh = v.n !== this.seenN, moved = v.p !== this.phase; if (!fresh && !moved && !(this.entered && !this.playing && v.p !== 'idle')) { if (this.playing && this.dead(this.me) && !this.spirit) this.die(v.o === this.me); return; } const was = this.phase; this.seenN = v.n; this.phase = v.p; const mine = v.w.includes(this.me), shifter = v.m === 'imposter' ? this.role === 'shifter' : v.x === this.me;
    if (v.p === 'idle') { if (was !== 'idle' && this.entered) { this.mend(); this.hud.say('BACK TO REGULAR\nA DIFFERENT MONSTER IN EVERY MAP', 4); this.entered = false; this.spirit = false; this.role = ''; g.below.set(false); g.fade.dark = 1; g.fade.to(0, 0.5); g.respawn(g.xr.head, g.xr.headQuat); } this.blocks.clear(); this.sand.reset(); this.tool = ''; g.zone = undefined; return; }
    if (this.sandbox) { if (moved || fresh) { g.zone = undefined; this.hud.say('SANDBOX\nPRESS Y FOR THE MENU. NOTHING HUNTS YOU', 6); } return; } if (!mine) { if (this.entered) { g.below.set(false); this.entered = this.spirit = false; this.role = ''; this.pending = null; g.fade.dark = 1; g.fade.to(0, 0.5); g.respawn(g.xr.head, g.xr.headQuat); g.zone = undefined; this.hud.say('YOU LEFT THE GAME\nBACK TO REGULAR', 4); } return; }
    if (v.p === 'hide' || v.p === 'roles') { this.mend(); this.entered = true; this.spirit = false; this.stamina = 1; this.pending = 'start'; g.chasedBy = false; g.zone = undefined; }
    if (this.party.follow(v)) return; if (v.p === 'hide') { this.hud.say(shifter ? `YOU ARE ${FORM_NAMES[this.formOf(this.me)]}\nTHEY GET 20 SECONDS TO HIDE` : `${this.nameOf(v.x)} IS THE MONSTER\nHIDE! YOU HAVE 20 SECONDS`, 8, shifter ? '#ff7a62' : '#ffd070'); if (shifter) g.fade.to(1, 0.4); }
    if (v.p === 'roles') this.hud.say(shifter ? 'YOU ARE THE SHAPESHIFTER\nPRESS X TO CHANGE SHAPE. CATCH THEM ALONE' : 'YOU ARE A BIRD\nONE OF YOU IS A SHAPESHIFTER. VOTE THEM OUT', 8, shifter ? '#ff7a62' : '#b9e07c');
    if (v.p === 'play') { this.killRest = v.m === 'imposter' ? 15 : 0; if (v.m === 'hunt') { g.fade.to(0, 0.5); this.hud.say(shifter ? 'GO!\n5 MINUTES TO CATCH EVERYONE' : 'IT IS LOOSE\nSURVIVE FOR 5 MINUTES', 4, '#ff7a62'); if (g.sound) g.sound.play('howl', { level: 1 }); } }
    if (v.p === 'meeting') { this.pending = 'circle'; if (g.sound) g.sound.play('strings', { level: 0.7 }); this.hud.say(`${this.nameOf(v.b)} ${v.k === 'body' ? 'FOUND A BODY' : 'CALLED A MEETING'}\nTALK, THEN VOTE`, 4); this.layPoll(); }
    if (v.p === 'verdict') this.hud.say(v.o ? `${this.nameOf(v.o)} WAS VOTED OUT\n${v.r ? 'THEY WERE THE SHAPESHIFTER' : 'THEY WERE NOT THE SHAPESHIFTER'}` : 'NOBODY WAS VOTED OUT\nTHE SHAPESHIFTER IS STILL HERE', 6);
    if (this.dead(this.me) && !this.spirit) this.die(v.o === this.me); if (v.p === 'end') this.finish(shifter);
  }
  /** Counts a finished round for your profile and the weekly quests. */
  played(won) { const g = this.g, t = g.save.data.stats; t.rounds++; if (won) t.wins++; g.quest('round'); g.quest('mode', 1, this.v.m); if (won) g.quest('win'); if (g.sound) g.sound.play(won ? 'victory' : 'loss', { level: 0.8, rate: 1 }); }
  finish(shifter) {
    if (this.party.finish()) return; const g = this.g, v = this.v, won = (v.g === 'monster') === shifter, pay = shifter ? (won ? 200 : 60) : won ? (this.dead(this.me) ? 80 : 150) : 40; g.fade.to(0, 0.4); g.save.earn(pay, 'MATCH'); g.save.write(); this.played(won); this.hud.say(`${v.g === 'monster' ? (v.m === 'imposter' ? 'THE SHAPESHIFTER WINS' : 'THE MONSTER WINS') : 'THE BIRDS WIN'}\n${v.m === 'imposter' ? 'IT WAS ' + this.nameOf(v.x) + '.  ' : ''}+${pay} PEAR COINS`, 9, won ? '#b9e07c' : '#ff7a62');
  }
  die(voted) { const g = this.g; this.spirit = true; g.xr.pulse(0, 1, 600); g.xr.pulse(1, 1, 600); g.fade.dark = 1; g.fade.to(0, 1.2); if (!voted) { g.save.data.stats.caught++; if (g.sound) { if (g.save.data.settings.jumpscare) g.sound.caught(); else g.sound.play('groan', { level: 0.5 }); } this.hud.say('YOU ARE A GHOST\nSQUEEZE TO FLY AND WATCH', 6, '#9fc4ff'); } }

  /** Moves you to where the match needs you, as soon as that area is ready on your headset. */
  arrive() {
    const g = this.g, z = g.world.zones[this.v.z]; g.below.set(this.v.m === 'dark'); if (!z.open) { this.hud.say('LOADING THE MAP...', 1); return; } const s = z.map.spawn, y = z.map.ground ? z.map.ground(s.x, s.z) : 0, list = this.v.w, i = Math.max(list.indexOf(this.me), 0), a = (i / Math.max(list.length, 1)) * 6.28319, circle = this.pending === 'circle'; this.pending = null; if (this.spirit) return;
    let at = null; for (const r of [1.15, 0.8, 0.5, 0]) { const p = g.world.toWorld(z, [s.x + Math.sin(a) * r, y + 0.65, s.z + Math.cos(a) * r]); if (g.world.zoneAt(p) === z && g.world.solid(...p) > 0.3 && g.world.solid(p[0], p[1] - 0.3, p[2]) > 0.22) { at = p; break; } } at = at || g.world.toWorld(z, [s.x, y + 0.65, s.z]); g.body.s.bodyDrop = g.base.move.bodyDrop; this.stand = g.xr.head[1];
    if (this.beastly(this.me)) { const eye = BUILD[this.formOf(this.me)].eye; let up = 0; while (up < eye - 0.55 && g.world.solid(at[0], at[1] + up + 0.33, at[2]) > 0.08) up += 0.05; at[1] += up; g.body.s.bodyDrop += up; } // a monster arrives standing at its full height, not growing up through the floor
    g.body.teleport(at, circle ? z.yaw + a : z.yaw + (s.yaw || 0), g.xr.head); g.body.stuck = false; g.body.clearAt = at; this.away = 0; if (!this.held || circle) { g.fade.dark = 1; g.fade.to(0, 0.5); }
  }
  /** How your body behaves: taller as a monster, tired wings, staying inside the map. */
  manners(dt) {
    const g = this.g, b = g.body, form = this.beastly(this.me) ? this.formOf(this.me) : null; g.mods.form = form; g.mods.match = this.playing; g.mods.free = this.sandbox; g.mods.spirit = (this.spirit && this.playing) || this.isGhost(this.me); if (this.shapes.has(this.me) && !g.mods.allowed) this.become(''); g.avatar.off = !!form; if (g.mods.match && g.mods.open && !g.mods.unlocked) g.mods.open = false;
    b.settle = (this.g.hazards && this.g.hazards.dazed > 0) || (this.playing && !this.spirit && ['hide', 'meeting', 'verdict'].includes(this.v.p)); const y = g.xr.head[1]; this.stand = Math.max(this.stand - dt * 0.04, y); const duck = this.held ? 0 : Math.min(Math.max((this.stand - y - 0.45) / 0.3, 0), 1), low = g.base.move.bodyDrop; b.dropWant = form ? low + (BUILD[form].eye - 0.22 - low) * (1 - duck) : low; // crouch right down to squeeze into small places. Leaning over while you walk on your hands does not count
    const up = b.airTime > 0.25; this.stamina = this.fighting && !this.spirit && v0rush(this.v) ? Math.min(Math.max(this.stamina + (up ? -dt / 7 : dt / 2.5), 0), 1) : 1; const tired = this.stamina <= 0.02 || (this.worn && this.stamina < 0.5); if (tired && !this.worn) { this.hud.say('YOUR WINGS ARE TIRED\nLAND AND REST', 2); } this.worn = tired; b.flight.s.tired = form || g.hazards.sleep > 0 ? 1 : tired ? 0.85 : 0;
    if (this.playing && !this.pending && this.v.p !== 'end') { const z = g.world.zones[this.v.z], p = b.head, out = this.spirit ? !g.world.inside(z, p, 3) || p[1] < -4 || p[1] > 14 : g.world.zoneAt(p) !== z; this.away = out ? this.away + dt : 0; if (this.away > (this.spirit ? 0.3 : 1.2)) { const s = z.map.spawn, q = z.map.ground ? z.map.ground(s.x, s.z) : 0; b.teleport(g.world.toWorld(z, [s.x, q + 0.65, s.z]), z.yaw, g.xr.head); this.away = 0; this.hud.say('STAY IN THE MAP', 2); } }
  }
  /** THE SCARECROW: you cannot move while a bird you could catch is looking at you. */
  pin() {
    this.pinned = false; if (!this.beastly(this.me) || this.formOf(this.me) !== 'scare' || (this.inMatch(this.me) && this.v.p !== 'play')) return; const g = this.g, me = g.pose.head; for (const t of this.targets()) { const o = g.others.get(t.id), k = o && o.look, d = far(me, t.head); if (!k || d > 18 || d < 0.5) continue; if (((me[0] - t.head[0]) * k[0] + (me[1] - t.head[1]) * k[1] + (me[2] - t.head[2]) * k[2]) / d > 0.84 && this.clear(t.head, me)) { this.pinned = true; return; } }
  }
  /** Hold Y for a moment to walk out of a game. */
  walkOut() { const x = this.g.xr, t = x.holding || 0; if (t < 0.1) this.walked = false; if (this.playing && t > 1.6 && !this.walked) { this.walked = true; this.g.mods.open = false; const r = this.regular(); if (this.v.p !== 'idle') this.hud.say(r, 2); } }
  buttons() {
    this.pin(); this.walkOut(); const g = this.g, x = g.xr; let power = x.power, second = x.remove && !this.tool, shift = x.shift; const h = x.hands; // bare hands: hold both fists together for a moment
    if (h[0].mode === 'hand' && h[0].tracked && h[1].tracked && h[0].grip > 0.7 && h[1].grip > 0.7 && far(h[0].pos, h[1].pos) < 0.22) { this.fists = (this.fists || 0) + x.dt; if (this.fists > 0.7 && !this.fistUsed) { this.fistUsed = true; if (this.role === 'shifter') shift = true; else power = true; } if (this.fists > 2 && !this.fistLong) { this.fistLong = true; second = true; } } else { this.fists = 0; this.fistUsed = this.fistLong = false; }
    const free = !this.inMatch(this.me) && this.shapes.get(this.me); if (free) { this.veilRest = Math.max((this.veilRest || 0) - x.dt, 0); if (free.v && (this.veilLeft -= x.dt) <= 0) { free.v = 0; this.tell(); } } if ((!this.fighting || this.spirit) && !free) return; if (shift && this.role === 'shifter') { this.ask({ a: 'shift' }); g.xr.pulse(0, 0.8, 200); g.xr.pulse(1, 0.8, 200); } if (!(power || second) || !this.beastly(this.me)) return; const form = this.formOf(this.me); this.restB = Math.max(this.restB || 0, 0); if (second && SECOND[form]) this.secondPower(form, free); if (!power) return;
    if (form === 'rotten' && this.powerRest <= 0) { this.powerRest = 3.5; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), l = Math.hypot(f.x, f.z) || 1; g.body.velocity = [f.x / l * 4.6, 6.4, f.z / l * 4.6]; g.body.hands.forEach(q => { q.touching = false; }); if (g.sound) g.sound.play('boom', { level: 0.5, rate: 1.3 }); }
    if (TOOL[form] && this.powerRest <= 0) { this.powerRest = TOOL[form]; this.wieldTool(form); }
    if (form === 'hunter' && this.powerRest <= 0) { this.powerRest = 6; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat); g.body.velocity = [f.x * 7, Math.max(f.y * 5, 0) + 2.6, f.z * 7]; g.body.hands.forEach(q => { q.touching = false; }); if (g.sound) g.sound.play('growl', { level: 1.2 }); }
  }
  /** The B button: what the nurse, the fisherman and the Reaper can do besides using their weapon. */
  secondPower(form, free) {
    const g = this.g; if (form === 'reaper') { if (!free) return this.ask({ a: 'hide' }); if (free.v) free.v = 0; else if (this.veilRest <= 0) { free.v = 1; this.veilLeft = 6; this.veilRest = 12; } return this.tell(); } if (this.restB > 0) return;
    if (form === 'matron') { this.restB = 5; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), l = Math.hypot(f.x, f.z) || 1; g.body.velocity = [f.x / l * 9, 1.1, f.z / l * 9]; g.body.hands.forEach(q => { q.touching = false; }); if (g.sound) g.sound.play('scratch', { level: 0.9, rate: 1.2 }); }
    if (form === 'drowned') { this.restB = 14; this.seeking = 4; if (g.sound) g.sound.play('groan', { level: 0.9, rate: 0.7 }); }
  }
  /** Every weapon, as a player. */
  wieldTool(form) {
    if (form === 'mummy' || form === 'doll' || form === 'yeti') { const G = this.g, d = new THREE.Vector3(0, 0, -1).applyQuaternion(G.pose.headQuat), n = Math.hypot(d.x, d.z) || 1, play = (k, o) => G.sound && G.sound.play(k, o); if (form === 'mummy') { this.seeking = 4; play('groan', { level: 1, rate: 0.6 }); return; } G.body.velocity = form === 'doll' ? [d.x * 6.5, Math.max(d.y * 5, 0) + 3, d.z * 6.5] : [d.x / n * 11, 1.2, d.z / n * 11]; G.body.hands.forEach(q => { q.touching = false; }); play(form === 'doll' ? 'tick' : 'growl', { level: 1.2, rate: form === 'doll' ? 1.4 : 0.7 }); G.xr.pulse(0, 1, 150); G.xr.pulse(1, 1, 150); return; }
    const g = this.g, h = g.pose.hands[1], me = g.pose.head, list = this.targets(); if (!h.visible) { this.powerRest = 0.3; return; } const a = toolTip(form, h), f = new THREE.Vector3(0, 0, -1).applyQuaternion(h.quat), n = [f.x, f.y, f.z], ahead = r => a.map((v, i) => v + n[i] * r), low = p => [p[0], p[1] - 0.28, p[2]], e = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), ahead2 = p => ((p[0] - me[0]) * e.x + (p[1] - me[1]) * e.y + (p[2] - me[2]) * e.z) / (far(p, me) || 1), best = (test) => list.filter(t => test(t) && this.clear(me, t.head)).sort((p, q) => far(p.head, me) - far(q.head, me))[0]; let b = ahead(3), t = null, kind = 'slam';
    if (form === 'gunner') { kind = 'shot'; b = ahead(SHOT.far); t = best(q => Math.min(missBy(a, b, q.head), missBy(a, b, low(q.head))) < 0.42); b = g.hazards.happen('shot', { a, b: ahead(2), by: this.me, hurt: false }) || b; g.body.velocity = g.body.velocity.map((v, i) => v - n[i] * 1.6); if (t) { if (t.id === -1) this.hitDoll(form); else this.ask({ a: 'shot', who: t.id }); } }
    if (form === 'matron') { kind = 'jab'; t = best(q => far(q.head, me) < JAB.far && ahead2(q.head) > 0.3); } if (form === 'drowned') { kind = 'hook'; t = best(q => far(q.head, a) < 9 && missBy(a, ahead(9), q.head) < 0.9); b = t ? [...t.head] : ahead(6); }
    if (form === 'reaper') { kind = 'reap'; b = ahead(REAP.far); for (const q of list) if (far(q.head, me) < REAP.far && ahead2(q.head) > 0.35 && this.clear(me, q.head)) { if (q.id === -1) this.hitDoll(form); else this.ask({ a: 'hit', who: q.id }); } }
    if (form === 'spider') { kind = 'web'; t = best(q => far(q.head, a) < 10 && missBy(a, ahead(10), q.head) < 0.9); b = t ? [...t.head] : ahead(8); }
    if (form === 'logger' || form === 'stoker') { const saw = form === 'logger', most = saw ? 3 : 4.9; kind = saw ? 'saw' : 'flame'; b = ahead(saw ? 3 : 6); for (const q of list) if (far(q.head, me) < most && (saw ? ahead2(q.head) > 0.3 : missBy(a, b, low(q.head)) < 0.75) && this.clear(me, q.head)) { if (q.id === -1) this.hitDoll(form); else this.ask({ a: 'hit', who: q.id }); } }
    if (form === 'keeper') { kind = 'bees'; t = list.filter(q => far(q.head, me) < 13).sort((p, q) => far(p.head, me) - far(q.head, me))[0]; b = t ? [...t.head] : ahead(5); g.hazards.chase(t ? t.id : 0); }
    if (form === 'cook') { kind = 'flip'; t = best(q => far(q.head, me) < 2.7); } if (form === 'plumber') { kind = 'plunge'; t = best(q => far(q.head, a) < 10 && missBy(a, ahead(10), q.head) < 0.9); b = t ? [...t.head] : ahead(6); } if (form === 'joiner') g.xr.pulse(1, 1, 200);
    if (kind !== 'shot') { g.hazards.happen(kind, { a, b, who: 9999, by: this.me }); if (t && ['flip', 'jab', 'hook'].includes(kind)) { if (t.id === -1) this.hitDoll(form); else if (kind === 'jab') this.ask({ a: 'hit', who: t.id }); } } g.xr.pulse(1, 1, 120); if (g.net.online) g.net.send({ t: 'fx', k: kind, v: [...a, ...b].map(v => Math.round(v * 100) / 100), who: t && t.id > 0 ? t.id : 9999 });
  }
  /** Your claws, blade or whole body against everybody you can reach. */
  strike() {
    const grips = this.g.xr.hands.map(h => h.grip > 0.5); const swung = this.swing || [0, 0]; if (CLAWED.includes(this.formOf(this.me)) && (grips[0] || grips[1] || Math.max(...swung) < 1.3)) return; /* open claws only cut when you swing them; closed ones grab: see grasp */ if (this.hitWait > 0 || (this.inMatch(this.me) && this.v.m === 'imposter' && this.killRest > 0)) return; const g = this.g, me = g.pose, form = this.formOf(this.me), reach = reachOf(form, me), held = this.hold.by === this.me ? this.hold.who : 0; if (form === 'reaper' && grips[0]) reach.splice(0, reach.length - 5); /* only the blade */ for (const { id, head: p } of this.targets()) {
      if (far(p, me.head) > 4.5) continue; const spots = [[...p, 0.19], [p[0], p[1] - 0.3, p[2], 0.2]]; if (!reach.some(r => spots.some(q => far(r, q) < r[3] + q[3])) || !this.clear(me.head, p)) continue;
      this.hitWait = 0.4; g.xr.pulse(0, 0.9, 120); g.xr.pulse(1, 0.9, 120); if (g.sound) g.sound.play('hard', { at: p, level: 1.2 }); if (id === held) { if (id === -1) this.tearDoll('cut'); else this.ask({ a: 'rip', who: id }); } else if (id === -1) this.hitDoll(form); else this.ask({ a: 'hit', who: id }); if (this.inMatch(this.me) && this.v.m === 'imposter') this.killRest = 15; return; }
  }

  // ---- Grabbing and tearing apart ----
  get gory() { const g = this.g, n = g.net; return g.save.data.settings.gore && !(n.online && n.room.open); } // strangers of any age may be in the public servers: feathers only there
  /** Everybody your monster could reach for: [{ id, head }]. The practice bird is number -1. */
  targets() { const g = this.g, out = []; for (const [id, o] of g.others) if (o.seen && g.below.same(o) && !(o.goneFor > 0) && this.inMatch(id) === this.inMatch(this.me) && !(this.inMatch(id) && this.dead(id)) && !this.beastly(id) && !this.isGhost(id) && !this.party.iced(id)) out.push({ id, head: o.pose.head, pose: o.pose, bird: o.avatar }); if (this.doll && !this.doll.away) out.push({ id: -1, head: this.doll.pose.head, pose: this.doll.pose, bird: this.doll.bird }); return out; }
  /** Squeeze next to a bird to grab it. Grab with the other claw too, then pull them apart. */
  grasp() {
    const g = this.g, form = this.formOf(this.me), now = g.xr.hands.map(h => h.grip > 0.6), fresh = now.map((v, i) => v && !this.squeeze[i]); this.squeeze = now; const mine = this.hold.by === this.me; if (!this.armed || form === 'blind' || g.mods.open) { if (mine) this.release(); return; }
    const c = [0, 1].map(i => (form === 'reaper' && i ? null : this.clawOf(g.pose, i))), hold = (i, t) => { this.grabs[i] = true; this.part[i] = this.placeAt(t, c[i]); this.base[i] = null; this.from = undefined; g.xr.pulse(i, 0.8, 80); this.cry(t.head); };
    if (!mine) { this.grabs = [false, false]; this.part = [null, null]; if (this.inMatch(this.me) && this.v.m === 'imposter' && this.killRest > 0) return; for (const i of [0, 1]) if (fresh[i] && c[i]) for (const t of this.targets()) if (this.placeAt(t, c[i]) && this.clear(g.pose.head, t.head)) { this.first = i; g.xr.pulse(i, 0.8, 80); if (t.id === -1) this.hold = { by: this.me, who: -1 }; else this.ask({ a: 'grab', who: t.id }); return; } return; }
    const t = this.targets().find(q => q.id === this.hold.who); if (!t) return; if (now[this.first] && !this.grabs[0] && !this.grabs[1] && c[this.first]) hold(this.first, t); for (const i of [0, 1]) { if (!now[i] || !c[i]) { this.grabs[i] = false; this.part[i] = null; } else if (!this.grabs[i] && this.placeAt(t, c[i], 0.15)) hold(i, t); }
    t.pose.drop = 0; if (!this.grabs[0] && !this.grabs[1]) return this.release(); const tear = how => { this.from = undefined; this.base = [null, null]; t.pose.drop = 0; if (t.id === -1) this.tearDoll(how); else this.ask({ a: how, who: t.id }); if (this.inMatch(this.me) && this.v.m === 'imposter' && !LIMBS.includes(how)) this.killRest = 15; this.hitWait = 0.6; g.xr.pulse(0, 1, 250); g.xr.pulse(1, 1, 250); }, feel = k => { if (k > 0.15) { g.xr.pulse(0, Math.min(k, 1), 20); g.xr.pulse(1, Math.min(k, 1), 20); } };
    for (const i of [0, 1]) { const arm = LIMBS.indexOf(this.part[i] || ''); if (arm < 0 || !this.grabs[i]) continue; const d = far(c[i], this.shoulderOf(t, arm)); if (this.base[i] === null || d < this.base[i]) this.base[i] = Math.max(d, 0.2); const k = (d - this.base[i]) / YANK; feel(k); if (k >= 1) { this.grabs[i] = false; return tear(LIMBS[arm]); } } // one claw is enough for an arm: take hold of it and yank
    const [p, q] = this.part, both = this.grabs[0] && this.grabs[1] && !LIMBS.includes(p) && !LIMBS.includes(q); if (!both) { this.from = undefined; return; } const d = far(c[0], c[1]), split = p !== q; if (this.from === undefined || d < this.from) this.from = d; const k = (d - this.from) / (GRIP.pull * 1.4); feel(k); if (split) t.pose.drop = Math.min(Math.max(k, 0), 1) * 0.15; if (k >= 1) tear(split ? 'spine' : 'rip');
  }
  /** The middle of a claw, in the world, or null. */
  clawOf(pose, i) { const h = pose.hands[i]; if (!h.visible) return null; const f = new THREE.Vector3(0, 0, -CLAW).applyQuaternion(h.quat); return [h.pos[0] + f.x, h.pos[1] + f.y, h.pos[2] + f.z]; }
  shoulderOf(t, arm) { const v = new THREE.Vector3(arm ? 0.185 : -0.185, -0.245, 0.01).applyQuaternion(t.bird.body.quaternion); return [t.head[0] + v.x, t.head[1] + v.y, t.head[2] + v.z]; }
  /** Which part of a bird is at this place: 'head', 'torso', 'arm0', 'arm1', or null if it is out of reach. */
  placeAt(t, c, more = 0) {
    let best = null, near = 1; const test = (name, p, r) => { const d = far(c, p) / (r + more); if (d < near) { near = d; best = name; } }; test('head', [t.head[0], t.head[1] + 0.03, t.head[2]], 0.42); test('torso', [t.head[0], t.head[1] - 0.34, t.head[2]], 0.42);
    t.pose.hands.forEach((h, i) => { if (!h.visible) return; const s = this.shoulderOf(t, i); test(LIMBS[i], h.pos, 0.34); test(LIMBS[i], s.map((v, a) => v + (h.pos[a] - v) * 0.6), 0.3); }); return best;
  }
  poseOf(id) { return id === this.me ? this.g.pose : id === -1 ? this.doll && this.doll.pose : this.g.others.get(id)?.pose; }
  /** A held arm stays in the claw that holds it, on everybody's headset. */
  drag() {
    const who = this.hold.who, o = who > 0 && this.g.others.get(who); for (const [id, q] of this.g.others) if (q.tug && id !== who) q.tug = null; if (!who) { this.tugs = [null, null]; this.dragged = null; return; } const by = this.poseOf(this.hold.by), pose = this.poseOf(who), bird = who === -1 ? this.doll.bird : this.birdOf(who); if (!by || !pose || !bird) return;
    const t = { head: pose.head, pose, bird }; if (!this.dragged) this.dragged = [null, null]; this.tugs = [null, null]; for (const i of [0, 1]) { const c = this.clawOf(by, i); if (!c || by.hands[i].grip < 0.5) { this.dragged[i] = null; continue; } if (!this.dragged[i]) this.dragged[i] = this.placeAt(t, c, 0.1); const k = LIMBS.indexOf(this.dragged[i] || ''); if (k >= 0) this.tugs[k] = c; } if (o) o.tug = this.tugs;
  }
  tugOf(id, i) { return this.hold.who === id && id ? this.tugs[i] : null; }
  /** What keeps a torn-off piece in somebody's claw: gives its place while that claw stays shut. */
  clutch(by, at) { const pose = this.poseOf(by); if (!pose) return null; let i = -1, near = 1.6; for (const k of [0, 1]) { const c = this.clawOf(pose, k); if (c && pose.hands[k].grip > 0.5 && far(c, at) < near) { near = far(c, at); i = k; } } return i < 0 ? null : () => { const q = this.poseOf(by), c = q && q.hands[i].grip > 0.45 && this.beastly(by) && this.clawOf(q, i); return c ? { pos: c, quat: q.hands[i].quat } : null; }; }

  // ---- Wounds ----
  /** The damage on one bird. -1 is the practice bird. */
  hurtOf(id) { const a = id === -1 ? this.doll && this.doll.bird : this.birdOf(id); if (!a) return null; let d = this.damage.get(id); if (!d || d.a !== a) { d = new Damage(a, this.gore.wet, this.gore.shapes.arm); this.damage.set(id, d); } return d; }
  /** Has this wing of yours been torn off? */
  armless(i) { const d = this.damage.get(this.me); return !!d && d.lost[i] && !this.spirit && !this.beastly(this.me); }
  get maimed() { return this.armless(0) || this.armless(1); }
  tellLimbs() { const d = this.damage.get(this.me), n = this.g.net; if (d && n.online && (d.lost[0] || d.lost[1])) n.send({ t: 'limb', v: (d.lost[0] ? 1 : 0) + (d.lost[1] ? 2 : 0) }); }
  /** You are whole again. */
  mend() { const d = this.damage.get(this.me); if (!d) return; const was = d.lost[0] || d.lost[1]; d.clear(); this.lostFor = 0; if (was && this.g.net.online) this.g.net.send({ t: 'limb', v: 0 }); return was; }
  heal(dt) {
    const g = this.g, h = g.body.head; if (this.maimed) { this.lostFor += dt; if (!this.playing && !g.zone && this.lostFor > 15 && Math.hypot(h[0], h[2]) < 6.5 && this.mend()) { this.hud.say('YOUR ARM GREW BACK\nYOU CAN FLY AGAIN', 3.5, '#b9e07c'); this.gore.plume([h[0], h[1] - 0.25, h[2]], 14, g.avatar.geo); if (g.sound) g.sound.play('bones', { level: 0.8, rate: 1.5 }); } } else if (this.spirit || this.beastly(this.me)) this.mend();
    this.drag(); for (const [id, d] of this.damage) { const o = g.others.get(id); d.update(dt, this.gory && !(o && !o.group.visible)); }
  }
  /** One bird punching another. It looks terrible and does nothing at all. */
  punch(dt) {
    const g = this.g; this.fist = this.fist.map(v => v - dt); if (this.beastly(this.me) || this.spirit || this.held || g.mods.open) return; for (const i of [0, 1]) { const h = g.pose.hands[i]; if (!h.visible || h.touching || this.fist[i] > 0 || this.swing[i] < 1.9) continue; for (const t of this.targets()) {
      if (far(t.head, g.pose.head) > 1.8) continue; let part = null, near = 1; const test = (n, p, r) => { const d = far(h.pos, p) / r; if (d < near) { near = d; part = n; } }; test('head', [t.head[0], t.head[1] + 0.02, t.head[2]], 0.24); test('torso', [t.head[0], t.head[1] - 0.33, t.head[2]], 0.33); t.pose.hands.forEach((q, k) => { if (q.visible) { const s = this.shoulderOf(t, k); test(LIMBS[k], s.map((v, a) => v + (q.pos[a] - v) * 0.65), 0.15); } }); if (!part) continue;
      this.fist[i] = 0.4; g.xr.pulse(i, 1, 90); const at = h.pos.map(v => Math.round(v * 100) / 100); this.punched(this.me, t.id, part, at); if (t.id > 0 && g.net.online) g.net.send({ t: 'punch', who: t.id, p: PLACES.indexOf(part), at }); break; } }
  }
  punched(by, who, part, at) {
    const g = this.g, p = this.poseOf(who), b = this.poseOf(by), d = this.hurtOf(who); if (!p || !d || far(p.head, at) > 1.6 || this.beastly(who) || this.hides(who)) return; if (who === this.me) { g.xr.pulse(0, 0.8, 120); g.xr.pulse(1, 0.8, 120); } const from = b ? p.head.map((v, i) => b.head[i] - v) : [0, 0, 1], l = Math.hypot(...from) || 1, dir = from.map(v => v / l); if (g.sound) { g.sound.play('hard', { at, level: 1.3, rate: 0.8 }); if (this.gory) { g.sound.play('squish', { at, level: 1.6 }); g.sound.play('bones', { at, level: 1, rate: 1.3 }); } }
    this.gore.plume(at, 6, d.a.geo); d.gasp = 0.5; if (!this.gory) return; d.open(part, at); this.gore.spray(at, dir, 34, 2.6, 0.6); this.gore.pool([p.head[0], p.head[1] - 0.3, p.head[2]], 0.12 + Math.random() * 0.12); if (part === 'torso') this.gore.pump(() => (d.a.body.visible ? [[d.a.body.position.x, d.a.body.position.y - 0.4, d.a.body.position.z], [dir[0] * 0.3, -0.4, dir[2] * 0.3]] : null), 2.5, 0.3);
  }
  release() { this.from = undefined; this.grabs = [false, false]; if (this.hold.who === -1) this.hold = { by: 0, who: 0 }; else if (!this.dropping) { this.dropping = true; this.ask({ a: 'drop' }); setTimeout(() => { this.dropping = false; }, 300); } }
  /** Blood you leave behind: a trail while you are hurt, and prints of your wings after you have put them in some. */
  bleeding(dt) {
    const g = this.g, b = g.body, was = this.planted || (this.planted = [false, false]); if (!this.gory || this.spirit || this.beastly(this.me)) return; if (g.hazards && g.hazards.wounds.left > 0 || this.maimed) this.gore.trail([b.head[0], b.head[1] - 0.3, b.head[2]], dt);
    b.hands.forEach((h, i) => { if (h.touching && !was[i]) this.gore.tread('wing' + i, [...h.pos], Math.atan2(b.head[0] - h.pos[0], b.head[2] - h.pos[2]), 0.8); was[i] = h.touching; });
  }
  cry(at) { if (this.g.sound) { this.g.sound.play('cloth', { at: [...at], level: 1.2 }); this.g.sound.play('hurt', { at: [...at], level: 0.8, rate: 1.7 }); } }
  /** Something has hold of you. Shake your arms to get away. Also counts down being torn apart. */
  caught(dt) {
    const g = this.g, mine = this.hold.who === this.me; if (mine && !this.wasHeld) { this.hud.say('IT HAS YOU!\nSHAKE YOUR ARMS TO BREAK FREE', 3.5, '#ff7a62'); g.xr.pulse(0, 1, 400); g.xr.pulse(1, 1, 400); this.cry(g.body.head); this.arm = [{}, {}]; } if (!mine && this.wasHeld && !this.falling && !this.spirit) this.hud.say('YOU BROKE FREE\nRUN!', 2, '#b9e07c'); this.wasHeld = mine;
    if (mine) g.xr.hands.forEach((h, i) => { const a = this.arm[i]; if (!h.tracked) { a.at = null; return; } const v = a.at ? far(h.pos, a.at) / Math.max(g.xr.dt || dt, 0.004) : 0; a.at = [...h.pos]; if (v > 1.5) a.fast = true; else if (v < 0.7 && a.fast) { a.fast = false; g.xr.pulse(i, 0.5, 40); this.ask({ a: 'shake' }); } });
    for (const o of g.others.values()) if (o.goneFor > 0) o.goneFor -= dt; if (this.falling > 0 && (this.falling -= dt) <= 0) { this.falling = 0; g.respawn(g.xr.head, g.xr.headQuat); g.zone = null; g.game = null; g.fade.to(0, 1.2); }
  }
  /** A monster hurt somebody outside a match. */
  sting(id) { const g = this.g; if (id === this.me) { g.xr.pulse(0, 1, 300); g.xr.pulse(1, 1, 300); this.hud.say('YOU ARE HURT\nONE MORE AND YOU ARE TORN APART', 3, '#ff7a62'); } const p = this.headOf(id); if (!p) return; if (g.sound) g.sound.play('hurt', { at: [...p], level: 1.2, rate: 1.4 }); const a = this.birdOf(id); if (a) { if (this.gory) this.gore.spray([p[0], p[1] - 0.25, p[2]], [0, 0.4, 0], 22, 2.2, 0.8); this.gore.plume([p[0], p[1] - 0.25, p[2]], 8, a.geo); } }
  birdOf(id) { const g = this.g; return id === this.me ? g.avatar : g.others.get(id)?.avatar; }
  /** The host says somebody was torn apart. */
  torn(e) {
    const g = this.g, a = this.birdOf(e.who), self = e.who === this.me, o = g.others.get(e.who), at = this.headOf(e.who) && far(this.headOf(e.who), e.at) < 2 ? [...this.headOf(e.who)] : e.at; if (!a) return; const match = this.inMatch(e.who), limb = LIMBS.indexOf(e.how), yaw = a.bodyYaw; if (limb >= 0) return this.armOff(e, a, at, yaw, limb); const d = this.damage.get(e.who), lost = d ? [...d.lost] : undefined; this.gore.tear(a, at, yaw, e.dir, e.how, this.gory, match && this.v.m === 'imposter', { lost, hold: e.how === 'spine' ? this.clutch(e.by, at) : null }); if (self) this.mend(); else if (d) d.clear(); if (this.hold.who === e.who) this.hold = { by: 0, who: 0 }; if (e.by === this.me) { g.xr.pulse(0, 1, 250); g.xr.pulse(1, 1, 250); }
    if (match) return; if (o) o.goneFor = 2.4; if (self && !this.falling) { this.falling = 1.7; g.save.data.stats.caught++; g.xr.pulse(0, 1, 700); g.xr.pulse(1, 1, 700); g.fade.to(1, 0.18); if (g.sound) { if (g.save.data.settings.jumpscare) g.sound.caught(); else g.sound.play('groan', { level: 0.5 }); } this.hud.say('YOU WERE TORN APART', 3, '#ff7a62'); }
  }

  /** An arm comes off. The bird lives on, but it will not fly again until it has grown back. */
  armOff(e, a, at, yaw, limb) {
    const g = this.g, self = e.who === this.me, d = this.hurtOf(e.who); this.gore.arm(a, at, yaw, limb, this.gory, this.clutch(e.by, at)); if (d) { d.lost[limb] = true; if (this.gory) this.gore.pump(() => (d.lost[limb] && d.a.body.visible ? d.spout(limb) : null), 7, 1); } if (this.hold.who === e.who) this.hold = { by: 0, who: 0 }; if (e.by === this.me) { g.xr.pulse(0, 1, 250); g.xr.pulse(1, 1, 250); }
    if (self) { this.lostFor = 0; this.wasHeld = false; g.xr.pulse(limb, 1, 900); g.hazards.grace = Math.max(g.hazards.grace, 1); this.hud.say(`IT TORE YOUR ${limb ? 'RIGHT' : 'LEFT'} ARM OFF\n${this.playing ? 'YOU CANNOT FLY. CRAWL!' : 'NO FLYING UNTIL YOU ARE BACK IN THE LOBBY'}`, 5, '#ff7a62'); }
  }

  // ---- Owners: being a monster outside a match ----
  /** form = 'hunter', 'blind', 'reaper', or '' to be a bird again. */
  become(form) { if (form) this.shapes.set(this.me, { f: form, v: 0 }); else this.shapes.delete(this.me); this.release(); this.powerRest = 0; this.veilRest = 0; this.tell(true); }
  /** Lets everybody in the room know which shape you are in. */
  tell(always = false) { const n = this.g.net, s = this.shapes.get(this.me); if (n.online && (s || always)) n.send({ t: 'morph', f: s ? s.f : 'hunter', on: s ? 1 : 0, v: s ? s.v : 0 }); }

  // ---- The practice bird: only on your own headset ----
  dummy() {
    const g = this.g; if (this.doll) { this.damage.delete(-1); g.scene.remove(this.doll.group); this.doll = null; if (this.hold.who === -1) this.hold = { by: 0, who: 0 }; return 'IT IS GONE'; } const h = g.body.head, f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), l = Math.hypot(f.x, f.z) || 1; let r = 1.6; while (r > 0.5 && (g.solidAll(h[0] + f.x / l * r, h[1], h[2] + f.z / l * r) < 0.3 || !this.clear(h, [h[0] + f.x / l * r, h[1], h[2] + f.z / l * r]))) r -= 0.15; const x = h[0] + f.x / l * r, z = h[2] + f.z / l * r, group = new THREE.Group(); g.scene.add(group); const bird = new Avatar(group, g.lamp, { other: true }); bird.dress({ c: [8, 5, 1], w: { head: 'leaf' } });
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(f.x, f.z)); bird.bodyYaw = Math.atan2(f.x, f.z); this.doll = { group, bird, hurt: 0, away: 0, guard: 0, t: 0, pose: { head: [x, this.floor(x, h[1], z) + 0.62, z], headQuat: quat, velocity: [0, 0, 0], glide: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion().copy(quat), grip: 0.1, visible: true, touching: false, normal: [0, 1, 0] })) } }; return 'ONLY YOU CAN SEE IT';
  }
  dollUpdate(dt) {
    const d = this.doll; if (!d) return; d.t += dt; d.guard -= dt; if (d.away > 0 && (d.away -= dt) <= 0) { d.away = 0; d.hurt = 0; const q = this.damage.get(-1); if (q) q.clear(); } d.group.visible = !d.away && far(d.pose.head, this.g.body.head) < 30; if (!d.group.visible) return; const held = this.hold.who === -1, yaw = d.bird.bodyYaw, c = Math.cos(yaw), s = Math.sin(yaw), w = held ? Math.sin(d.t * 26) * 0.12 : Math.sin(d.t * 1.6) * 0.012; d.pose.mouth = held ? 0.6 + 0.4 * Math.sin(d.t * 22) : Math.max(0, Math.sin(d.t * 9) * Math.sin(d.t * 2.3)) * (Math.sin(d.t * 0.7) > 0.3 ? 0.9 : 0); /* it mutters to itself */ const lost = (this.damage.get(-1) || { lost: [] }).lost; d.pose.hands.forEach((h, i) => { h.visible = !lost[i]; const x = (i ? 1 : -1) * 0.3, y = -0.45 + w * (i ? 1 : -1), z = -0.14 + (held ? Math.cos(d.t * 21) * 0.1 : 0); h.pos = [d.pose.head[0] + x * c + z * s, d.pose.head[1] + y, d.pose.head[2] - x * s + z * c]; const t = this.tugOf(-1, i); if (t) h.pos = [...t]; }); d.bird.update(dt, d.pose);
  }
  hitDoll(form) { const d = this.doll; if (d.guard > 0) return; d.guard = 1; if (form === 'blind' || ++d.hurt > 1) return this.tearDoll('cut'); const p = d.pose.head, at = [p[0], p[1] - 0.25, p[2]]; this.gore.plume(at, 8, d.bird.geo); if (this.gory) this.gore.spray(at, [0, 0.4, 0], 22, 2.2, 0.8); this.cry(at); }
  tearDoll(how) { const limb = LIMBS.indexOf(how), q = this.hurtOf(-1); if (limb >= 0 && !q.lost[1 - limb]) return this.armOff({ who: -1, by: this.me }, this.doll.bird, [...this.doll.pose.head], this.doll.bird.bodyYaw, limb); if (limb >= 0) how = 'rip'; const d = this.doll, a = this.g.body.head, b = d.pose.head, l = far(a, b) || 1; if (this.hold.who === -1) this.hold = { by: 0, who: 0 }; this.grabs = [false, false]; this.gore.tear(d.bird, [...b], d.bird.bodyYaw, b.map((v, i) => (v - a[i]) / l), how, this.gory, false, { lost: [...q.lost], hold: how === 'spine' ? this.clutch(this.me, b) : null }); q.clear(); d.away = 4; }

  clear(a, b) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d) || 1; for (let t = 0.15; t < l - 0.2; t += 0.14) if (this.g.solidAll(a[0] + d[0] / l * t, a[1] + d[1] / l * t, a[2] + d[2] / l * t) < 0.01) return false; return true; }

  // ---- What you see ----
  /** Everyone in monster shape, you included, and the bodies of the fallen. */
  bodies(dt) {
    const g = this.g, v = this.v, ids = new Set([this.me, ...g.others.keys()].filter(i => this.beastly(i))); for (const [id, b] of this.beasts) if (!ids.has(id) || b.form !== this.formOf(id)) { b.beast.remove(); this.beasts.delete(id); }
    for (const id of ids) { const self = id === this.me, o = g.others.get(id), pose = self ? g.pose : o && o.seen ? o.pose : null; if (!pose) continue; let b = this.beasts.get(id); if (!b) { const form = this.formOf(id); b = { form, beast: makeBeast(g.scene, form), fade: 1, step: 0 }; this.beasts.set(id, b); if (g.sound && v.p !== 'hide') g.sound.play('bones', { at: [...pose.head], level: 1.6 }); } const veil = this.veiled(id), want = veil ? (self || this.spirit ? 0.25 : 0) : 1; b.fade += (want - b.fade) * (1 - Math.exp(-7 * dt)); b.beast.update(dt, pose, { self, fade: b.fade, ground: (x, y, z) => this.floor(x, y, z) });
      if (!self && g.sound && (b.step -= dt) <= 0 && Math.hypot(...pose.velocity) > 0.5) { b.step = 0.55; g.sound.play(veil ? 'whisper' : 'claw', { at: [...pose.head], level: veil ? 0.35 : 0.8, rate: 0.8 }); } }
    for (const id of [...this.corpses.keys()]) if (!v.l.some(b => b[0] === id)) { g.scene.remove(this.corpses.get(id).group); this.corpses.delete(id); }
    for (const [id, x, y, z] of v.l) { let c = this.corpses.get(id); if (!c) { const group = new THREE.Group(), a = new Avatar(group, g.lamp, { other: true }); g.scene.add(group); a.dress(id === this.me ? g.save.look : g.net.players.get(id)?.look || { c: [4, 6, 2], w: { head: 'leaf' } }); c = { group, a, at: [x, this.floor(x, y, z) + 0.2, z] }; group.position.set(...c.at); group.rotation.set(-1.45, id * 1.7, 0); if (this.gory) { a.update(0.05, { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], glide: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: false, normal: [0, 1, 0] })) }); g.scene.remove(group); c.group = this.gore.pile(a, [x, c.at[1] - 0.2, z], id); g.scene.add(c.group); this.corpses.set(id, c); continue; } const hand = s => ({ pos: [s * 0.42, -0.35, 0.02], quat: new THREE.Quaternion(), grip: 0.2, visible: true, touching: false, normal: [0, 1, 0] }); for (let i = 0; i < 20; i++) a.update(0.05, { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], glide: 0, hands: [hand(-1), hand(1)] }); this.corpses.set(id, c); }
      if (this.fighting && !this.spirit && v.s !== this.me && far(g.body.head, c.at) < 1.3) { this.near = id; g.pose.hands.forEach((h, i) => { if (h.visible && g.xr.hands[i].grip > 0.6 && far(h.pos, c.at) < 0.6 && this.hitWait <= 0) { this.hitWait = 1; this.ask({ a: 'body', who: id }); } }); } else if (this.near === id) this.near = 0; } if (!v.l.length) this.near = 0;
  }
  floor(x, y, z) { let q = y; for (let i = 0; i < 40; i++) { const d = this.g.solidAll(x, q, z); if (d < 0.015 || q < y - 3) break; q -= Math.max(d * 0.9, 0.015); } return q; }
  /** Should I see this other player's bird? Ghosts are only visible to ghosts. */
  hides(id) { const o = this.g.others.get(id); return (this.playing && this.dead(id) && !this.spirit) || this.beastly(id) || this.isGhost(id) || (o && o.goneFor > 0); }

  panels(dt) {
    const g = this.g, v = this.v, z = g.world.zones[v.z], open = this.playing && v.p === 'meeting' && !this.pending, tip = i => (g.tips[i].visible ? [g.tips[i].position.x, g.tips[i].position.y, g.tips[i].position.z] : null), click = h => { g.xr.pulse(h, 0.5, 25); if (g.sound) g.sound.play('soft', { level: 0.5, rate: 2.2 }); };
    if (open && !this.poll.mesh.visible) { const h = g.body.head, a = g.body.yaw + Math.atan2(-1, 0) * 0, f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat), l = Math.hypot(f.x, f.z) || 1, d = [f.x / l, 0, f.z / l]; void a; this.place(this.poll, [h[0] + d[0] * 0.48, h[1] - 0.12, h[2] + d[2] * 0.48], d, 0.35); this.poll.was = [null, null]; } this.poll.mesh.visible = open;
    if (open) { const key = v.c.join() + Math.ceil(v.t); if (key !== this.pollKey) { this.pollKey = key; this.poll.paint(); } this.poll.update(dt); for (const p of this.poll.touch([tip(0), tip(1)])) { click(p.hand); if (!this.spirit && !v.c.includes(this.me)) { this.ask({ a: 'vote', who: p.id === 'skip' ? 0 : +p.id.slice(1) }); this.chose = p.id; this.poll.paint(); } } }
    const out = this.playing && ['hide', 'play'].includes(v.p) && !this.pending && !(v.p === 'hide' && v.x === this.me); if (out && !this.door.mesh.visible) { const s = z.map.spawn, y = z.map.ground ? z.map.ground(s.x, s.z) : 0; for (const [a, b] of [[-1.15, 0.1], [1.15, 0.1], [0, 1.1], [-0.8, 0.8], [0.8, 0.8]]) { const p = g.world.toWorld(z, [s.x + a, y + 0.62, s.z + b]), l = Math.hypot(a, b), d = g.world.turnWorld(z, [a / l, 0, b / l]); this.place(this.door, p, d, 0.25); if (g.world.solid(...p) > 0.22) break; } } this.door.mesh.visible = out;
    if (out) { if (this.sureT > 0 && (this.sureT -= dt) <= 0) this.door.paint(); this.door.update(dt); for (const p of this.door.touch([tip(0), tip(1)])) { click(p.hand); if (this.sureT > 0) { this.sureT = 0; this.regular(); } else this.sureT = 3; this.door.paint(); } }
    const ring = this.fighting && v.m === 'imposter'; if (ring && !this.bell.mesh.visible) { const s = z.map.spawn, y = z.map.ground ? z.map.ground(s.x, s.z) : 0, p = g.world.toWorld(z, [s.x, y + 0.62, s.z - 0.9]), d = g.world.turnWorld(z, [0, 0, -1]); this.place(this.bell, p, d, 0.25); } this.bell.mesh.visible = ring; if (ring) { this.bell.update(dt); for (const p of this.bell.touch(this.spirit || v.s === this.me ? [null, null] : [tip(0), tip(1)])) { click(p.hand); if (this.rang === v.n) this.hud.say('YOU ALREADY CALLED ONE', 2); else { this.rang = v.n; this.ask({ a: 'bell' }); } } }
  }
  /** Is a panel close enough that your wing tips should be pressing things? */
  get wantTips() { return this.poll.mesh.visible || (this.door.mesh.visible && far(this.g.body.head, this.door.at) < 1.6) || (this.bell.mesh.visible && far(this.g.body.head, this.bell.at) < 1.6); }
  place(board, at, d, tilt) { const c = Math.cos(tilt), s = Math.sin(tilt); board.place(at, [-d[2], 0, d[0]], [d[0] * s, c, d[2] * s], [-d[0] * c, s, -d[2] * c]); }
  layPoll() { const B = this.poll, v = this.v; B.buttons = []; this.chose = ''; v.w.filter(i => !this.dead(i)).forEach((id, i) => B.button('p' + id, 0.02 + (i % 2) * 0.285, 0.1 + Math.floor(i / 2) * 0.088, 0.275, 0.078, this.nameOf(id) + (id === this.me ? ' (YOU)' : ''))); B.button('skip', 0.16, 0.465, 0.28, 0.075, 'SKIP', '#5b4a20'); B.paint(); }
  drawPoll(c, k) { const v = this.v, B = this.poll; c.fillStyle = '#141b1c'; c.fillRect(0, 0, B.canvas.width, B.canvas.height); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd070'; c.font = `800 ${0.036 * k}px ui-rounded, system-ui, sans-serif`; c.fillText(this.spirit ? 'GHOSTS CANNOT VOTE' : v.c.includes(this.me) ? 'VOTE SENT' : 'WHO IS THE SHAPESHIFTER?', 0.3 * k, 0.045 * k, 0.56 * k); for (const b of B.buttons) { b.colour = this.chose === b.id ? '#3f7a2c' : b.id === 'skip' ? '#5b4a20' : v.c.includes(+b.id.slice(1)) ? '#35505a' : '#29424a'; B.drawButton(c, k, b, 0.027); } c.fillStyle = '#cfe0b0'; c.font = `700 ${0.024 * k}px ui-rounded, system-ui, sans-serif`; c.fillText(`${Math.ceil(v.t)} SECONDS    ${v.c.length} VOTED`, 0.3 * k, 0.445 * k); }

  /** The Blind One sees sound: every noisy player sends out a ring. */
  listen(dt) {
    const g = this.g; this.seeking = Math.max((this.seeking || 0) - dt, 0); const lured = this.seeking > 0 && this.beastly(this.me); /* the Drowned One's light shows him everybody for a moment */ if (this.blindNow || lured) for (const id of this.g.others.keys()) { const o = g.others.get(id); if (!o || !o.seen || this.dead(id) || id === this.me) continue; o.ping = (o.ping || 0) - dt; if (o.ping <= 0 && (lured || o.loud > 0.1 || g.voice.talking(id))) { o.ping = 0.45; this.pulses.push({ at: [...o.pose.head], t: 0, big: Math.min(0.5 + o.loud, 1) }); } } else this.pulses.length = 0;
    this.pulses = this.pulses.filter(p => (p.t += dt) < 1.3).slice(-10); this.rings.forEach((r, i) => { const p = this.pulses[i]; r.visible = !!p; if (p) { r.position.set(...p.at); r.scale.setScalar((0.25 + p.t * 1.5) * p.big * Math.max(1, far(p.at, g.body.head) * 0.12)); r.material.opacity = 0.9 * (1 - p.t / 1.3); } });
  }
  /** The Blind One's darkness. */
  air(a) { this.sand.air(a); if (this.haunt) a.ambient *= this.haunt.soft; if (this.blindNow) { a.fog = 0.85; a.ambient = 1.6; a.outside = 0; } return a; }

  /** What your claws are about to do. */
  advice() { const [p, q] = this.part, arm = LIMBS.includes(p) || LIMBS.includes(q); return arm ? 'YANK TO TEAR THE ARM OFF' : p && q ? (p === q ? 'PULL APART' : 'PULL THE HEAD OFF') : 'GRAB HEAD AND BODY, OR AN ARM'; }
  /** Which buttons do what, or how long until they work again. */
  keys(f) { const b = f === 'reaper' ? (this.inMatch(this.me) ? 0 : this.veilRest) : this.restB; return (this.powerRest > 0 ? `${POWERS[f]} IN ${Math.ceil(this.powerRest)}` : `A: ${POWERS[f]}`) + (SECOND[f] ? (b > 0 ? `   ${SECOND[f]} IN ${Math.ceil(b)}` : `   B: ${SECOND[f]}`) : '   SQUEEZE TO GRAB'); }
  status() {
    const v = this.v, g = this.g, extra = this.party.status(); if (extra) return extra; if (this.playing && g.xr.holding > 0.35) return 'KEEP HOLDING Y TO LEAVE THE GAME'; if (this.pinned) return 'A BIRD IS LOOKING. YOU CANNOT MOVE'; const mine = !this.inMatch(this.me) && this.shapes.get(this.me); if (this.isGhost(this.me) && !this.tool) return 'GHOST: NOBODY SEES YOU'; if (mine && !this.tool) return this.hold.by === this.me ? (mine.f === 'reaper' ? 'NOW SWING THE SCYTHE' : this.advice()) : mine.v ? 'INVISIBLE' : TOOL[mine.f] ? this.keys(mine.f) : mine.f === 'scare' ? 'MOVE WHEN NOBODY LOOKS. SQUEEZE TO GRAB' : mine.f === 'hunter' || mine.f === 'rotten' ? (this.powerRest > 0 ? `${mine.f === 'rotten' ? 'BOUNCE' : 'LEAP'} IN ${Math.ceil(this.powerRest)}` : `SQUEEZE TO GRAB   A: ${mine.f === 'rotten' ? 'BOUNCE' : 'LEAP'}`) : 'FOLLOW THE RINGS. TOUCH THEM'; if (!this.playing) return this.sandbox && this.tool ? `BUILDING: ${SHAPES[this.tool].name}   ${this.blocks.size} OF 120` : ''; const left = this.v.w.filter(i => !this.dead(i) && i !== v.x).length, c = clock(v.t); if (v.p === 'hide') return v.x === this.me ? `RELEASED IN ${Math.ceil(v.t)}` : `HIDE!  ${Math.ceil(v.t)}`; if (v.p !== 'play') return ''; if (this.spirit) return `GHOST   ${c}`;
    if (this.hold.by === this.me) return this.advice(); const form = this.formOf(this.me), power = form === 'reaper' && v.v ? 'INVISIBLE' : SECOND[form] ? this.keys(form) : form === 'scare' ? 'MOVE UNSEEN' : POWERS[form] ? (this.powerRest > 0 ? `${POWERS[form]} IN ${Math.ceil(this.powerRest)}` : `A: ${POWERS[form]}`) : 'FOLLOW THE RINGS'; if (v.m === 'hunt') return v.x === this.me ? `${c}   ${left} LEFT   ${power}` : `${c}   ${left} ALIVE   ${'♥'.repeat(v.h[this.me] || 0)}`;
    if (this.near) return 'SQUEEZE THE BODY TO REPORT IT'; return this.role === 'shifter' ? `${c}   X: ${v.s ? 'CHANGE BACK' : 'CHANGE SHAPE'}   ${this.killRest > 0 ? 'CATCH IN ' + Math.ceil(this.killRest) : v.s ? power : 'READY'}` : `${c}   FIND THE SHAPESHIFTER`; void g;
  }

  // ---- Sandbox building ----
  setUpBlocks() {
    const shape = {}, geo = s => { const key = s.d ? s.name : s.ball ? 'ball' : s.half.join(); if (shape[key]) return shape[key]; const g = s.d ? toGeometry(paint(sculpt(s.d, { min: s.half.map(v => -v - s.cell * 1.5), max: s.half.map(v => v + s.cell * 1.5) }, s.cell), s.c)) : s.ball ? new THREE.SphereGeometry(s.ball, 24, 16) : new THREE.BoxGeometry(...s.half.map(v => v * 2)); return (shape[key] = g); }; this.geo = geo;
    this.blocks.draw = (b, s, q) => { const c = [Math.floor(q[6] / 100) % 10, Math.floor(q[6] / 10) % 10, q[6] % 10].map(v => Math.pow(v / 9, 2.2) * 0.8 + 0.02), m = new THREE.Mesh(geo(s), s.d ? this.stuff || (this.stuff = actorMaterial(this.g.lamp, { roughness: 0.75 })) : s.glow ? new THREE.MeshBasicMaterial({ color: 0xffd28a }) : new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...c), roughness: 0.7, emissive: new THREE.Color().setRGB(...c.map(v => v * 0.14)) })); this.turn(m, b.p, q[5], s); m.castShadow = m.receiveShadow = !s.glow; this.blockGroup.add(m); return m; }; this.blocks.erase = m => { this.blockGroup.remove(m); if (m.material !== this.stuff) m.material.dispose && m.material.dispose(); };
    this.preview = {}; for (const k in SHAPES) { const m = new THREE.Mesh(SHAPES[k].d ? new THREE.BufferGeometry() : geo(SHAPES[k]), new THREE.MeshBasicMaterial({ color: 0x9be35a, transparent: true, opacity: 0.35, depthWrite: false })); m.visible = false; this.g.scene.add(m); this.preview[k] = m; }
  }
  turn(m, p, yaw, s) { m.position.set(...p); m.rotation.order = 'YXZ'; m.rotation.set(s.pitch || 0, yaw, 0); }
  build() {
    const g = this.g, x = g.xr, H = x.lefty ? 0 : 1, h = g.pose.hands[H]; for (const k in this.preview) this.preview[k].visible = false; if (!this.sandbox || !this.tool || g.mods.open || !h.visible) { this.held1 = true; return; } const s = SHAPES[this.tool], f = new THREE.Vector3(0, 0, -1).applyQuaternion(h.quat), d = 0.35 + Math.max(...s.half), p = [h.pos[0] + f.x * d, h.pos[1] + f.y * d, h.pos[2] + f.z * d].map(v => Math.round(v * 20) / 20), yaw = Math.round(Math.atan2(-f.x, -f.z) / 0.2618) * 0.2618, m = this.preview[this.tool]; if (s.d && !m.made) { m.made = true; m.geometry = this.geo(s); } if (s.falls) p[1] = this.sand.floor(p, s.half, 1.6, yaw); m.visible = true; this.turn(m, p, yaw, s);
    const press = x.hands[H].mode === 'hand' ? x.hands[H].grip > 0.75 : x.trigger > 0.6; if (press && !this.held1) { if (far(p, g.body.head) < Math.max(...s.half) + 0.2) this.hud.say('TOO CLOSE TO YOU', 1); else { const b = this.blocks.make(this.tool, p, yaw, this.me, g.save.data.colour); if (this.blocks.add(b)) { g.net.send({ t: 'blk', a: 1, b }); g.xr.pulse(H, 0.6, 40); if (g.sound) g.sound.play('hard', { at: p, level: 0.6, rate: 1.4 }); } else this.hud.say('THAT IS THE MOST BLOCKS', 2); } } this.held1 = press; if (x.remove) this.undo(p);
  }
  undo(p = this.g.body.head) { const id = this.blocks.near(p, 1.2); if (!id) return 'POINT AT A BLOCK'; this.blocks.remove(id); this.g.net.send({ t: 'blk', a: 0, n: id }); return 'REMOVED'; }
  /** Buttons on the BUILD page of the menu. */
  tools(id) { const k = id.slice(6); if (SHAPES[k]) { this.tool = this.tool === k ? '' : k; return this.tool ? 'CLOSE THE MENU, THEN PULL THE TRIGGER' : ''; } if (k === 'clear') { if (!this.boss) return 'ONLY THE HOST CAN CLEAR IT ALL'; this.blocks.clear(); this.g.net.send({ t: 'blk', a: 2 }); return 'ALL CLEARED'; } return ''; }

  /** How each voice should sound: 'near', 'all' or 'none'. mode = how they are talking. */
  hears(id, mode) { if (!this.g.below.same(this.g.others.get(id))) return 'none'; if (this.playing && this.v.w.includes(id)) { if (this.dead(id) && !this.spirit) return 'none'; if (['meeting', 'verdict', 'roles', 'end'].includes(this.v.p)) return 'all'; return 'near'; } return mode === 2 ? 'all' : 'near'; }
  get title() { return MODE_NAMES[this.v.m]; }
}
