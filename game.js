// The rules: find every golden pear, do not get caught. No graphics here.
import { Hunter } from './hunter.js';
import { GOLD_SPOTS } from './level.js';

export class Game {
  constructor(solid, settings) {
    this.s = settings; this.hunter = new Hunter(solid, settings);
    this.pears = GOLD_SPOTS.map(([x, z, from]) => ({ pos: [x, this.hunter.surface(x, z, from) + 0.27, z], taken: false }));
    this.restart();
  }
  get found() { return this.pears.filter(p => p.taken).length; }

  restart() { this.phase = 'play'; this.time = 0; this.caught = 0; this.noise = 0; this.hold = 0; this.calm = this.s.firstWake; for (const p of this.pears) p.taken = false; this.hunter.bury(); this.hinted = false; }

  /** player = { head, hands:[pos|null], grips:[0..1], loud } -> list of events for sound, text and visuals. */
  update(dt, player) {
    const events = []; this.time += dt; this.noise = Math.max(this.noise - dt * 1.6, Math.min(player.loud, 1), 0);
    if (!this.hinted) { this.hinted = true; events.push({ type: 'begin' }); }
    if (this.phase === 'caught') { // dark pause, then back to the start with your pears kept
      if ((this.pause -= dt) <= 0) { this.phase = 'play'; this.calm = this.s.wakeAfterCatch; events.push({ type: 'resume' }); }
      return events;
    }
    if (this.phase === 'won') {
      if (this.hunter.state !== 'buried') this.hunter.update(dt, { head: player.head, noise: 0 });
      this.hold = player.grips[0] > 0.7 && player.grips[1] > 0.7 ? this.hold + dt : 0; if (this.time > 3 && this.hold > 0.8) { this.restart(); events.push({ type: 'restart' }); } return events;
    }
    for (const p of this.pears) {
      if (p.taken || !(Math.hypot(...p.pos.map((v, i) => v - player.head[i])) < 0.42 || player.hands.some(h => h && Math.hypot(...p.pos.map((v, i) => v - h[i])) < 0.27))) continue;
      p.taken = true; events.push({ type: 'pear', at: p.pos, found: this.found, total: this.pears.length });
      if (this.found === this.pears.length) { this.phase = 'won'; this.time = 0; if (this.hunter.state !== 'buried') { this.hunter.state = 'sinking'; this.hunter.rise = 1; } events.push({ type: 'won' }); return events; }
    }
    if (this.s.enabled) {
      if (this.hunter.state === 'buried' && (this.calm -= dt) <= 0) { this.hunter.wake(player.head); events.push({ type: 'wake', at: [...this.hunter.pos] }); }
      for (const e of this.hunter.update(dt, { head: player.head, noise: this.noise }, this.found / this.pears.length, this.pears.filter(p => !p.taken).map(p => [p.pos[0], p.pos[2]]))) {
        if (e.type === 'catch') { this.phase = 'caught'; this.caught++; this.pause = this.s.catchPause; this.hunter.bury(); events.push({ type: 'caught' }); return events; }
        events.push(e);
      }
    }
    return events;
  }

  /** 0 = far away or asleep, 1 = on top of you. Drives lanterns, heartbeat and dread. */
  danger(head) { const h = this.hunter; if (h.state === 'buried' || this.phase !== 'play') return 0; return Math.max(0, 1 - Math.hypot(...h.pos.map((v, i) => v - head[i])) / 9) * (h.state === 'hunt' ? 1 : 0.7); }
}
