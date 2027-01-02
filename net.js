// Online rooms. Players meet through the PEARROT server when it is running (relay.js). Without it they connect
// directly to each other (WebRTC), and PeerJS's free matchmaking server helps them find each other. One player in each room, the host, passes messages between the rest.
// If the host leaves, somebody else in the room takes over within a few seconds.
import { EFFECTS } from './specials.js';
import { cleanLook, cleanForm } from './save.js';
import { clamp } from './math.js';
import { cleanMic } from './voice.js';
import { cleanTalk } from './chatter.js';
import { cleanBlock } from './blocks.js';
import { keyRole } from './grip.js';
import { cleanTrick } from './tricks.js';

const PREFIX = 'pearrot1-', RATE = 1 / 15, SILENT = 9;
export const MAX_PLAYERS = 8, SERVERS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O, 0, I or 1: they look alike
export const randomCode = (n = 5) => Array.from({ length: n }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const numbers = (a, n, far = 320) => (Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v)) ? a.map(v => clamp(v, -far, far)) : null);
/** A random number your headset made up for itself, so a room can recognise it again. */
export const cleanDevice = d => (typeof d === 'string' && /^[a-z0-9]{16}$/.test(d) ? d : '');
export const cleanBans = l => (Array.isArray(l) ? l : []).slice(0, 60).map(b => ({ d: cleanDevice(b && b.d), n: String((b && b.n) || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) || 'PEAR' })).filter(b => b.d);
const SORRY = { ban: 'YOU ARE BANNED FROM THIS ROOM', kick: 'YOU WERE KICKED. WAIT A MINUTE' }, WAIT = 60000;
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

export class Net {
  /** PeerClass is PeerJS. look() gives your name and cosmetics; rules() gives the host's monster settings. */
  constructor(PeerClass, { look, rules, card = () => ({}), choose = null }) { this.choose = choose; this.quiet = new Map(); this.why = ''; // card() = { device, key, bans } from your save
    this.Peer = PeerClass; this.look = look; this.rules = rules; this.card = card; this.shut = new Map(); this.players = new Map(); this.events = []; this.status = PeerClass ? 'OFFLINE' : 'NO CONNECTION'; this.state = 'offline'; this.run = 0; this.reset(); this.hidden = new Set(); this.muted = new Set(); this.what = null; this.about = []; this.counts = null;
  }
  reset() { this.players.clear(); this.links = new Map(); this.me = 0; this.hostId = 0; this.host = false; this.up = null; this.next = 1; this.room = null; this.clock = 0; this.waiting = {}; this.last = null; this.owners = new Set(); this.admins = new Set(); this.bans = new Map(); this.kicked = new Map(); }
  get online() { return this.state === 'online'; }
  /** Are you playing through the server, or directly? */
  get relayed() { return !!(this.peer && this.peer.relay); }
  get count() { return this.online ? this.players.size + 1 : 1; }

  // ---- Joining and leaving ----
  /** Joins a private room by its code. */
  join(code) { code = cleanCode(code); if (code.length < 2) { this.status = 'TYPE A ROOM CODE'; return; } return this.enter({ id: 'room-' + code, name: code, open: false }, false); }
  /** Opens a new private room. With no code, one is made up. */
  create(code) { code = cleanCode(code) || randomCode(); if (code.length < 2) { this.status = 'CODE IS TOO SHORT'; return; } return this.enter({ id: 'room-' + code, name: code, open: false }, true, true); }
  /** Joins public server n, or the first one with space. */
  async public(n = 0) {
    if (n) return this.enter({ id: 'public-' + n, name: 'PUBLIC ' + n, open: true, n }, true);
    let silent = 0; for (let i = 1; i <= SERVERS; i++) { if (this.quiet.get('public-' + i) > Date.now()) { silent++; continue; } const r = await this.enter({ id: 'public-' + i, name: 'PUBLIC ' + i, open: true, n: i }, true); if (r === 'silent') silent++; else if (r !== 'full' && r !== 'ban' && r !== 'kick') return r; } this.quiet.clear(); this.status = silent ? 'NO SERVER ANSWERED. TRY AGAIN' : 'ALL SERVERS ARE FULL'; return 'full'; // one that does not answer must never keep you out of the rest
  }

