// Who proves to be an owner or an admin, and the rules for grabbing and tearing. Pure logic, no graphics. Only the host's headset runs these rules.
const scramble = s => { let a = 2166136261; for (const c of 'pearrot:' + s) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619) >>> 0; } return a; };
/** The secret code becomes a longer key, kept in your save and shown only to a room's host. A toy lock: see README. */
export const ownerKey = code => [1, 2, 3].map(i => scramble('owner' + i + code + i * 7).toString(36)).join('');
/** What a key makes you: 'owner', 'admin' or ''. */
export const keyRole = k => (typeof k === 'string' && k.length < 40 && { 3292406668: 'owner', 976570592: 'admin' }[scramble('lock' + k)]) || '';
export const isOwnerKey = k => keyRole(k) === 'owner';

export const GRIP = { hold: 3.5, shakes: 6, rest: 4, pull: 0.34, near: 4.2, guard: 2.5, heal: 25 };

/** One monster holding one bird. */
export class Grip {
  constructor() { this.now = null; this.rest = {}; this.changed = false; }
  get who() { return this.now ? this.now.who : 0; }
  get by() { return this.now ? this.now.by : 0; }
  grab(by, who) { if (this.now || by === who || this.rest[who] > 0) return false; this.now = { by, who, t: GRIP.hold, shakes: 0 }; this.changed = true; return true; }
  /** The bird gets away, and cannot be grabbed again for a few seconds. */
  free() { if (!this.now) return false; this.rest[this.now.who] = GRIP.rest; this.now = null; this.changed = true; return true; }
  shake(who) { if (this.who !== who) return false; return ++this.now.shakes >= GRIP.shakes ? this.free() : false; }
  /** Returns who is torn, or 0. */
  rip(by) { if (this.by !== by) return 0; const w = this.now.who; this.now = null; this.changed = true; return w; }
  gone(id) { if (this.now && (this.by === id || this.who === id)) { this.now = null; this.changed = true; } delete this.rest[id]; }
  update(dt) { for (const k in this.rest) if ((this.rest[k] -= dt) <= 0) delete this.rest[k]; if (this.now && (this.now.t -= dt) <= 0) this.free(); }
}

/** Hearts while there is no match: an owner has turned into a monster in free play. */
export class Wild {
  constructor() { this.hearts = {}; }
  /** Returns 'hurt', 'dead' or ''. */
  hit(who, form) { const h = this.hearts[who] || (this.hearts[who] = { n: 2, guard: 0, t: 0 }); if (h.guard > 0) return ''; h.guard = GRIP.guard; h.t = GRIP.heal; h.n = form === 'blind' ? 0 : h.n - 1; if (h.n > 0) return 'hurt'; this.fell(who); return 'dead'; }
  /** Nothing more for a moment: it has just lost an arm. */
  spare(who) { const h = this.hearts[who] || (this.hearts[who] = { n: 2, guard: 0, t: 0 }); h.guard = GRIP.guard; h.t = Math.max(h.t, GRIP.heal); }
  /** A little peace after waking up in the lobby. */
  fell(who) { this.hearts[who] = { n: 2, guard: 5, t: 6 }; }
  safe(who) { return !!(this.hearts[who] && this.hearts[who].guard > 0); }
  update(dt) { for (const k in this.hearts) { const h = this.hearts[k]; h.guard -= dt; if ((h.t -= dt) <= 0) delete this.hearts[k]; } }
}
