// Online rooms. Players connect directly to each other (WebRTC). PeerJS's free matchmaking server is
// only used to find each other. One player in each room, the host, passes messages between the rest.
// If the host leaves, somebody else in the room takes over within a few seconds.
import { cleanLook } from './save.js';
import { clamp } from './math.js';
import { cleanMic } from './voice.js';
import { cleanBlock } from './blocks.js';

const PREFIX = 'pearrot1-', RATE = 1 / 15, SILENT = 9;
export const MAX_PLAYERS = 8, SERVERS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O, 0, I or 1: they look alike
export const randomCode = (n = 5) => Array.from({ length: n }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const numbers = (a, n, far = 200) => (Array.isArray(a) && a.length === n && a.every(v => Number.isFinite(v)) ? a.map(v => clamp(v, -far, far)) : null);
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

export class Net {
  /** PeerClass is PeerJS. look() gives your name and cosmetics; rules() gives the host's monster settings. */
  constructor(PeerClass, { look, rules }) {
    this.Peer = PeerClass; this.look = look; this.rules = rules; this.players = new Map(); this.events = []; this.status = PeerClass ? 'OFFLINE' : 'NO CONNECTION'; this.state = 'offline'; this.run = 0; this.reset(); this.hidden = new Set(); this.counts = null;
  }
  reset() { this.players.clear(); this.links = new Map(); this.me = 0; this.hostId = 0; this.host = false; this.up = null; this.next = 1; this.room = null; this.clock = 0; this.waiting = {}; this.last = null; }
  get online() { return this.state === 'online'; }
  get count() { return this.online ? this.players.size + 1 : 1; }

  // ---- Joining and leaving ----
  /** Joins a private room by its code. */
  join(code) { code = cleanCode(code); if (code.length < 2) { this.status = 'TYPE A ROOM CODE'; return; } return this.enter({ id: 'room-' + code, name: code, open: false }, false); }
  /** Opens a new private room. With no code, one is made up. */
  create(code) { code = cleanCode(code) || randomCode(); if (code.length < 2) { this.status = 'CODE IS TOO SHORT'; return; } return this.enter({ id: 'room-' + code, name: code, open: false }, true, true); }
  /** Joins public server n, or the first one with space. */
  async public(n = 0) {
    if (n) return this.enter({ id: 'public-' + n, name: 'PUBLIC ' + n, open: true, n }, true);
    for (let i = 1; i <= SERVERS; i++) { const r = await this.enter({ id: 'public-' + i, name: 'PUBLIC ' + i, open: true, n: i }, true); if (r !== 'full') return r; } this.status = 'ALL SERVERS ARE FULL'; return 'full';
  }

  /** make = open the room if nobody is there. fresh = it must not exist yet. */
  async enter(room, make, fresh = false) {
    if (!this.Peer) { this.status = 'ONLINE PLAY DID NOT LOAD'; return 'failed'; } const run = this.leave(false); this.state = 'joining'; this.status = 'CONNECTING...'; const still = () => run === this.run;
    for (let tries = 0; tries < 4 && still(); tries++) {
      if (!fresh) { const r = await this.connect(room, run); if (!still()) return 'left'; if (r === 'ok' || r === 'full') { if (r === 'full') { this.state = 'offline'; this.status = 'THAT ROOM IS FULL'; } return r; } if (r === 'failed') { this.state = 'offline'; this.status = 'COULD NOT CONNECT'; return r; } if (!make) { this.state = 'offline'; this.status = 'NO ROOM CALLED ' + room.name; return 'missing'; } }
      const r = await this.claim(room, run); if (!still()) return 'left'; if (r === 'ok') return r; if (r === 'failed') break; if (fresh) { this.state = 'offline'; this.status = 'THAT CODE IS TAKEN'; return 'taken'; } await sleep(0.4); // somebody opened it at the same moment: join them
    }
    if (still()) { this.state = 'offline'; this.status = 'COULD NOT CONNECT'; } return 'failed';
  }

  /** Becomes the host of a room. */
  claim(room, run, number = 1) {
    return new Promise(done => {
      let peer, over = false; const end = r => { if (over) return; over = true; clearTimeout(timer); if (r !== 'ok' && peer) peer.destroy(); done(r); }, timer = setTimeout(() => end('failed'), 12000);
      try { peer = new this.Peer(PREFIX + room.id); } catch (e) { return end('failed'); }
      peer.on('open', () => { if (run !== this.run) return end('left'); this.peer = peer; this.host = true; this.me = this.hostId = number; this.next = Math.max(this.next, number + 1); this.room = room; this.state = 'online'; this.status = 'CONNECTED'; this.events.push({ t: 'joined' }); end('ok'); });
      peer.on('error', e => { if (!over) end(e.type === 'unavailable-id' ? 'taken' : 'failed'); }); peer.on('disconnected', () => { if (!over || run !== this.run || peer.destroyed) return; try { peer.reconnect(); } catch (e) { /* players already here stay connected */ } });
      peer.on('connection', c => this.greet(c, run));
    });
  }
  /** Connects to a room somebody else is hosting. */
  connect(room, run, number = 0) {
    return new Promise(done => {
      let peer, over = false; const end = r => { if (over) return; over = true; clearTimeout(timer); if (r !== 'ok' && peer) peer.destroy(); done(r); }, timer = setTimeout(() => end('failed'), 15000);
      try { peer = new this.Peer(); } catch (e) { return end('failed'); }
      peer.on('error', e => { if (!over) end(e.type === 'peer-unavailable' ? 'missing' : 'failed'); });
      peer.on('open', () => { const c = peer.connect(PREFIX + room.id, { reliable: true, serialization: 'json' }); c.on('open', () => c.send({ t: 'hi', look: this.look(), was: number }));
        c.on('data', m => { if (run !== this.run) return; if (m && m.t === 'full') return end('full'); if (m && m.t === 'welcome' && !over) { this.peer = peer; this.up = c; this.host = false; this.me = m.you | 0; this.hostId = m.host | 0; this.room = room; this.state = 'online'; this.status = 'CONNECTED'; this.heard = 0; this.players.clear(); for (const p of (m.players || []).slice(0, MAX_PLAYERS)) this.add(p.id, p.look); this.roomRules = m.rules; this.next = this.me + 1; this.events.push({ t: 'joined' }); return end('ok'); } if (over) { this.heard = 0; this.receive(m, 0); } });
        c.on('close', () => { if (!over) return end('missing'); if (run === this.run && this.up === c) this.moveHost(); }); });
    });
  }
  /** The host has gone. The longest-standing player reopens the room and the others follow. */
  async moveHost() {
    const run = this.run, room = this.room, mine = this.me, others = [...this.players.keys()].filter(i => i !== this.hostId); this.state = 'moving'; this.status = 'FINDING A NEW HOST...'; if (this.peer) this.peer.destroy(); this.players.clear(); this.up = null; const rank = others.filter(i => i < mine).length;
    for (let tries = 0; tries < 10; tries++) { if (tries || rank) await sleep(rank && !tries ? 1 + rank * 1.2 : 1); if (run !== this.run) return; if (tries >= rank) { const r = await this.claim(room, run, mine); if (r === 'ok' || run !== this.run) return; } const r = await this.connect(room, run, mine); if (r === 'ok' || run !== this.run) return; }
    this.leave(); this.status = 'THE ROOM CLOSED';
  }
  leave(say = true) { this.run++; const p = this.peer, was = this.online; this.peer = null; if (p) { if (!this.host && this.up) try { this.up.send({ t: 'bye' }); } catch (e) { /* already closed */ } setTimeout(() => p.destroy(), 60); } this.reset(); this.state = 'offline'; if (say) this.status = this.Peer ? 'OFFLINE' : 'NO CONNECTION'; if (was) this.events.push({ t: 'left' }); return this.run; }

  /** Asks every public server how many people are in it. */
  async scan() {
    if (!this.Peer || this.scanning) return; this.scanning = true; this.counts = Array(SERVERS).fill(null); const peer = new this.Peer();
    peer.on('open', () => { for (let i = 1; i <= SERVERS; i++) { if (this.online && this.room.n === i) { this.counts[i - 1] = this.count; continue; } const c = peer.connect(PREFIX + 'public-' + i, { reliable: true, serialization: 'json' }); c.on('open', () => c.send({ t: 'ask' })); c.on('data', m => { if (m && m.t === 'count') this.counts[i - 1] = clamp(m.n | 0, 0, MAX_PLAYERS); c.close(); }); } });
    peer.on('error', e => { const m = /public-(\d+)/.exec(e.message || ''); if (m) this.counts[m[1] - 1] = 0; }); await sleep(8); this.scanning = false; peer.destroy();
  }

  // ---- Talking ----
  greet(c, run) { // host: somebody has knocked
    let id = 0; c.on('data', m => {
      if (run !== this.run || !m || typeof m !== 'object') return; if (m.t === 'ask') { c.send({ t: 'count', n: this.count }); return; }
      if (m.t === 'hi' && !id) { if (this.count >= MAX_PLAYERS) { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); return; } const was = m.was | 0; id = was > 0 && was !== this.me && !this.links.has(was) ? was : this.next++; this.next = Math.max(this.next, id + 1);
        c.send({ t: 'welcome', you: id, host: this.me, rules: this.rules(), players: [{ id: this.me, look: this.look() }, ...[...this.players].map(([i, p]) => ({ id: i, look: p.look }))] }); this.links.set(id, { c, heard: 0 }); this.add(id, m.look); this.toAll({ t: 'add', id, look: cleanLook(m.look) }, id); return; }
      const link = this.links.get(id); if (!id || !link || link.c !== c) return; link.heard = 0; if (m.t === 'bye') return this.drop(id); this.receive(m, id);
    }); const gone = () => { if (id && this.links.get(id)?.c === c) this.drop(id); }; c.on('close', gone); c.on('error', gone);
  }
  drop(id) { const l = this.links.get(id); this.links.delete(id); this.remove(id); this.toAll({ t: 'gone', id }); if (l) try { l.c.close(); } catch (e) { /* already closed */ } }
  add(id, look) { id |= 0; if (!id || id === this.me || this.players.has(id)) return; this.players.set(id, { id, look: cleanLook(look), state: null, fresh: false }); this.events.push({ t: 'add', id }); }
  remove(id) { if (this.players.delete(id)) this.events.push({ t: 'gone', id }); }
  toAll(m, except = 0) { for (const [id, l] of this.links) if (id !== except && l.c.open) try { l.c.send(m); } catch (e) { /* it will time out */ } }
  /** Sends something to everyone else in the room. */
  send(m) { if (!this.online) return; if (this.host) this.toAll({ ...m, from: this.me }); else if (this.up && this.up.open) this.up.send(m); }

  /** Host only: a message for one player. */
  tell(id, m) { const l = this.links.get(id); if (this.host && l && l.c.open) try { l.c.send({ ...m, from: this.me }); } catch (e) { /* it will time out */ } }

  /** Everything from other players is checked before use: a broken or cheating client must not break your game. */
  receive(m, from) {
    if (!m || typeof m !== 'object') return; const id = this.host ? from : m.from | 0;
    if (m.t === 'many' && !this.host) { for (const [i, s] of Object.entries(m.s || {})) this.take(+i, s); return; } if (m.t === 'u') { this.take(id, m.s); return; }
    if (m.t === 'add' && !this.host) return this.add(m.id, m.look); if (m.t === 'gone' && !this.host) return this.remove(m.id | 0); if (m.t === 'rules' && !this.host) { this.roomRules = m.rules; this.events.push({ t: 'rules' }); return; }
    if (m.t === 'game' || m.t === 'role') { if (!this.host && id === this.hostId) this.events.push(m.t === 'game' ? { t: 'game', v: m.v } : { t: 'role', r: m.r === 'shifter' ? 'shifter' : 'bird' }); return; } // only the host referees
    if (m.t === 'play') { if (this.host) this.events.push({ t: 'play', id, a: String(m.a).slice(0, 8), who: m.who | 0 }); return; }
    if (m.t === 'mic') { const p = this.players.get(id); if (!p) return; p.mic = cleanMic(m); m = { t: 'mic', ...p.mic }; } else if (m.t === 'blk') { const b = m.a === 1 ? cleanBlock(m.b) : null; if (m.a === 1 && !b) return; this.events.push({ t: 'blk', id, a: m.a | 0, b, n: m.n | 0 }); } else
    if (m.t === 'look') { const p = this.players.get(id); if (p) { p.look = cleanLook(m.look); this.events.push({ t: 'look', id }); } } else if (m.t === 'mon') { if (!Number.isInteger(m.z)) return; this.events.push({ t: 'mon', id, z: m.z, h: numbers(m.h, 30), m: numbers(m.m, 24), k: m.k ? cleanLook(m.k) : null, ev: Array.isArray(m.ev) ? m.ev.slice(0, 12) : [] }); } else if (m.t === 'pear') { const v = numbers(m.v, 8); if (v) this.events.push({ t: 'pear', id, v }); } else if (m.t === 'act') this.events.push({ t: 'act', id, a: String(m.a).slice(0, 12), z: m.z | 0, v: numbers(m.v, 3) }); else return;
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
