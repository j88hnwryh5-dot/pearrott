// The rules. There is no goal and no score: only you, the place, and whatever lives there. No graphics here.
import { Hunter } from './hunter.js';
import { Mimic } from './mimic.js';
import { clamp, makeRandom } from './math.js';
import { shaped } from './kinds.js';

const OMENS = ['creak', 'creak', 'bushes', 'bushes', 'whisper', 'scratch', 'howl'];

/** What the monsters are left with when the only player is invisible: someone far too deep to see, hear or reach. */
const NOBODY = { id: -1, head: [0, -60, 0], look: [0, 0, -1], noise: 0, hands: [], stillness: 1 };

/** Mixes a difficulty level into the normal numbers. which = 'both', 'monster', 'mimic' or 'none'. kind = which monster: see kinds.js. */
export function tuned(settings, level = 'normal', which = 'both', kind = 'hunter') {
  const d = settings.difficulty[level] || {}; return { hunter: { ...shaped({ ...settings.hunter, ...d.hunter }, kind), enabled: which === 'both' || which === 'monster' }, mimic: { ...settings.mimic, ...d.mimic, enabled: which === 'both' || which === 'mimic' } };
}

export class Game {
  /** settings = hunter numbers; mimic = mimic numbers, or nothing for no mimic. */
  constructor(solid, settings, mimic = null, map = undefined) { this.s = settings; this.safe = this.unseen = this.frozen = false; /* set by the mod menu */ this.hunter = new Hunter(solid, settings, map); this.mimic = mimic && mimic.enabled ? new Mimic(solid, mimic, map) : null; this.rnd = makeRandom(4242); this.parts = { solid, map, mimic }; this.restart(); }

  /** Something else comes instead. s = its numbers, from tuned(). */
  swap(s) { this.s = s; this.hunter = new Hunter(this.parts.solid, s, this.parts.map, 77 + Math.floor(this.rnd() * 999)); this.first = true; this.rage = 0; }
  /** Lets the Mimic in, even if it was not going to come. */
  invite(s) { if (!this.mimic) this.mimic = new Mimic(this.parts.solid, s, this.parts.map); this.mimic.leave(0); }

  restart() { this.phase = 'play'; this.caught = 0; this.noise = 0; this.calm = this.s.firstWake; this.first = true; this.rage = 0; this.stillness = 0; this.last = null; this.omen = 12; this.blackout = 80; this.dark = 0; this.hunter.bury(); if (this.mimic) this.mimic.leave(this.mimic.s.arriveAfter); }

  /**
   * me = { id, head, look, loud, hands, pears }. others = the real players here with you: [{ id, head, look, loud, hands }].
   * Everything is in this area's own coordinates. Returns events for sound and visuals.
   */
  update(dt, me, others = []) {
    const events = [], h = this.hunter, s = this.s, p = me.head; if (this.frozen) { this.dark *= Math.exp(-dt); return events; } this.noise = Math.max(this.noise - dt * 1.6, Math.min(me.loud, 1), 0);
    if (this.phase === 'caught') { if ((this.pause -= dt) <= 0) { this.phase = 'play'; this.calm = s.wakeAfterCatch; events.push({ type: 'resume' }); } return events; }
    // Holding still makes you much harder to spot.
    const moved = this.last ? Math.hypot(...p.map((v, i) => v - this.last[i])) / dt : 0; this.last = [...p]; this.stillness = moved > 0.35 || this.noise > 0.15 ? Math.max(this.stillness - dt * 3, 0) : Math.min(this.stillness + dt / 1.5, 1);
    this.haunt(dt, p, events); const mine = { id: me.id, head: p, look: me.look, noise: this.noise, hands: me.hands, stillness: this.stillness, lit: me.lit, hidden: !!me.hidden }, all = [this.unseen ? NOBODY : mine, ...others.map(o => ({ ...o, noise: o.loud || 0, stillness: o.still || 0 }))]; if (me.pears) this.pears(me.pears, p, events);
    if (this.mimic) for (const e of this.mimic.update(dt, all, s.enabled ? h : null)) { if (e.type === 'catch') { if (this.mimic.target.id === mine.id && !this.safe) return this.catch('mimic', events); continue; } events.push(e); }
    if (!s.enabled) return events;

    const target = this.choose(all); if (h.state === 'buried' && (this.calm -= dt) <= 0) { h.wake(target === NOBODY ? p : target.head, this.first ? null : target.look); this.first = false; events.push({ type: 'wake', at: [h.pos[0], h.dug, h.pos[2]] }); }
    if (h.state !== 'buried') this.rage = Math.min(this.rage + dt / s.rageTime, 1); // it gets faster the longer you last
    for (const e of h.update(dt, target, this.rage, all)) {
      if (e.type === 'catch') { if (target === mine && !this.safe) return this.catch('hunter', events); continue; } // everybody else is caught on their own headset, where it is fair
      if (e.type === 'sunk') this.calm = 5 + this.rnd() * 9; if (e.type === 'spot' || e.type === 'lose') e.who = target.id; events.push(e);
    }
    if (target !== mine && !this.safe && !this.unseen && h.state === 'hunt' && !me.hidden && h.touches(p) && h.clear(h.head, p)) return this.catch('hunter', events); return events;
  }
  /** Who the monster is after: whoever is closest, but it does not drop a chase lightly. */
  choose(all) { const h = this.hunter; let best = all[0], top = 1e9; for (const q of all) { const d = Math.hypot(...q.head.map((v, i) => v - h.pos[i])) - (q.id === this.after ? (h.state === 'hunt' ? 5 : 1.5) : 0) - q.noise * 2; if (d < top) { top = d; best = q; } } this.after = best.id; return best; }
  /** Somebody else was caught: whatever got them goes away for a while. */
  caughtSomeone(by) { if (by === 'mimic') { if (this.mimic) this.mimic.leave(this.mimic.s.arriveAfter + 12); } else { this.hunter.bury(); this.calm = this.s.wakeAfterCatch; } }

