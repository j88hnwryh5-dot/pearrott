// The rules. There is no goal and no score: only you, the place, and whatever lives there. No graphics here.
import { Hunter } from './hunter.js';
import { Mimic } from './mimic.js';
import { clamp, makeRandom } from './math.js';

const OMENS = ['creak', 'creak', 'bushes', 'bushes', 'whisper', 'scratch', 'howl'];

/** Mixes a difficulty level into the normal numbers. which = 'both', 'monster', 'mimic' or 'none'. */
export function tuned(settings, level = 'normal', which = 'both') {
  const d = settings.difficulty[level] || {}; return { hunter: { ...settings.hunter, ...d.hunter, enabled: which === 'both' || which === 'monster' }, mimic: { ...settings.mimic, ...d.mimic, enabled: which === 'both' || which === 'mimic' } };
}

export class Game {
  /** settings = hunter numbers; mimic = mimic numbers, or nothing for no mimic. */
  constructor(solid, settings, mimic = null) { this.s = settings; this.hunter = new Hunter(solid, settings); this.mimic = mimic && mimic.enabled ? new Mimic(solid, mimic) : null; this.rnd = makeRandom(4242); this.restart(); }

  restart() { this.phase = 'play'; this.caught = 0; this.noise = 0; this.calm = this.s.firstWake; this.first = true; this.rage = 0; this.stillness = 0; this.last = null; this.omen = 12; this.blackout = 80; this.dark = 0; this.hunter.bury(); if (this.mimic) this.mimic.leave(this.mimic.s.arriveAfter); }

  /** player = { head, look:[x,y,z]|undefined, loud, pears: PearPhysics|undefined } -> events for sound and visuals. */
  update(dt, player) {
    const events = [], h = this.hunter, s = this.s, p = player.head; this.noise = Math.max(this.noise - dt * 1.6, Math.min(player.loud, 1), 0);
    if (this.phase === 'caught') { if ((this.pause -= dt) <= 0) { this.phase = 'play'; this.calm = s.wakeAfterCatch; events.push({ type: 'resume' }); } return events; }
    // Holding still makes you much harder to spot.
    const moved = this.last ? Math.hypot(...p.map((v, i) => v - this.last[i])) / dt : 0; this.last = [...p]; this.stillness = moved > 0.35 || this.noise > 0.15 ? Math.max(this.stillness - dt * 3, 0) : Math.min(this.stillness + dt / 1.5, 1);
    this.haunt(dt, p, events); if (player.pears) this.pears(player.pears, p, events);
    if (this.mimic) for (const e of this.mimic.update(dt, [{ head: p, look: player.look, noise: this.noise, hands: player.hands }], s.enabled ? h : null)) { if (e.type === 'catch') return this.catch('mimic', events); events.push(e); }
    if (!s.enabled) return events;

    if (h.state === 'buried' && (this.calm -= dt) <= 0) { h.wake(p, this.first ? null : player.look); this.first = false; events.push({ type: 'wake', at: [h.pos[0], h.dug, h.pos[2]] }); }
    if (h.state !== 'buried') this.rage = Math.min(this.rage + dt / s.rageTime, 1); // it gets faster the longer you last
    for (const e of h.update(dt, { head: p, look: player.look, noise: this.noise, stillness: this.stillness }, this.rage)) {
      if (e.type === 'catch') return this.catch('hunter', events);
      if (e.type === 'sunk') this.calm = 5 + this.rnd() * 9; events.push(e);
    }
    return events;
  }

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
  danger(head) { const h = this.hunter, m = this.mimic; if (this.phase !== 'play') return 0; if (m && m.state === 'attack') return Math.max(0.55, 1 - Math.hypot(...m.head.map((v, i) => v - head[i])) / 9); if (h.state === 'buried') return 0; return Math.max(0, 1 - Math.hypot(...h.pos.map((v, i) => v - head[i])) / 9) * (h.state === 'hunt' ? 1 : 0.7); }
}