  /** make = open the room if nobody is there. fresh = it must not exist yet. */
  async enter(room, make, fresh = false) {
    if (!this.Peer) { this.status = 'ONLINE PLAY DID NOT LOAD'; return 'failed'; } const run = this.leave(false); this.state = 'joining'; this.status = 'CONNECTING...'; const still = () => run === this.run; const shut = this.shut.get(room.id); if (shut > Date.now()) { this.state = 'offline'; this.status = SORRY.kick; return 'kick'; }
    if (this.choose) { const P = await this.choose(s => { if (still()) this.status = s; }); if (!still()) return 'left'; this.Peer = P; this.status = 'CONNECTING...'; if (!P) { this.state = 'offline'; this.status = 'ONLINE PLAY DID NOT LOAD'; return 'failed'; } }
    const failed = () => { this.state = 'offline'; this.status = `COULD NOT CONNECT (${this.why || 'NO ANSWER'})`.toUpperCase(); return 'failed'; };
    for (let tries = 0; tries < 4 && still(); tries++) {
      if (make && !fresh) { const r = await this.claim(room, run); if (!still()) return 'left'; if (r === 'ok') return r; if (r === 'failed') return failed(); } // quickest first: open it, and if that is refused somebody is already there
      if (!fresh) { const r = await this.connect(room, run); if (!still()) return 'left'; if (SORRY[r]) { this.state = 'offline'; this.status = SORRY[r]; return r; } if (r === 'ok' || r === 'full') { if (r === 'full') { this.state = 'offline'; this.status = 'THAT ROOM IS FULL'; } return r; } if (r === 'silent') { this.state = 'offline'; this.status = 'FOUND IT, BUT IT DID NOT ANSWER'; this.quiet.set(room.id, Date.now() + WAIT); return r; } if (r === 'failed') return failed(); if (!make) { this.state = 'offline'; this.status = 'NO ROOM CALLED ' + room.name; return 'missing'; } await sleep(0.4); continue; }
      const r = await this.claim(room, run); if (!still()) return 'left'; if (r === 'ok') return r; if (r === 'failed') break; if (fresh) { this.state = 'offline'; this.status = 'THAT CODE IS TAKEN'; return 'taken'; }
    }
    return still() ? failed() : 'left';
  }

  /** Becomes the host of a room. */
  claim(room, run, number = 1) {
    return new Promise(done => {
      let peer, over = false; const end = r => { if (over) return; over = true; clearTimeout(timer); if (r !== 'ok' && peer) peer.destroy(); done(r); }, timer = setTimeout(() => end('failed'), 12000);
      try { peer = new this.Peer(PREFIX + room.id); } catch (e) { return end('failed'); }
      peer.on('open', () => { if (run !== this.run) return end('left'); this.peer = peer; this.host = true; this.me = this.hostId = number; this.next = Math.max(this.next, number + 1); this.room = room; this.state = 'online'; this.status = 'CONNECTED'; this.events.push({ t: 'joined' }); this.prove(); end('ok'); });
      peer.on('error', e => { if (!over) { this.why = e.type; end(e.type === 'unavailable-id' ? 'taken' : 'failed'); } }); peer.on('lost', () => { if (over && run === this.run && this.peer === peer) this.moveHost(); }); peer.on('disconnected', () => { if (!over || run !== this.run || peer.destroyed) return; try { peer.reconnect(); } catch (e) { /* players already here stay connected */ } });
      peer.on('connection', c => this.greet(c, run));
    });
  }
  /** Connects to a room somebody else is hosting. */
  connect(room, run, number = 0) {
    return new Promise(done => {
      let peer, over = false; let found = false; const end = r => { if (over) return; over = true; clearTimeout(timer); if (r !== 'ok' && peer) peer.destroy(); done(r); }, timer = setTimeout(() => { this.why = ''; end(found ? 'silent' : 'failed'); }, 12000);
      try { peer = new this.Peer(); } catch (e) { return end('failed'); }
      peer.on('error', e => { if (!over) { this.why = e.type; end(e.type === 'peer-unavailable' ? 'missing' : 'failed'); } });
      peer.on('open', () => { found = true; const c = peer.connect(PREFIX + room.id, { reliable: true, serialization: 'json' }); c.on('open', () => c.send({ t: 'hi', look: this.look(), was: number, dev: this.card().device }));
        c.on('data', m => { if (run !== this.run) return; if (m && m.t === 'full') return end('full'); if (m && m.t === 'no') { const why = m.why === 'ban' ? 'ban' : 'kick'; if (!over) return end(why); return this.thrown(why); } if (m && m.t === 'welcome' && !over) { this.peer = peer; this.up = c; this.host = false; this.me = m.you | 0; this.hostId = m.host | 0; this.room = room; this.state = 'online'; this.status = 'CONNECTED'; this.heard = 0; this.players.clear(); for (const p of (m.players || []).slice(0, MAX_PLAYERS)) this.add(p.id, p.look); this.roomRules = m.rules; this.next = this.me + 1; this.events.push({ t: 'joined' }); this.prove(); return end('ok'); } if (over) { this.heard = 0; this.receive(m, 0); } });
        c.on('error', () => end('silent')); c.on('close', () => { if (!over) return end('missing'); if (run === this.run && this.up === c) this.moveHost(); }); });
    });
  }
  /** The host has gone. The longest-standing player reopens the room and the others follow. */
  async moveHost() {
    const run = this.run, room = this.room, mine = this.me, others = [...this.players.keys()].filter(i => i !== this.hostId); this.state = 'moving'; this.status = 'FINDING A NEW HOST...'; if (this.peer) this.peer.destroy(); this.players.clear(); this.up = null; const rank = others.filter(i => i < mine).length;
    for (let tries = 0; tries < 10; tries++) { if (tries || rank) await sleep(rank && !tries ? 1 + rank * 1.2 : 1); if (run !== this.run) return; if (tries >= rank) { const r = await this.claim(room, run, mine); if (r === 'ok' || run !== this.run) return; } const r = await this.connect(room, run, mine); if (r === 'ok' || run !== this.run) return; if (SORRY[r]) { this.leave(); this.status = SORRY[r]; return; } }
    this.leave(); this.status = 'THE ROOM CLOSED';
  }
  leave(say = true) { this.hidden.clear(); this.muted.clear(); this.run++; const p = this.peer, was = this.online; this.peer = null; if (p) { if (!this.host && this.up) try { this.up.send({ t: 'bye' }); } catch (e) { /* already closed */ } setTimeout(() => p.destroy(), 60); } this.reset(); this.state = 'offline'; if (say) this.status = this.Peer ? 'OFFLINE' : 'NO CONNECTION'; if (was) this.events.push({ t: 'left' }); return this.run; }

