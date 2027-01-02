// Plays through the PEARROT server (server.js). It offers the same few things as PeerJS, so net.js can use either.
const SEEN = 'pearrot-server-seen', wait = ms => new Promise(r => setTimeout(r, ms));

class Talk { // anything that can be listened to
  constructor() { this.ears = {}; }
  on(k, f) { (this.ears[k] = this.ears[k] || []).push(f); return this; }
  emit(k, ...a) { for (const f of this.ears[k] || []) f(...a); }
}
/** One conversation with one other player. */
class Link extends Talk {
  constructor(relay, c = 0) { super(); this.relay = relay; this.c = c; this.open = false; }
  send(d) { if (!this.open) throw new Error('This link is closed'); this.relay.post({ o: 'msg', c: this.c, d }); }
  close(tell = true) { if (this.done) return; this.done = true; this.open = false; if (this.c) { this.relay.links.delete(this.c); if (tell) this.relay.post({ o: 'bye', c: this.c }); } setTimeout(() => this.emit('close'), 0); }
}

/** Makes the class net.js uses. address = the server's, without https://. Voice = PeerJS, which still carries the voices. */
export const relayFor = (address, Voice) => class Relay extends Talk {
  constructor(id) {
    super(); this.id = null; this.links = new Map(); this.asked = new Map(); this.n = 0; this.destroyed = false; this.voice = null;
    const s = (this.socket = new WebSocket(`${/^(localhost|127\.)/.test(address) ? 'ws' : 'wss'}://${address}`)), trouble = (type, text) => { const e = new Error(text); e.type = type; this.emit('error', e); };
    s.onopen = () => this.post({ o: 'hi', id });
    s.onmessage = ({ data }) => {
      if (this.destroyed) return; let m; try { m = JSON.parse(data); } catch (e) { return; } const l = this.links.get(m.c);
      if (m.o === 'open') { this.id = m.id; this.emit('open', m.id); }
      if (m.o === 'msg' && l) l.emit('data', m.d); if (m.o === 'bye' && l) l.close(false);
      if (m.o === 'con') { const q = new Link(this, m.c); q.open = true; this.links.set(m.c, q); this.emit('connection', q); q.emit('open'); }
      if (m.o === 'ok') { const q = this.asked.get(m.k); this.asked.delete(m.k); if (!q) return; q.c = m.c; if (q.done) return this.post({ o: 'bye', c: m.c }); q.open = true; this.links.set(m.c, q); q.emit('open'); }
      if (m.o === 'err') { if (m.k) this.asked.delete(m.k); trouble(m.type, m.to ? 'Could not connect to peer ' + m.to : 'The server said no: ' + m.type); }
    };
    s.onclose = () => { if (this.destroyed) return; const was = this.id; for (const l of [...this.links.values()]) l.close(false); if (was) this.emit('lost'); trouble('network', 'Lost the server'); };
  }
  post(m) { if (this.socket.readyState === 1) this.socket.send(JSON.stringify(m)); }
  connect(id) { const l = new Link(this), k = ++this.n; this.asked.set(k, l); this.post({ o: 'con', to: id, k }); return l; }
  reconnect() {}
  /** Voices do not go through the server: this is a separate direct line for them, opened only when it is wanted. */
  line() { if (!this.voice && Voice && !this.destroyed) { this.voice = new Voice(); this.voice.on('error', e => console.warn('Voice:', e.type)); } return this.voice; }
  destroy() { if (this.destroyed) return; for (const l of [...this.links.values()]) l.close(); this.destroyed = true; this.socket.close(); if (this.voice) this.voice.destroy(); }
};

/** Finds out whether the server is there. A free server falls asleep when nobody plays and needs about a minute to wake. */
export class Server {
  constructor(address, Voice) { this.address = address; this.state = address ? 'asking' : 'none'; this.Relay = address ? relayFor(address, Voice) : null; this.Voice = Voice; if (address) this.wake(); }
  get seen() { try { return localStorage.getItem(SEEN) === this.address; } catch (e) { return false; } }
  async ask(seconds) { const stop = new AbortController(), t = setTimeout(() => stop.abort(), seconds * 1000); try { const r = await fetch(`${/^(localhost|127\.)/.test(this.address) ? 'http' : 'https'}://${this.address}/`, { signal: stop.signal, cache: 'no-store' }); return r.ok && (await r.json()).pearrot === 1; } catch (e) { return false; } finally { clearTimeout(t); } }
  /** Keeps asking until it answers. 'none' = it has never answered this headset, so it has probably not been set up. */
  async wake() {
    if (this.waking) return this.waking; return (this.waking = (async () => {
      if (this.state !== 'none') this.state = 'asking'; const start = Date.now(); while (Date.now() - start < 100000) { const t = Date.now(); if (await this.ask(90)) { this.state = 'awake'; this.at = Date.now(); try { localStorage.setItem(SEEN, this.address); } catch (e) { /* private mode */ } break; } if (!this.seen && Date.now() - t < 20000) this.state = 'none'; await wait(4000); } if (this.state === 'asking') this.state = 'none'; this.waking = null;
    })());
  }
  /** Which way to connect right now: through the server, or (without one) directly. say = shows a line on the computer. */
  async choose(say) {
    if (!this.address) return this.Voice; if (this.state === 'awake' && Date.now() - this.at > 60000 && !(await this.ask(4))) this.state = 'asking'; else if (this.state === 'awake' && Date.now() - this.at > 60000) this.at = Date.now();
    if (this.state !== 'awake') this.wake(); if (this.state === 'asking') say('WAKING THE SERVER. UP TO A MINUTE'); while (this.state === 'asking') await wait(200); return this.state === 'awake' ? this.Relay : this.Voice;
  }
}
