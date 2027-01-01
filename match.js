// The referee. The room's host runs this and everybody else only receives its public view, so all headsets agree.
// No graphics here. Modes: 'hunt' (one player is the monster), 'imposter' (one secretly is) and 'sandbox'.
import { clamp, makeRandom } from './math.js';

export const RULES = { hide: 20, hunt: 300, roles: 8, imposter: 480, meeting: 50, verdict: 7, end: 11, guard: 2.5, hearts: 2, firstKill: 15, killRest: 15, veil: 6, veilRest: 16, needed: { hunt: 2, imposter: 3, sandbox: 1 } };
export const MODES = ['hunt', 'imposter', 'sandbox'], MODE_NAMES = { free: 'FREE PLAY', hunt: 'BE THE MONSTER', imposter: 'IMPOSTER', sandbox: 'SANDBOX' };
const PHASES = ['idle', 'hide', 'roles', 'play', 'meeting', 'verdict', 'end'];
const empty = () => ({ m: 'free', p: 'idle', t: 0, z: 0, w: [], d: [], x: 0, s: 0, v: 0, h: {}, c: [], k: '', b: 0, o: 0, r: 0, g: '', n: 0, l: [] });
// m mode, p phase, t seconds left, z area, w who is playing, d dead, x the monster (only when everyone may know), s who is in monster shape,
// v invisible, h hearts, c who has voted, k why there is a meeting, b who called it, o voted out, r were they the one, g winners, n round number, l bodies

/** Anything that arrives from outside is checked field by field. */
export function cleanView(v) {
  const e = empty(); if (!v || typeof v !== 'object') return e; const id = n => clamp(n | 0, 0, 9999), ids = a => (Array.isArray(a) ? a.slice(0, 8).map(id) : []); e.m = ['free', ...MODES].includes(v.m) ? v.m : 'free'; e.p = PHASES.includes(v.p) ? v.p : 'idle'; e.t = clamp(+v.t || 0, 0, 999); e.z = clamp(v.z | 0, 0, 6); e.w = ids(v.w); e.d = ids(v.d); e.c = ids(v.c); for (const k of ['x', 's', 'b', 'o', 'r', 'n']) e[k] = id(v[k]); e.v = v.v ? 1 : 0; e.k = ['bell', 'body'].includes(v.k) ? v.k : ''; e.g = ['birds', 'monster', 'nobody'].includes(v.g) ? v.g : '';
  for (const [k, n] of Object.entries(v.h || {}).slice(0, 8)) e.h[id(k)] = clamp(n | 0, 0, 9); e.l = Array.isArray(v.l) ? v.l.slice(0, 8).filter(b => Array.isArray(b) && b.length === 4 && b.every(Number.isFinite)).map(b => [id(b[0]), ...b.slice(1).map(q => clamp(q, -200, 200))]) : []; return e;
}

export class Match {
  constructor(seed = Date.now()) { this.rnd = makeRandom(seed); this.v = empty(); this.secret = 0; this.last = 0; this.changed = true; this.votes = {}; this.rung = new Set(); this.round = 0; }
  get running() { return !['free', 'sandbox'].includes(this.v.m) && this.v.p !== 'idle'; }
  alive(id) { return this.v.w.includes(id) && !this.v.d.includes(id); }
  get living() { return this.v.w.filter(i => !this.v.d.includes(i)); }
  set(p, t) { this.v.p = p; this.v.t = t; this.changed = true; }

  /** players = ids in the room. Returns '' or the reason it cannot start. */
  start(mode, players, zone, forms = {}) {
    if (!MODES.includes(mode)) return 'PICK A MODE FIRST'; if (players.length < RULES.needed[mode]) return `NEEDS ${RULES.needed[mode]} OR MORE PLAYERS`; this.v = empty(); this.round++; this.v.n = this.round; this.v.m = mode; this.v.z = zone; this.secret = 0; this.changed = true; if (mode === 'sandbox') { this.v.p = 'play'; return ''; }
    const pool = players.length > 1 ? players.filter(i => i !== this.last) : players; this.secret = this.last = pool[Math.floor(this.rnd() * pool.length)]; this.forms = forms; this.v.w = [...players]; this.guard = {}; this.rest = RULES.firstKill; this.veilRest = 0; this.veil = 0; this.rung = new Set(); this.playLeft = RULES[mode];
    if (mode === 'hunt') { this.v.x = this.v.s = this.secret; for (const i of players) if (i !== this.secret) this.v.h[i] = RULES.hearts; this.set('hide', RULES.hide); } else this.set('roles', RULES.roles); return '';
  }
  stop() { this.v = { ...empty(), n: this.round }; this.secret = 0; this.changed = true; }
  win(who) { this.v.g = who; this.v.x = this.secret; this.v.s = 0; this.v.v = 0; this.set('end', RULES.end); }
  /** Somebody left the room. */
  gone(id) { if (!this.running || !this.v.w.includes(id)) return; this.v.w = this.v.w.filter(i => i !== id); this.v.d = this.v.d.filter(i => i !== id); delete this.v.h[id]; delete this.votes[id]; this.changed = true; if (this.v.p !== 'end') { if (id === this.secret) this.win('birds'); else this.judge(); } }
  judge() { const birds = this.living.filter(i => i !== this.secret).length; if (this.v.p === 'end') return; if (!this.living.includes(this.secret)) return this.win('birds'); if (birds <= (this.v.m === 'imposter' ? 1 : 0)) this.win('monster'); }

