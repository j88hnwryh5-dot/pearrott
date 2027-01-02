// The hunter's brain and gait. Pure logic: it finds its way, looks, listens, and
// plants its hands on the real ground. It has no legs: it walks on its two long arms. Drawing it is hunterbody.js's job.
import { clamp, gradient, makeRandom } from './math.js';
import { MAP } from './level.js';
import { slide } from './bump.js';
import { wield } from './specials.js';

const ARMS = [1.12, -1.12]; // where each arm reaches, in radians from straight ahead: blade arm, clawed arm
const IDLES = ['listen', 'twitch', 'sniff', 'crack'];
const WIND_UP = 0.34, LEAP = 0.26, RECOVER = 0.6; // the three parts of its attack, in seconds

export class Hunter {
  constructor(solid, settings, map = MAP, seed = 77) {
    this.map = map;    this.solid = solid; this.s = settings; this.rnd = makeRandom(seed); this.n = [0, 0, 0]; this.nav = this.map.getNav(); this.field = new Float32Array(this.nav.nodes.length).fill(1e9); this.area = this.nav.area;
    this.diggable = this.nav.nodes.map((p, i) => i).filter(i => { const p = this.nav.nodes[i]; return solid(p.x, p.y - 1, p.z) < 0 && p.y < 2.4; }); // real ground, never an upstairs floor
    this.pos = [0, -3, 0]; this.vel = [0, 0]; this.yaw = 0; this.head = [0, -3, 0]; this.feet = ARMS.map(a => ({ a, pos: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1 }));
    this.bury();
  }

  bury() { this.state = 'buried'; this.run = -1; this.climbing = false; this.spot = null; this.cast = this.charge = -1; this.recharge = undefined; this.mark = null; this.aware = 0; this.unseen = 0; this.stretch = 0; this.rise = 0; this.lean = 0.25; this.sees = false; this.think = 0; this.goal = null; this.wait = 0; this.stun = 0; this.guard = 0; this.frozen = false; this.stared = 0; this.roam = 0; this.grab = 0; this.attack = -1; this.rest = 0; this.idle = null; this.hides = []; this.peek = 0; this.roll = 0; this.here = 0; this.open = false; this.knows = false; this.hop = 0; this.beat = 0; this.gone = false; this.fading = 6; this.claw = [...this.pos]; this.pos[1] = -4; this.head = [...this.pos]; }

