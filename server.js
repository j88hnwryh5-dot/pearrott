// The PEARROT game server. It passes messages between players, so they can meet whatever network they are on.
// GitHub Pages cannot run this file: it runs on Render (see "Your own server" in README.md).
// It stores nothing. When the last player leaves, a room is simply gone.
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 10000, ALLOWED = (process.env.ORIGINS || '*').split(',').map(s => s.trim());
const MOST = { people: 200, perAddress: 24, links: 40, perSecond: 1500, bytes: 64 * 1024, waiting: 1024 * 1024 }, ROOM = /^pearrot1-(room|public)-[A-Z0-9]{1,8}$/;
const people = new Map(), addresses = new Map(); let guests = 0; // people: name -> socket

const http = createServer((q, r) => { // the game asks this page whether the server is awake
  r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); r.end(JSON.stringify({ pearrot: 1, players: people.size }));
});
const fine = origin => ALLOWED.includes('*') || ALLOWED.includes(origin);
const wss = new WebSocketServer({ server: http, maxPayload: MOST.bytes, verifyClient: ({ origin }) => fine(origin) });
const tell = (s, m) => { if (s && s.readyState === 1 && s.bufferedAmount < MOST.waiting) s.send(JSON.stringify(m)); };
/** A link is one conversation between two people. Both ends know it by the same number. */
const unlink = (s, c) => { const o = s.links.get(c); s.links.delete(c); if (o && o.links.delete(c)) tell(o, { o: 'bye', c }); };
let links = 0;

wss.on('connection', (s, q) => {
  const from = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress).split(',')[0].trim(), near = addresses.get(from) || 0; if (wss.clients.size > MOST.people || near >= MOST.perAddress) return s.close(1013, 'busy');
  addresses.set(from, near + 1); s.links = new Map(); s.alive = true; s.name = ''; s.count = 0;
  s.on('pong', () => { s.alive = true; }); s.on('error', () => s.terminate());
  s.on('message', raw => {
    if (++s.count > MOST.perSecond) return s.close(1008, 'too many messages'); let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (m.o === 'hi' && !s.name) { const want = m.id ? String(m.id) : 'guest-' + ++guests; if (m.id && !ROOM.test(want)) return tell(s, { o: 'err', type: 'invalid-id' }); if (people.has(want)) return tell(s, { o: 'err', type: 'unavailable-id' }); s.name = want; people.set(want, s); return tell(s, { o: 'open', id: want }); }
    if (!s.name) return;
    if (m.o === 'con') { const to = people.get(String(m.to)); if (!to || to === s || s.links.size >= MOST.links || to.links.size >= MOST.links) return tell(s, { o: 'err', type: 'peer-unavailable', to: String(m.to).slice(0, 40), k: m.k }); const c = ++links; s.links.set(c, to); to.links.set(c, s); tell(to, { o: 'con', c, from: s.name }); return tell(s, { o: 'ok', c, k: m.k }); }
    if (m.o === 'msg') { const to = s.links.get(m.c); if (to) tell(to, { o: 'msg', c: m.c, d: m.d }); return; }
    if (m.o === 'bye') unlink(s, m.c);
  });
  s.on('close', () => { const n = (addresses.get(from) || 1) - 1; n ? addresses.set(from, n) : addresses.delete(from); if (people.get(s.name) === s) people.delete(s.name); for (const c of [...s.links.keys()]) unlink(s, c); });
});
setInterval(() => { for (const s of wss.clients) s.count = 0; }, 1000);
setInterval(() => { for (const s of wss.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 15000); // a headset that was switched off is noticed within half a minute
http.listen(PORT, () => console.log('PEARROT server is running on port ' + PORT));