  /** dt seconds have passed. */
  update(dt) {
    const v = this.v; if (!this.running) return; for (const k in this.guard) this.guard[k] -= dt; if (v.p === 'play') this.rest = Math.max(this.rest - dt, 0); this.veilRest = Math.max(this.veilRest - dt, 0); if (v.v && (this.veil -= dt) <= 0) { v.v = 0; this.changed = true; }
    v.t = Math.max(v.t - dt, 0); if (v.p === 'meeting' && v.c.length >= this.living.length) v.t = Math.min(v.t, 1.5); if (v.t > 0) return;
    if (v.p === 'hide' || v.p === 'roles') this.set('play', this.playLeft); else if (v.p === 'play') this.win('birds'); else if (v.p === 'meeting') this.count(); else if (v.p === 'verdict') { this.judge(); if (this.v.p === 'verdict') { v.k = ''; v.o = 0; this.rest = RULES.firstKill; this.set('play', this.playLeft); } } else if (v.p === 'end') this.stop();
  }
  /** Could by grab who right now? */
  open(by, who) { const v = this.v; return this.running && v.p === 'play' && by === this.secret && who !== by && this.alive(who) && v.s === by && !v.v && !(v.m === 'imposter' ? this.rest > 0 : this.guard[who] > 0); }
  /** by says its monster touched who. place = where who is. near = are they really close together? Returns 'hurt', 'dead' or ''. */
  hit(by, who, form, place, near = true) {
    const v = this.v; if (!this.running || v.p !== 'play' || by !== this.secret || who === by || !this.alive(who) || !near || v.s !== by || v.v) return '';
    if (v.m === 'imposter') { if (this.rest > 0) return ''; this.rest = RULES.killRest; } else { if (this.guard[who] > 0) return ''; if (form !== 'blind') { v.h[who]--; this.guard[who] = RULES.guard; } else v.h[who] = 0; if (v.h[who] > 0) { this.changed = true; return 'hurt'; } }
    v.d.push(who); if (v.m === 'imposter') v.l.push([who, ...place]); this.changed = true; this.playLeft = v.t; this.judge(); return 'dead';
  }
  /** The shapeshifter changes shape. */
  shift(id) { const v = this.v; if (v.m !== 'imposter' || v.p !== 'play' || id !== this.secret || !this.alive(id)) return false; v.s = v.s ? 0 : id; v.v = 0; this.changed = true; return true; }
  /** The Reaper fades away. */
  hide(id, form) { const v = this.v; if (v.p !== 'play' || id !== this.secret || v.s !== id || form !== 'reaper') return false; if (v.v) { v.v = 0; this.changed = true; return true; } if (this.veilRest > 0) return false; v.v = 1; this.veil = RULES.veil; this.veilRest = RULES.veil + RULES.veilRest; this.changed = true; return true; }
  /** body = whose body was found, or 0 for the bell, which everyone may ring once. */
  meet(id, body = 0) {
    const v = this.v; if (v.m !== 'imposter' || v.p !== 'play' || !this.alive(id)) return false; if (body ? !v.l.some(b => b[0] === body) : this.rung.has(id)) return false; if (!body) this.rung.add(id);
    this.playLeft = v.t; this.votes = {}; v.c = []; v.l = []; v.s = 0; v.v = 0; v.k = body ? 'body' : 'bell'; v.b = id; this.set('meeting', RULES.meeting); return true;
  }
  /** who = the player you suspect, or 0 to skip. One vote each. */
  vote(id, who) { const v = this.v; if (v.p !== 'meeting' || !this.alive(id) || v.c.includes(id) || (who && !this.alive(who))) return false; this.votes[id] = who; v.c.push(id); this.changed = true; return true; }
  count() {
    const v = this.v, n = {}; for (const i of this.living) if (this.votes[i] !== undefined) n[this.votes[i]] = (n[this.votes[i]] || 0) + 1; const top = Object.entries(n).sort((a, b) => b[1] - a[1]), out = top.length && (top.length < 2 || top[0][1] > top[1][1]) ? +top[0][0] : 0; // a tie sends nobody out
    v.o = out; v.r = out && out === this.secret ? 1 : 0; if (out) v.d.push(out); this.set('verdict', RULES.verdict);
  }
  view() { const v = this.v; return { ...v, t: Math.round(v.t * 10) / 10, w: [...v.w], d: [...v.d], c: [...v.c], h: { ...v.h }, l: v.l.map(b => b.map(q => Math.round(q * 100) / 100)) }; }
}