  // ---- Owners and admins: people who know a secret code. The host's headset checks the code and does the throwing out. ----
  isOwner(id) { return this.owners.has(id); }
  /** 'owner', 'admin' or ''. */
  roleOf(id) { return this.owners.has(id) ? 'owner' : this.admins.has(id) ? 'admin' : ''; }
  /** Shows the host that you know the code, and gives it your list of banned players. */
  prove() { const c = this.card(); if (!this.online || (!keyRole(c.key) && !this.roleOf(this.me))) return; const m = { k: c.key || '', l: cleanBans(c.bans) }; if (this.host) this.own(this.me, m); else this.send({ t: 'own', ...m }); }
  own(id, m) { const role = keyRole(m.k); if (role !== this.roleOf(id)) { this.owners.delete(id); this.admins.delete(id); if (role) this[role + 's'].add(id); this.tellOwners(); } if (role !== 'owner') return; for (const b of cleanBans(m.l)) this.bans.set(b.d, b.n); for (const [i, l] of [...this.links]) if (this.bans.has(l.dev) && !this.owners.has(i)) this.expel(i, 'ban'); }
  tellOwners() { this.toAll({ t: 'owners', l: [...this.owners], a: [...this.admins], from: this.me }); this.events.push({ t: 'owners' }); }
  /** a = 'kick', 'ban' or 'pardon'. who = a player's number, or for 'pardon' the headset's code. Returns a message for the menu. */
  admin(a, who) { if (!this.online) return 'YOU ARE NOT IN A ROOM'; if (this.host) return this.judge(this.me, a, who); this.send({ t: 'admin', a, who }); return 'ASKED THE HOST'; }
  judge(by, a, who) { // host only
    const mine = this.roleOf(by); if (!mine) return 'ONLY OWNERS AND ADMINS CAN DO THAT'; if (mine === 'admin' && a !== 'kick') return 'ONLY THE OWNER CAN DO THAT'; if (a === 'pardon') { this.bans.delete(cleanDevice(who)); return 'UNBANNED'; } who |= 0; if (who === by || (who !== this.me && !this.players.has(who))) return 'THEY HAVE LEFT'; if (this.owners.has(who)) return mine === 'owner' ? 'YOU CANNOT REMOVE ANOTHER OWNER' : 'YOU CANNOT REMOVE THE OWNER'; if (mine === 'admin' && this.admins.has(who)) return 'YOU CANNOT REMOVE ANOTHER ADMIN'; if (a !== 'kick' && a !== 'ban') return '';
    const self = who === this.me, dev = self ? cleanDevice(this.card().device) : this.links.get(who)?.dev, n = (self ? this.look() : this.players.get(who).look).n; if (a === 'ban') { if (!dev) a = 'kick'; else { this.bans.set(dev, n); const b = { t: 'banned', b: { d: dev, n } }; if (by === this.me) this.events.push(b); else this.tell(by, b); } }
    if (self) setTimeout(() => this.thrown(a), 250); else this.expel(who, a); return `${n} WAS ${a === 'ban' ? 'BANNED' : 'KICKED'}`;
  }
  expel(id, why) { const l = this.links.get(id); if (!l) return; if (l.dev) this.kicked.set(l.dev, Date.now() + WAIT); this.links.delete(id); this.remove(id); this.toAll({ t: 'gone', id }); try { l.c.send({ t: 'no', why }); } catch (e) { /* already gone */ } setTimeout(() => { try { l.c.close(); } catch (e) { /* already closed */ } }, 400); }
  /** You have been thrown out. */
  thrown(why) { const room = this.room; this.leave(); if (room) this.shut.set(room.id, Date.now() + WAIT); this.status = SORRY[why]; this.events.push({ t: 'thrown', why }); }