  catch(by, events) { this.phase = 'caught'; this.caught++; this.rage = 0; this.pause = this.s.catchPause; this.hunter.bury(); if (this.mimic) this.mimic.leave(this.mimic.s.arriveAfter + 12); this.last = null; events.push({ type: 'caught', by }); return events; }

  /** Thrown pears: a landing one draws it away from you, a direct hit stuns it. */
  pears(physics, player, events) {
    const h = this.hunter, m = this.mimic;
    if (m && m.here) for (const q of physics.list) if (q.heldBy < 0 && Math.hypot(...q.vel) > 2.5 && m.gapTo3(q.pos) < 0.07) { const type = m.hit(q.vel); q.vel = q.vel.map(v => v * -0.25); if (type) events.push({ type: type === 'hurt' ? 'mimicHurt' : 'flinch', at: [...m.head] }); }
    for (const q of physics.list) if (q.heldBy < 0 && Math.hypot(...q.vel) > 2.5 && h.hittable && h.gap(q.pos, 0.12, true) < 0) {
      if (h.stagger(q.vel, player)) events.push({ type: 'hurt', at: [...h.head] }); q.vel = q.vel.map(v => v * -0.25); }
    for (const hit of physics.impacts) { events.push({ type: 'thud', at: hit.pos, speed: hit.speed }); if (h.hearAt(hit.pos, clamp(hit.speed / 5, 0.35, 1) * 14)) events.push({ type: 'hear', at: [...h.head] }); }
  }

  /** The place plays tricks: distant noises, and now and then the lanterns fail. */
  haunt(dt, p, events) {
    if ((this.omen -= dt) <= 0) { this.omen = this.s.omenEvery[0] + this.rnd() * (this.s.omenEvery[1] - this.s.omenEvery[0]); const a = this.rnd() * 6.283, r = 4 + this.rnd() * 6; events.push({ type: 'omen', kind: OMENS[Math.floor(this.rnd() * OMENS.length)], at: [p[0] + Math.cos(a) * r, p[1] + this.rnd() * 1.5, p[2] + Math.sin(a) * r] }); }
    this.blackout -= dt; if (this.blackout <= 0 && !this.failing) { this.failing = true; events.push({ type: 'blackout' }); } if (this.blackout < -7) { this.failing = false; this.blackout = 70 + this.rnd() * 60; }
    this.dark += ((this.failing ? 1 : 0) - this.dark) * (1 - Math.exp(-(this.failing ? 1.6 : 0.9) * dt)); // always a slow fade, never a flash
  }

  /** 0 = far away or asleep, 1 = on top of you. Drives lanterns, heartbeat and dread. */
  danger(head) { return this.phase === 'play' ? danger(head, this.hunter, this.mimic) : 0; }
}
export function danger(head, h, m) { if (m && m.state === 'attack') return Math.max(0.55, 1 - Math.hypot(...m.head.map((v, i) => v - head[i])) / 9); if (h.state === 'buried') return 0; return Math.max(0, 1 - Math.hypot(...h.pos.map((v, i) => v - head[i])) / 9) * (h.state === 'hunt' ? 1 : 0.7); }