  get kind() { return (this.s && this.s.kind) || 'hunter'; }
  /** Every solid part as a capsule [from, to, radius], matching the model. The arms only matter while it hunts. */
  hitboxes(arms = true) {
    if (this.s && this.s.body) { // the upright kinds: a body below the eyes, and whichever hand is reaching for you
      const h = this.head, b = Math.sin(this.yaw) * 0.1, d = Math.cos(this.yaw) * 0.1, list = this.s.body.map(([y0, y1, r]) => [[h[0] + b, h[1] + y0, h[2] + d], [h[0] + b, h[1] + y1, h[2] + d], r]); if (arms && this.grab > 0.3) list.push([this.claw, [h[0] + b, h[1] - 0.35, h[2] + d], 0.05]); return list;
    }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), L = Math.sin(this.lean), U = Math.cos(this.lean), p = this.pos, R = Math.sin(this.roll), K = Math.cos(this.roll), part = (a, b) => { const side = a * K - b * R, up = a * R + b * K; return [p[0] + side * c - s * up * L, p[1] + up * U, p[2] - side * s - c * up * L]; };
    const chest = part(0, 0.36), list = [[part(0, -0.5), chest, 0.22], [chest, this.head, 0.09], [this.head, [this.head[0], this.head[1] - 0.12, this.head[2]], 0.19]];
    if (arms) this.feet.forEach((f, i) => { const side = i ? -1 : 1, tip = i ? this.claw : f.pos, shoulder = part(side * 0.29, 0.39), k = 1 + this.stretch * 0.16, wrist = i && this.grab > 0.3 ? tip.map((v, a) => v + (shoulder[a] - v) * 0.35) : [tip[0] + side * c * 0.2, tip[1] + 0.7 * k, tip[2] - side * s * 0.2]; list.push([tip, wrist, 0.05], [wrist, shoulder, 0.05]); });
    return list;
  }
  /** Gap between a ball (a head, a body, a pear) and the nearest part of it. Below 0 means touching. */
  gap(at, radius, arms) {
    let best = 9; for (const [a, b, r] of this.hitboxes(arms)) { const d = b.map((v, i) => v - a[i]), q = at.map((v, i) => v - a[i]), t = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1), 0, 1); best = Math.min(best, Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t) - r - radius); } return best;
  }
  /** Touching you: your head or your body. */
  touches(p) { return this.gap(p, 0.13, this.state === 'hunt') < 0 || this.gap([p[0], p[1] - 0.3, p[2]], 0.18, false) < 0; }

  get hittable() { return !['buried', 'rising', 'sinking'].includes(this.state); }

  /** Climbs out of the ground: far away the first time, afterwards close behind you. */
  wake(player, look = null) {
    let best = this.diggable[0], top = -1e9; for (let t = 0; t < 90; t++) { const c = this.diggable[Math.floor(this.rnd() * this.diggable.length)], p = this.nav.nodes[c], dx = p.x - player[0], dz = p.z - player[2], d = Math.hypot(dx, dz), score = (look ? -Math.abs(d - 7.5) - 5 * (dx * look[0] + dz * look[2]) / (d || 1) : Math.min(d, 20)) - Math.abs(p.y - player[1]) * 0.8; if (score > top) { top = score; best = c; } }
    const p = this.nav.point(best), g = p[1]; this.pos = [p[0], g + this.s.standHeight, p[2]]; this.here = best; this.dug = g; this.vel = [0, 0]; this.yaw = Math.atan2(-(player[0] - p[0]), -(player[2] - p[2])); this.state = 'rising'; if (this.s.drops) { let u = 0; while (u < 3.4 && this.solid(p[0], g + this.s.standHeight + u + 0.35, p[2]) > 0.12) u += 0.1; this.above = Math.max(u, 0.4); } this.rise = 0; this.stretch = 0; this.aware = 0;
    for (const f of this.feet) { f.pos = this.footTarget(f); f.t = 1; }
    this.pos[1] = g - 1.6; this.head = [this.pos[0], this.pos[1], this.pos[2]]; // arms are out first, then the body hauls itself up
  }

  /** Works out the way to a place, on any floor. */
  plan(x, y, z) { this.nav.spread(this.nav.nearest(x, y, z), this.field, this.here); }
  /** Aims for the floor underneath a point, so it can follow you when you are flying. */
  seek(p) { this.goal = [p[0], this.surface(p[0], p[2], p[1]), p[2]]; }

  /** Height of whatever is underneath a point: ground, boulder, table or upstairs floor. */
  surface(x, z, from) { let y = from; for (let i = 0; i < 70; i++) { const d = this.solid(x, y, z); if (d < 0.015) break; y -= Math.max(d * 0.9, 0.015); if (y < -3) break; } return y; }

  /** Is there a clear line between two points? Stones, trunks and the log all block it. */
  clear(a, b) {
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); let t = 0.2;
    while (t < l - 0.2) { const h = this.solid(a[0] + d[0] / l * t, a[1] + d[1] / l * t, a[2] + d[2] / l * t); if (h < 0.03) return false; t += Math.max(h * 0.9, 0.05); }
    return true;
  }

  /** Could its legs get there in a straight line? */
  lane([x, , z], room = 0.12) { const y = this.nav.nodes[this.here].y, a = this.pos; return [0.5, 0.78, 1.05].every(h => { const l = Math.hypot(x - a[0], z - a[2]), n = Math.ceil(l / 0.15) || 1; for (let i = 1; i < n; i++) if (this.solid(a[0] + (x - a[0]) * i / n, y + h, a[2] + (z - a[2]) * i / n) < room) return false; return true; }); }
  /** Moves its body, which is solid from its shins to its chest (and all the way up its legs when they are stretched). */
  slip(dx, dz, floor, vel) { const thin = this.squeeze > 0, list = [[this.pos[1], thin ? (this.jams > 1 ? 0.06 : 0.2) : 0.4]]; for (let y = floor + 0.5; y < this.pos[1] - 0.25; y += 0.55) list.push([y, thin ? 0.03 : 0.15]); slide(this.solid, this.pos, dx, dz, list, vel); }

  /** Something made a noise over there. Returns true if it goes to look. */
  hearAt(at, range) {
    if (!this.hittable || this.sees || this.stun > 0 || Math.hypot(at[0] - this.pos[0], at[2] - this.pos[2]) > range) return false;
    this.state = 'search'; this.goal = [...at]; this.hides = []; this.idle = null; this.wait = this.s.searchTime; this.think = 1.2; this.plan(...this.goal); this.aware = Math.min(this.aware, 0.5); return true;
  }
  /** Hit by a thrown pear: it reels back and loses track of you. It cannot be stunned again straight away. */
  stagger(push, player) {
    if (this.guard > 0) return false; const l = Math.hypot(push[0], push[2]) || 1; this.stun = this.s.stunTime; this.guard = this.s.stunTime + this.s.stunRest; this.vel = [push[0] / l * 2.2, push[2] / l * 2.2];
    this.state = 'search'; this.aware = 0; this.stretch *= 0.5; this.wait = this.s.searchTime; this.seek(player); this.attack = -1; this.idle = null; this.think = 1.2; this.plan(...this.goal); return true;
  }

  /** Is this player looking straight at it? */
  watchedBy(q, far) { const k = q.look, h = this.head, dx = h[0] - q.head[0], dy = h[1] - q.head[1], dz = h[2] - q.head[2], l = Math.hypot(dx, dy, dz) || 1; return !!k && l < far && (dx * k[0] + dy * k[1] + dz * k[2]) / l > 0.8 && (this.clear(q.head, h) || this.clear(q.head, this.pos)); }

  /** watchers = everybody in the area. See live() for the rest. */
  update(dt, player, anger = 0, watchers = [player]) {
    const s = this.s, was = this.hop; this.pos[1] -= was; this.head[1] -= was; this.gait = 1;
    if (s.hop && this.state !== 'buried' && this.state !== 'rising' && this.state !== 'sinking') { // squats, then springs
      const long = s.hop * (this.state === 'hunt' ? 0.82 : 1.25), before = this.beat; this.beat = (this.beat + dt / long) % 1; const up = clamp((this.beat - 0.45) / 0.55, 0, 1); this.gait = this.beat < 0.45 ? 0 : 1.9; this.hop = this.stun > 0 || (Math.hypot(...this.vel) < 0.12 && !this.hop) ? 0 : Math.sin(up * Math.PI) * (this.state === 'hunt' ? 0.75 : 0.4); this.landed = this.beat < before && Math.hypot(...this.vel) > 0.2;
    } else this.hop = 0;
    if (s.veil) { const calm = this.state === 'stalk' || this.state === 'search'; this.fading -= dt; if (!calm || this.stun > 0) { this.gone = false; this.fading = Math.max(this.fading, 3); } else if (this.fading <= 0) { this.gone = !this.gone; this.fading = this.gone ? 8 : 7; } }
    const ev = this.live(dt, player, anger, watchers); if (this.landed) { this.landed = false; ev.push({ type: 'stomp', at: [...this.pos] }); } if (s.veil && (this.gone !== this.shown)) { this.shown = this.gone; ev.push({ type: 'veil', at: [...this.head] }); }
    if (this.state !== 'buried') { this.pos[1] += this.hop; this.head[1] += this.hop; } return ev;
  }

  /** player = { head, look, noise 0..1, stillness 0..1, hidden }, anger 0..1 makes it faster. Returns events. */
  live(dt, player, anger, watchers) {
    const s = this.s, events = [], p = player.head; if (this.state === 'buried') return events;
    if (this.state === 'rising' || this.state === 'sinking') {
      this.rise = clamp(this.rise + (this.state === 'rising' ? dt / 2.2 : -dt / 2.5), 0, 1); const g = this.dug; if (s.drops) { const h = Math.min(this.above ?? 2.6, 3.4), e = this.rise * this.rise * (3 - 2 * this.rise); this.pos[1] = g + s.standHeight + (1 - e) * h; } else this.pos[1] = g - 1.6 + this.rise * (1.6 + s.standHeight); this.poseHead(p, dt, false);
      if (this.state === 'rising' && this.rise >= 1) this.state = 'stalk'; if (this.state === 'sinking' && this.rise <= 0) { this.bury(); events.push({ type: 'sunk' }); } return events;
    }
    this.guard = Math.max(this.guard - dt, 0); this.rest = Math.max(this.rest - dt, 0); this.here = this.nav.nearest(this.pos[0], this.pos[1] - s.standHeight - this.stretch, this.pos[2]);
    if (this.stun > 0) { this.run = -1; this.cast = this.charge = -1; this.stun -= dt; const k = Math.exp(-5 * dt); this.vel[0] *= k; this.vel[1] *= k; this.slip(this.vel[0] * dt, this.vel[1] * dt, this.nav.nodes[this.here].y, this.vel); this.poseHead(p, dt, false); this.walk(dt, events); return events; }
    const dx = p[0] - this.pos[0], dz = p[2] - this.pos[2], flat = Math.hypot(dx, dz), dist = Math.hypot(flat, p[1] - this.pos[1]);

    // LOOK. Being behind it, far away or behind something solid keeps you hidden.
    const facing = (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / (flat || 1), still = player.stillness || 0, inView = s.sightless ? dist < 1.3 || (player.noise > 0.1 && dist < player.noise * s.hearingRange * 0.8) : s.motion && still > 0.7 ? false : dist < s.sightRange * (player.lit || 1) * (1 - 0.5 * still) && (facing > s.sightCone || dist < 2.2);
    this.sees = inView && this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p); this.open = dist < 3 && (this.sees || this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p) || this.clear(this.head, p)); if (s.motion && !this.sees && still > 0.7) this.open = false; /* she brushes straight past you */ // open = nothing solid between you, so it can touch you
    // HIDING. Inside a den you are out of sight, unless it saw you climb in, hears you, or looks inside while you fidget.
    this.seenAgo = this.sees && !player.hidden ? 0 : (this.seenAgo ?? 9) + dt; if (!player.hidden) this.knows = false; else if (!this.knows && ((this.state === 'hunt' && this.seenAgo < 1 && this.sees) || (player.noise > 0.35 && dist < 5) || (this.idle && this.idle.kind === 'peer' && dist < (s.opens ? 2.9 : 2.2) && (s.opens || still < 0.6)))) { this.knows = true; events.push({ type: 'found', at: [...this.head] }); this.aware = 1; this.state = 'hunt'; this.unseen = 0; }
    if (player.hidden && !this.knows) { this.sees = this.open = false; if (this.state === 'hunt') this.unseen += dt * 2; }
    if (player.hidden && this.knows) { this.sees = true; this.dragged = dist < 1.6 ? (this.dragged || 0) + dt : 0; if (this.dragged > 0.7) { this.dragged = 0; events.push({ type: 'catch' }); return events; } }
    this.aware = clamp(this.aware + (this.sees ? dt / (0.25 + dist * 0.1) * (1 - 0.6 * still) * (this.frozen ? 0.15 : 1) : -dt * 0.35), 0, 1);
    if (this.sees && this.aware >= 1 && this.state !== 'hunt') { this.state = 'hunt'; events.push({ type: 'spot', at: [...this.head] }); }
    // STATUE. While it is stalking you it stops dead whenever you look at it. Stare too long and it charges.
    const look = player.look, watched = s.statue === 'copycat' ? this.copies(dt, player, watchers, dist) : s.statue === 'always' ? watchers.some(q => !q.hidden && this.watchedBy(q, 20)) : s.statue === 'stalk' && look && !player.hidden && this.state === 'stalk' && dist < 13 && -(dx * look[0] + (p[1] - this.head[1]) * look[1] + dz * look[2]) / (Math.hypot(dx, p[1] - this.head[1], dz) || 1) > 0.86 && this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p);
    if (watched) this.idle = null; if (watched && !this.frozen) events.push({ type: 'freeze', at: [...this.head] }); this.frozen = !!watched; this.stared = watched ? this.stared + dt : Math.max(this.stared - dt * 0.5, 0);
    if (watched && s.statue !== 'always' && s.statue !== 'copycat' && this.stared > s.patience) { this.frozen = false; this.stared = 0; this.aware = 1; this.state = 'hunt'; this.unseen = 0; events.push({ type: 'spot', at: [...this.head] }); }
    if (this.frozen) { this.vel = [0, 0]; this.attack = -1; if (this.open && this.touches(p)) events.push({ type: 'catch' }); return events; } // do not hug the statue
    // BURROW. If it cannot find you it sinks away, and comes up somewhere worse.
    this.roam = this.state === 'stalk' && this.aware < 0.2 ? this.roam + dt : 0; if (this.roam > s.burrowAfter && this.solid(this.pos[0], this.nav.nodes[this.here].y - 1, this.pos[2]) < 0 && this.stretch < 0.05 && this.nav.nodes[this.here].y < 2.4) { this.dug = this.pos[1] - s.standHeight; if (s.drops) { let u = 0; while (u < 3.4 && this.solid(this.pos[0], this.pos[1] + u + 0.35, this.pos[2]) > 0.12) u += 0.1; this.above = Math.max(u, 0.4); } this.idle = null; this.state = 'sinking'; this.rise = 1; this.roam = 0; events.push({ type: 'sink', at: [...this.pos] }); return events; }
    // SCENT. Some things do not need to see you. Every so often it simply knows, and turns towards you.
    if (s.scent && this.state !== 'hunt' && (this.nose = (this.nose ?? s.scent) - dt) <= 0) { this.nose = s.scent * (0.8 + this.rnd() * 0.4); if (!player.hidden && p[1] > -20) { events.push({ type: 'hear', at: [...this.head] }); this.state = 'search'; this.seek(p); this.hides = []; this.idle = null; this.wait = 2; this.think = 0; } }
    // LISTEN. Hard slaps and flaps carry; slow, gentle movement does not.
    if (this.state !== 'hunt' && !(this.state === 'search' && this.wait > s.searchTime - 1) && player.noise > 0.12 && dist < player.noise * s.hearingRange) { if (this.state !== 'search') events.push({ type: 'hear', at: [...this.head] }); this.state = 'search'; this.seek([p[0] + this.rnd() - 0.5, p[1], p[2] + this.rnd() - 0.5]); this.hides = this.hidingPlaces(this.goal); this.idle = null; this.wait = s.searchTime; this.think = 1.2; this.plan(...this.goal); }

    if (this.state === 'hunt') {
      this.idle = null; if (this.sees || this.open) { this.unseen = 0; this.seek(p); } else if ((this.unseen += dt) > s.loseTime) { this.state = 'search'; this.hides = this.hidingPlaces(this.goal); this.wait = s.searchTime; this.aware = 0.4; events.push({ type: 'lose', at: [...this.head] }); }
    } else {
      const there = !this.goal || (Math.hypot(this.goal[0] - this.pos[0], this.goal[2] - this.pos[2]) < 0.9 && Math.abs(this.goal[1] - this.nav.nodes[this.here].y) < 1.2) || this.field[this.here] < 1.5;
      if (this.state === 'search' && !this.hides.length && !this.checking && (this.wait -= dt) <= 0) { this.state = 'stalk'; this.goal = null; }
      if (this.idle) { if ((this.idle.t -= dt) <= 0) { this.idle = null; this.checking = false; } }
      else if (there || !this.goal) this.choose(p, events);
    }
    if (!this.goal) this.goal = this.nav.point(this.here);
    if ((this.think -= dt) <= 0) { this.plan(...this.goal); this.think = this.state === 'hunt' ? 0.3 : 1.2; }

    // Perched or hovering out of reach? Its legs simply keep growing.
    if (this.state !== 'hunt' || this.sees || this.open || !this.spot) this.spot = [...p]; const ax = this.spot[0] - this.pos[0], az = this.spot[2] - this.pos[2], away = Math.hypot(ax, az); // once you are out of sight it only knows where it LAST saw you
    const above = this.spot[1] - this.pos[1], over = this.state === 'hunt' && this.goal[1] > this.nav.nodes[this.here].y + 1.2, beside = this.field[this.here] < 1.5, hungry = this.state === 'hunt' && (away < 4 || (over && beside)) && above > 0.1 && this.solid(this.pos[0], this.pos[1] + 1.15, this.pos[2]) > 0.25;
    this.stretch = clamp(this.stretch + (hungry ? s.growSpeed * (1 + anger * 0.5) : -1.3) * dt, 0, s.maxStretch);

    const busy = wield(this, dt, player, dist, events); // standing still to use its tool
    // MOVE: straight at you when close or towering over obstacles, otherwise along the plan.
    let wx, wz; const here = this.here;
    if (over && beside && this.pos[1] > this.goal[1] - 0.2 && s.maxStretch > 1) this.climbing = true; // tall enough: it steps onto whatever you are standing on
    if (this.state === 'hunt' && (this.climbing || (this.stretch > 0.8 && this.lane(this.spot)) || (flat < 1.6 && this.sees && above < 0.6 && (flat < 0.9 || this.lane(this.spot, 0.08))))) { wx = ax; wz = az; }
    else { const next = this.nav.downhill(here, this.field), c = this.field[here] >= 1e9 ? this.nav.point(here) : next === here ? this.goal : this.nav.point(next); wx = c[0] - this.pos[0]; wz = c[2] - this.pos[2]; }
    const l = Math.hypot(wx, wz), top = (this.state === 'hunt' ? s.huntSpeed + anger * s.angerSpeed : this.state === 'search' ? s.searchSpeed : s.stalkSpeed) * (1 - 0.35 * this.stretch / (s.maxStretch || 1)) * this.gait, pace = this.idle || busy ? 0 : l < 0.25 ? l * 2 : top, k = 1 - Math.exp(-4.5 * dt);
    if (!busy && this.charge_(dt, p, dx, dz, flat, above, events)) { /* nothing turns it now */ } else if (!busy && this.strike(dt, p, dx, dz, flat, above, events)) { /* the attack drives it */ } else {
    this.vel[0] += ((l ? wx / l : 0) * pace - this.vel[0]) * k; this.vel[1] += ((l ? wz / l : 0) * pace - this.vel[1]) * k; }
    const under = this.nav.nodes[here].y, foot = this.climbing ? this.surface(this.pos[0], this.pos[2], this.pos[1]) : under; this.slip(this.vel[0] * dt, this.vel[1] * dt, foot, this.vel);
    const edge = this.map.navRadius; if (edge) { const mid = Math.min(Math.max(this.pos[2], -(this.map.long || 0)), 0), r = Math.hypot(this.pos[0], this.pos[2] - mid); if (r > edge) { this.pos[0] *= edge / r; this.pos[2] = mid + (this.pos[2] - mid) * edge / r; } }
    // Wedged against something? It folds itself up and squeezes past.
    this.squeeze = Math.max((this.squeeze || 0) - dt, 0); if ((pace > 0.5 || this.gait === 0) && this.attack < 0 && (!this.open || flat > 1.5)) { this.stall = (this.stall || 0) + dt; if (!this.mark || Math.hypot(this.pos[0] - this.mark[0], this.pos[2] - this.mark[1]) > 0.35) { this.mark = [this.pos[0], this.pos[2]]; this.stall = 0; } if (this.stall > 1) { this.stall = 0; this.squeeze = 1.6; this.jams = (this.jams || 0) + 1; if (this.jams > 2 && this.state !== 'hunt') { this.goal = null; this.think = 0; } if (this.jams > 3) { let to = this.here; if (this.goal && this.field[to] < 1e9) for (let n = 0; n < 2; n++) to = this.nav.downhill(to, this.field); const p = this.nav.point(to); this.pos = [p[0], p[1] + s.standHeight + this.stretch, p[2]]; this.jams = 0; for (const f of this.feet) { f.pos = this.footTarget(f); f.t = 1; } } /* hopelessly stuck: climb over whatever it is, one pace further along its path */ } else if (!this.squeeze) this.jams = 0; } else this.stall = 0;
    { const d = this.solid(...this.pos) - 0.3; if (d < 0) { gradient(this.solid, ...this.pos, 0.06, this.n); if (Math.hypot(this.n[0], this.n[2]) < 0.25) this.pos[1] -= d * 0.5; } } // something right above or below it

    const level = this.nav.nodes[this.here].y, base = Math.max(this.surface(this.pos[0], this.pos[2], this.pos[1]), level - 0.5), low = this.stretch > 0.8 && !this.climbing ? level : base;
    if (this.climbing) { const rose = base - (this.stood ?? level); if (Math.abs(rose) > 0.3) this.stretch = clamp(this.stretch - rose, 0, s.maxStretch); this.stood = base; if (base < level + 0.6 && !over) { this.climbing = false; } } else this.stood = level; // its legs fold as it steps up onto a roof
    this.pos[1] += (low + s.standHeight + this.stretch - this.pos[1]) * (1 - Math.exp(-4 * dt));
    this.roll += ((this.state === 'hunt' ? Math.sin((this.sway = (this.sway || 0) + dt * 1.3)) * 0.26 : 0) - this.roll) * (1 - Math.exp(-3 * dt)); // scuttles at a slant
    const face = this.run >= 0.65 ? this.aim : this.state === 'hunt' || this.sees ? [ax, az] : this.vel, want = Math.atan2(-face[0], -face[1]); let turn = want - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw += clamp(turn, -s.turnSpeed * dt, s.turnSpeed * dt) * (Math.hypot(...face) > 0.1 ? 1 : 0);
    this.poseHead(this.state === 'hunt' ? this.spot : p, dt, this.state === 'hunt'); this.walk(dt, events);
    // The clawed hand leaves the ground and reaches for you. It takes a moment, so you can still pull away.
    const near = this.state === 'hunt' && this.open ? clamp(1 - (Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1], p[2] - this.pos[2]) - 0.75) / 1.1, 0, 1) : 0; this.grab += (near * 0.95 - this.grab) * (1 - Math.exp(-5 * dt)); this.claw = this.feet[1].pos.map((v, i) => v + (p[i] - v) * this.grab);
    if (this.open && this.touches(p) && !(busy && this.s.special === 'flip') && !(this.s.special === 'flip' && this.recharge <= 0 && this.sees)) events.push({ type: 'catch' }); // the cook always flips you first
    return events;
  }

  /** Hiding places worth checking near a spot, closest first. */
  hidingPlaces(at) { return this.map.hides.map(h => [h, Math.hypot(h[0] - at[0], h[2] - at[2]) + Math.abs(h[1] - at[1]) * 2]).filter(h => h[1] < 9).sort((a, b) => a[1] - b[1]).slice(0, this.s.hidesToCheck).map(h => h[0]); }

  /** It has arrived somewhere. Look around, check a hiding place, or wander on. */
  choose(p, events) {
    const arrived = !!this.goal; if (arrived && this.peek) { this.peek = 0; this.checking = true; this.idle = { kind: 'peer', t: 1.7 }; events.push({ type: 'check', at: [...this.head] }); this.goal = null; return; }
    if (arrived && this.state === 'stalk' && this.rnd() < 0.6) { this.idle = { kind: IDLES[Math.floor(this.rnd() * IDLES.length)], t: 1.4 + this.rnd() * 2 }; events.push({ type: 'idle', kind: this.idle.kind, at: [...this.head] }); this.goal = null; return; }
    if (this.state === 'search' && this.hides.length) { this.goal = [...this.hides.shift()]; this.peek = 1; }
    else {
      const r = this.rnd(), a = this.rnd() * 6.283, near = this.state === 'search' ? [this.pos[0], this.nav.nodes[this.here].y, this.pos[2], 3.5] : r < 0.5 ? [p[0], p[1] - 0.5, p[2], 5] : null;
      if (near) this.goal = this.nav.point(this.nav.nearest(near[0] + Math.cos(a) * near[3], near[1], near[2] + Math.sin(a) * near[3])); else if (r < 0.7 && this.map.hides.length) { const all = this.map.hides, close = all.filter(h => Math.hypot(h[0] - this.pos[0], h[2] - this.pos[2]) < 14), list = close.length ? close : all; this.goal = [...list[Math.floor(this.rnd() * list.length)]]; this.peek = 1; } // somewhere it can get to before it gives up else this.goal = this.nav.point(this.nav.random(this.rnd));
    } this.think = 0;
  }

  /** COPYCAT. True while she must hold still: everybody near her is standing still. Wait too long and she takes a few steps anyway. */
  copies(dt, player, watchers, dist) {
    if (this.state === 'rising' || this.state === 'sinking') return false; const near = watchers.filter(q => q.head && Math.hypot(...q.head.map((v, i) => v - this.pos[i])) < 16), quiet = near.length > 0 && near.every(q => (q.stillness || 0) > 0.45 && !(q.noise > 0.15)); if (!quiet) { this.itch = 0; return false; } this.itch = (this.itch || 0) + dt; const t = this.itch % 8.5; void dist; void player; return t < 7.2;
  }
  /** CHARGE. It stops and roars, then runs at where you were without turning. If it meets a wall instead of you, it is stunned. */
  charge_(dt, p, dx, dz, flat, above, events) {
    const s = this.s; if (!s.rush) return false; this.breath = Math.max((this.breath ?? 2) - dt, 0); if (this.run === undefined) this.run = -1;
    if (this.run < 0) { if (this.state !== 'hunt' || !this.sees || this.breath > 0 || this.attack >= 0 || this.stretch > 0.4 || this.climbing || flat < 2.6 || flat > 11 || Math.abs(above) > 1.3 || !this.lane(p, 0.16)) return false; this.run = 0; events.push({ type: 'charge', at: [...this.head] }); }
    const was = this.run; this.run += dt; if (this.run < 0.85) { this.vel[0] *= Math.exp(-9 * dt); this.vel[1] *= Math.exp(-9 * dt); if (this.run < 0.65) this.aim = [dx / (flat || 1), dz / (flat || 1)]; this.ran = null; return true; }
    const v = s.huntSpeed * 2.5; if (this.ran && was > 0.95) { const made = Math.hypot(this.pos[0] - this.ran[0], this.pos[2] - this.ran[1]) / dt; if (made < v * 0.35) { this.run = -1; this.breath = s.rush; this.vel = [0, 0]; this.stun = 1.7; events.push({ type: 'crash', at: [...this.pos] }); return true; } } this.ran = [this.pos[0], this.pos[2]]; this.vel = [this.aim[0] * v, this.aim[1] * v]; if (this.run > 2.1) { this.run = -1; this.breath = s.rush; } return true;
  }
  /** ATTACK. Rears back, throws itself at you, then needs a moment to gather itself: your chance to get away. */
  strike(dt, p, dx, dz, flat, above, events) {
    if (this.attack < 0) { if (this.state !== 'hunt' || !this.open || this.rest > 0 || flat > 2.3 || flat < 0.7 || Math.abs(above) > 1.1 || this.stretch > 0.5 || !this.lane(p, 0.08)) return false; /* never at a railing */ this.attack = 0; events.push({ type: 'attack', at: [...this.head] }); }
    const was = this.attack, l = flat || 1, glide = (v, k) => { for (const [i, d] of [[0, dx], [1, dz]]) this.vel[i] += ((d / l) * v - this.vel[i]) * (1 - Math.exp(-k * dt)); }; this.attack += dt;
    if (this.attack < WIND_UP) glide(-0.5, 9); else if (this.attack < WIND_UP + LEAP) { if (was < WIND_UP) { const v = this.s.leapSpeed; this.vel = [dx / l * v, dz / l * v]; } } else if (this.attack < WIND_UP + LEAP + RECOVER) glide(0.25, 6); else { this.attack = -1; this.rest = this.s.leapRest; } return true;
  }
  /** -1..1: below 0 it is rearing back, above 0 it is flying forwards. Drives the pose. */
  get fury() { const a = this.attack; return a < 0 ? 0 : a < WIND_UP ? -Math.sin((a / WIND_UP) * 1.57) : a < WIND_UP + LEAP ? 1 : Math.max(0, 1 - (a - WIND_UP - LEAP) / RECOVER); }

  poseHead(p, dt, lunge) { // the neck strains towards you when it is close
    const far = Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]), above = p[1] - this.pos[1]; // stoops over you, straightens to look up
    const fury = this.fury; this.lean += ((fury ? (fury < 0 ? 0.3 + fury * 0.55 : 0.35 + fury * 0.75) : this.idle && (this.idle.kind === 'sniff' || this.idle.kind === 'peer') ? 1.05 : lunge ? clamp(0.5 + (1 - far / 2.5) * 0.45 - above * 0.3, 0.15, 0.95) : 0.28) - this.lean) * (1 - Math.exp(-(fury ? 14 : 5) * dt));
    const ahead = 0.52 * Math.sin(this.lean) + 0.1, tall = this.s.neck ? this.s.neck - 0.08 * Math.max(this.lean - 0.28, 0) : 0.52 * Math.cos(this.lean) + 0.44, neck = [this.pos[0] - Math.sin(this.yaw) * ahead, this.pos[1] + tall, this.pos[2] - Math.cos(this.yaw) * ahead], d = p.map((v, i) => v - neck[i]), l = Math.hypot(...d) || 1, reach = lunge ? clamp(1 - (l - 0.9) / 1.6, 0, 1) * Math.min(1.05, l) : 0, k = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < 3; i++) this.head[i] += (neck[i] + d[i] / l * reach - this.head[i]) * (this.head[1] < -2.5 ? 1 : k);
  }

  footTarget(f) {
    const a = f.a - this.yaw; let r = 0.78 + this.stretch * 0.1; const sx = Math.sin(a), sz = -Math.cos(a), low = Math.min(this.nav.nodes[this.here ?? 0].y + 0.45, this.pos[1] - 0.2), most = r + 0.2; for (let q = 0.1; q < most; q += 0.07) if (this.solid(this.pos[0] + sx * q, this.pos[1], this.pos[2] + sz * q) < 0.08 || (!this.climbing && this.solid(this.pos[0] + sx * q, low, this.pos[2] + sz * q) < 0.06)) { r = Math.max(q - 0.12, 0.12); break; } const held = r < 0.6 ? r / 0.78 : 1; // tuck in beside walls and cloth: an arm never reaches through to the other side
    let x = this.pos[0] + Math.sin(a) * r + this.vel[0] * 0.24 * held, z = this.pos[2] - Math.cos(a) * r + this.vel[1] * 0.24 * held; const mid = Math.min(Math.max(z, -(this.map.long || 0)), 0), h = Math.hypot(x, z - mid), edge = this.map.navRadius ? this.map.navRadius + 0.8 : 1e9; if (h > edge) { x *= edge / h; z = mid + (z - mid) * edge / h; }
    for (let i = 0; i < 6 && this.solid(x, this.pos[1], z) < 0.06; i++) { x += (this.pos[0] - x) * 0.35; z += (this.pos[2] - z) * 0.35; }
    for (let i = 0; ; i++) { // find real ground; if the spot is no good, try nearer the body
      const y = this.surface(x, z, this.pos[1]); if (i > 6 || Math.abs(this.solid(x, y, z)) < 0.05) return [x, y, z];
      x += (this.pos[0] - x) * 0.25; z += (this.pos[2] - z) * 0.25;
    }
  }

  walk(dt, events) {
    this.feet.forEach((f, i) => {
      if (f.t < 1) { const was = f.t; f.t = Math.min(f.t + dt / clamp(0.5 / (Math.hypot(...this.vel) + 0.01), 0.15, 0.34), 1); const e = f.t * f.t * (3 - 2 * f.t); for (let a = 0; a < 3; a++) f.pos[a] = f.from[a] + (f.to[a] - f.from[a]) * e; f.pos[1] += Math.sin(f.t * Math.PI) * (0.3 + this.stretch * 0.1); if (was < 1 && f.t === 1) events.push({ type: 'step', at: [...f.pos] }); return; }
      if (this.feet[1 - i].t < 1) return; // one arm always holds it up
      const want = this.footTarget(f); if (Math.hypot(want[0] - f.pos[0], want[2] - f.pos[2]) > 0.42) { f.from = [...f.pos]; f.to = want; f.t = 0; }
    });
  }
}