  /** Asks every public server how many people are in it. */
  async scan() {
    if (!this.Peer || this.scanning) return; this.scanning = true; this.counts = Array(SERVERS).fill(null); this.about = []; if (this.choose && !this.online) { const P = await this.choose(() => {}); if (!P) { this.scanning = false; return; } if (this.state === 'offline') this.Peer = P; } const peer = new this.Peer();
    peer.on('open', () => { for (let i = 1; i <= SERVERS; i++) { if (this.online && this.room.n === i) { this.counts[i - 1] = this.count; if (this.what && this.host) this.about[i - 1] = this.what(); continue; } const c = peer.connect(PREFIX + 'public-' + i, { reliable: true, serialization: 'json' }); c.on('open', () => c.send({ t: 'ask' })); c.on('data', m => { if (m && m.t === 'count') { this.counts[i - 1] = clamp(m.n | 0, 0, MAX_PLAYERS); if (m.m !== undefined) this.about[i - 1] = { m: clamp(m.m | 0, 0, 20), z: clamp(Number.isFinite(m.z) ? m.z | 0 : -1, -1, 12) }; } c.close(); }); } });
    peer.on('error', e => { const m = /public-(\d+)/.exec(e.message || ''); if (m) this.counts[m[1] - 1] = 0; }); await sleep(8); this.scanning = false; peer.destroy();
  }

  // ---- Talking ----
  greet(c, run) { // host: somebody has knocked
    let id = 0; c.on('data', m => {
      if (run !== this.run || !m || typeof m !== 'object') return; if (m.t === 'ask') { c.send({ t: 'count', n: this.count, ...(this.what ? this.what() : {}) }); return; }
      if (m.t === 'hi' && !id) { const dev = cleanDevice(m.dev), why = this.bans.has(dev) ? 'ban' : this.kicked.get(dev) > Date.now() ? 'kick' : ''; if (why) { c.send({ t: 'no', why }); setTimeout(() => c.close(), 500); return; } if (this.count >= MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; } const was = m.was | 0; id = was > 0 && was !== this.me && !this.links.has(was) ? was : this.next++; this.next = Math.max(this.next, id + 1);
        c.send({ t: 'welcome', you: id, host: this.me, rules: this.rules(), players: [{ id: this.me, look: this.look() }, ...[...this.players].map(([i, p]) => ({ id: i, look: p.look }))] }); c.send({ t: 'owners', l: [...this.owners], a: [...this.admins], from: this.me }); this.links.set(id, { c, heard: 0, dev }); this.add(id, m.look); this.toAll({ t: 'add', id, look: cleanLook(m.look) }, id); return; }
      const link = this.links.get(id); if (!id || !link || link.c !== c) return; link.heard = 0; if (m.t === 'bye') return this.drop(id); this.receive(m, id);
    }); const gone = () => { if (id && this.links.get(id)?.c === c) this.drop(id); }; c.on('close', gone); c.on('error', gone);
  }
  drop(id) { const l = this.links.get(id); this.links.delete(id); this.remove(id); this.toAll({ t: 'gone', id }); if (l) try { l.c.close(); } catch (e) { /* already closed */ } }
  add(id, look) { id |= 0; if (!id || id === this.me || this.players.has(id)) return; this.players.set(id, { id, look: cleanLook(look), state: null, fresh: false }); this.events.push({ t: 'add', id }); }
  remove(id) { this.owners.delete(id); this.admins.delete(id); this.muted.delete(id); if (this.players.delete(id)) this.events.push({ t: 'gone', id }); }
  toAll(m, except = 0) { for (const [id, l] of this.links) if (id !== except && l.c.open) try { l.c.send(m); } catch (e) { /* it will time out */ } }
  /** Sends something to everyone else in the room. */
  send(m) { if (!this.online) return; if (m.t === 'v' && this.host) { for (const [i, l] of this.links) if ((m.to.includes(0) || m.to.includes(i)) && l.c.open) try { l.c.send({ ...m, to: [i], from: this.me }); } catch (e) { /* it will time out */ } return; } if (this.host) this.toAll({ ...m, from: this.me }); else if (this.up && this.up.open) this.up.send(m); }

  /** Host only: a message for one player. */
  tell(id, m) { const l = this.links.get(id); if (this.host && l && l.c.open) try { l.c.send({ ...m, from: this.me }); } catch (e) { /* it will time out */ } }

  /** Everything from other players is checked before use: a broken or cheating client must not break your game. */
  receive(m, from) {
    if (!m || typeof m !== 'object') return; const id = this.host ? from : m.from | 0;
    if (m.t === 'v') { const d = cleanTalk(m.d), to = (Array.isArray(m.to) ? m.to : []).slice(0, MAX_PLAYERS).map(n => n | 0), all = to.includes(0); if (!d || !this.players.has(id)) return; if (all || to.includes(this.me)) this.events.push({ t: 'v', id, d }); if (this.host) for (const [i, l] of this.links) if (i !== id && (all || to.includes(i)) && l.c.open) try { l.c.send({ t: 'v', d, to: [i], from: id }); } catch (e) { /* it will time out */ } return; } // speech goes only to the people who are near enough to hear it
    if (m.t === 'many' && !this.host) { for (const [i, s] of Object.entries(m.s || {})) this.take(+i, s); return; } if (m.t === 'u') { this.take(id, m.s); return; }
    if (m.t === 'add' && !this.host) return this.add(m.id, m.look); if (m.t === 'gone' && !this.host) return this.remove(m.id | 0); if (m.t === 'rules' && !this.host) { this.roomRules = m.rules; this.events.push({ t: 'rules' }); return; }
    if (m.t === 'own') { if (this.host) this.own(id, m); return; } if (m.t === 'admin') { if (this.host) { const say = this.judge(id, String(m.a), m.who); if (this.links.has(id)) this.tell(id, { t: 'say', s: say }); } return; }
    if (m.t === 'owners' || m.t === 'banned' || m.t === 'say' || m.t === 'hold' || m.t === 'torn' || m.t === 'hurt') { // only the host may say these
      if (this.host || id !== this.hostId) return; if (m.t === 'owners') { const ids = l => new Set((Array.isArray(l) ? l : []).slice(0, 8).map(n => n | 0)); this.owners = ids(m.l); this.admins = ids(m.a); this.events.push({ t: 'owners' }); } if (m.t === 'banned') { const [b] = cleanBans([m.b]); if (b) this.events.push({ t: 'banned', b }); } if (m.t === 'say') this.events.push({ t: 'say', s: String(m.s).toUpperCase().replace(/[^A-Z0-9 .,']/g, '').slice(0, 50) });
      if (m.t === 'hold') this.events.push({ t: 'hold', by: m.by | 0, who: m.who | 0 }); if (m.t === 'hurt') this.events.push({ t: 'hurt', who: m.who | 0 }); if (m.t === 'torn') { const at = numbers(m.at, 3), dir = numbers(m.dir, 3, 1); if (at && dir) this.events.push({ t: 'torn', who: m.who | 0, by: m.by | 0, at, dir, how: ['cut', 'spine', 'arm0', 'arm1'].includes(m.how) ? m.how : 'rip' }); } return;
    }
    if (m.t === 'clock') { if (!this.host && id === this.hostId && Number.isFinite(m.v)) this.events.push({ t: 'clock', v: m.v }); return; }
    if (m.t === 'game' || m.t === 'role') { if (!this.host && id === this.hostId) this.events.push(m.t === 'game' ? { t: 'game', v: m.v } : { t: 'role', r: m.r === 'shifter' ? 'shifter' : 'bird' }); return; } // only the host referees
    if (m.t === 'play') { if (this.host) this.events.push({ t: 'play', id, a: String(m.a).slice(0, 8), who: m.who | 0 }); return; }
    if (m.t === 'morph') { if (!this.owners.has(id) || !this.room || this.room.open) return; m = { t: 'morph', f: cleanForm(m.f), on: m.on ? 1 : 0, v: m.v ? 1 : 0 }; this.events.push({ ...m, id }); } else if (m.t === 'spook') { m = cleanTrick(m); if (!m || !this.roleOf(id) || !this.room || this.room.open) return; this.events.push({ ...m, id }); } else if (m.t === 'mic') { const p = this.players.get(id); if (!p) return; p.mic = cleanMic(m); m = { t: 'mic', ...p.mic }; } else if (m.t === 'wld') { const v = numbers(m.v, 3, 9); if (!v) return; this.events.push({ t: 'wld', id, v }); } else if (m.t === 'pack') { const l = (Array.isArray(m.l) ? m.l : []).slice(0, 5).map(q => numbers(q, 33)).filter(Boolean); if (!Number.isInteger(m.z)) return; m = { t: 'pack', z: m.z, l }; this.events.push({ ...m, id }); } else if (m.t === 'pkh') { const v = numbers(m.v, 3); if (!v) return; m = { t: 'pkh', who: m.who | 0, n: m.n | 0, v }; this.events.push({ ...m, id }); } else if (m.t === 'blk') { const moves = m.a === 1 || m.a === 3, b = moves ? cleanBlock(m.b) : null; if (moves && !b) return; this.events.push({ t: 'blk', id, a: m.a | 0, b, n: m.n | 0 }); } else
    if (m.t === 'look') { const p = this.players.get(id); if (p) { p.look = cleanLook(m.look); this.events.push({ t: 'look', id }); } } else if (m.t === 'mon') { if (!Number.isInteger(m.z)) return; this.events.push({ t: 'mon', id, z: m.z, h: numbers(m.h, 32), m: numbers(m.m, 24), k: m.k ? cleanLook(m.k) : null, ev: Array.isArray(m.ev) ? m.ev.slice(0, 12) : [] }); } else if (m.t === 'fx') { const v = numbers(m.v, 6); if (!v || !EFFECTS.includes(m.k)) return; m = { t: 'fx', k: m.k, v, who: m.who | 0 }; this.events.push({ ...m, id }); } else if (m.t === 'limb') { m = { t: 'limb', v: m.v & 3 }; this.events.push({ ...m, id }); } else if (m.t === 'punch') { const at = numbers(m.at, 3); if (!at || !(m.p >= 0 && m.p < 4)) return; m = { t: 'punch', who: m.who | 0, p: m.p | 0, at }; this.events.push({ ...m, id }); } else if (m.t === 'pear') { const v = numbers(m.v, 8); if (v) this.events.push({ t: 'pear', id, v }); } else if (m.t === 'act') this.events.push({ t: 'act', id, a: String(m.a).slice(0, 12), z: m.z | 0, v: numbers(m.v, 3) }); else return;
    if (this.host) this.toAll({ ...m, from }, from);
  }
  take(id, s) { const p = this.players.get(id), v = numbers(s, 24); if (p && v) { p.state = v; p.fresh = true; } }

  /** Call every frame. mine = your position and hands as 24 numbers. */
  update(dt, mine) {
    if (!this.online) return; this.clock += dt; if (this.host) { for (const [id, l] of this.links) if ((l.heard += dt) > SILENT) this.drop(id); } else if ((this.heard += dt) > SILENT) { const c = this.up; this.up = null; this.moveHost(); if (c) try { c.close(); } catch (e) { /* gone */ } return; }
    if (this.clock < RATE) return; this.clock %= RATE; const s = mine.map(v => Math.round(v * 1000) / 1000); if (!this.host) { this.send({ t: 'u', s }); return; }
    const all = { [this.me]: s }; for (const [id, p] of this.players) if (p.state) all[id] = p.state; for (const [id, l] of this.links) if (l.c.open) { const { [id]: own, ...rest } = all; l.c.send({ t: 'many', s: rest }); }
  }
  takeEvents() { const e = this.events; this.events = []; return e; }
}
