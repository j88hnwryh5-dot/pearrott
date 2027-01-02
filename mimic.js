// The Mimic's mind. It pretends to be another player: it walks on its hands, looks about, follows
// you, hides, waves back, and waits. It decides for itself when to stop pretending.
// Pure logic, no graphics. `players` is a list, ready for real multiplayer.
import { clamp, makeRandom, noise } from './math.js';
import { MAP } from './level.js';
import { ITEMS, SLOTS } from './items.js';

const EYES = 0.54, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const STATES = ['away', 'disguised', 'explore', 'follow', 'hide', 'wait', 'suspicious', 'attack', 'escape'];

/** A look any new player could have. */
export function randomGuise(rnd) { const w = { head: 'leaf' }; for (const s of SLOTS) if (rnd() < (s === 'head' ? 0.5 : 0.3)) { const list = ITEMS.filter(i => i.slot === s && i.price < 600); w[s] = list[Math.floor(rnd() * list.length)].id; } return { n: 'PEAR' + (1000 + Math.floor(rnd() * 9000)), c: [0, 1, 2].map(() => Math.floor(rnd() * 10)), w }; }

export class Mimic {
  constructor(solid, settings, map = MAP, seed = 991) {
    this.map = map;    this.solid = solid; this.s = settings; this.rnd = makeRandom(seed); this.nav = this.map.getNav(); this.field = new Float32Array(this.nav.nodes.length).fill(1e9); this.outfit = 0; this.time = 0;
    this.pos = [0, -6, 0]; this.head = [0, -6, 0]; this.hands = [0, 1].map(() => ({ pos: [0, -6, 0], from: [0, -6, 0], spot: null, touching: false, raise: 0 })); this.leave(settings.arriveAfter);
  }
  span([a, b]) { return a + this.rnd() * (b - a); }
  leave(seconds) { this.state = 'away'; this.back = seconds; this.vel = [0, 0]; this.pos[1] = -6; this.head = [...this.pos]; this.reveal = 0; this.stun = 0; this.memory = null; this.suspicion = 0; this.target = null; this.glitch = 0; this.flee = false; }
  get here() { return this.state !== 'away'; }
  get disguised() { return this.reveal < 0.02; }

  /** Walks in from somewhere nobody can see, looking like a new player. */
  arrive(players) {
    let best = 0, top = -1e9; for (let i = 0; i < 70; i++) { const n = this.nav.random(this.rnd), p = this.nav.point(n); p[1] += EYES; let score = this.rnd() * 3; for (const q of players) { const d = dist3(p, q.head); score += -Math.abs(d - 11) * 0.5 - (d < 6 ? 30 : 0) - (d < 24 && this.clear(p, q.head) ? 60 : 0); } if (score > top) { top = score; best = n; } }
    if (top < -45) return false; // somebody would see it appear: wait for a better moment
    this.pos = this.nav.point(best); this.head = [this.pos[0], this.pos[1] + EYES, this.pos[2]]; this.lift = EYES; this.yaw = this.face = this.rnd() * 6.283; this.pitch = this.tilt = 0; this.pace = 0; this.phase = 0; this.node = best; this.goal = null; this.think = 0; this.outfit++; this.guise = (this.borrow && this.borrow()) || randomGuise(this.rnd); // online it can pass itself off as somebody who is in another area
    this.honest = this.span(this.s.honestFor); this.age = 0; this.mistake = this.span(this.s.mistakeEvery); this.slip = null; this.act = null; this.glance = { at: null, t: 0 }; this.met = 0; this.stared = 0; this.nerve = 0; this.reveal = 0; this.waveLag = 0; this.hands.forEach(h => { h.pos = [...this.head]; h.spot = null; }); this.enter(this.rnd() < 0.7 ? 'explore' : 'disguised'); return true;
  }

  clear(a, b) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); let t = 0.15; while (t < l - 0.2) { const h = this.solid(a[0] + d[0] / l * t, a[1] + d[1] / l * t, a[2] + d[2] / l * t); if (h < 0.02) return false; t += Math.max(h * 0.9, 0.05); } return true; }
  floor(x, z, from) { let y = from; for (let i = 0; i < 40; i++) { const d = this.solid(x, y, z); if (d < 0.012) break; y -= Math.max(d * 0.9, 0.012); if (y < from - 2.5) break; } return y; }
  go(p, pace) { this.goal = [...p]; this.pace = pace; this.think = 0; }

  enter(state) {
    this.state = state; this.timer = 4 + this.rnd() * 6; this.goal = null; const near = this.memory && this.memory.at; if (state !== 'escape') this.fear = null;
    if (state === 'explore') { const pear = this.rnd() < 0.3 && this.map.pears.length, q = pear && this.map.pears[Math.floor(this.rnd() * this.map.pears.length)]; this.go(q ? [q[0], q[2], q[1]] : this.nav.point(this.nav.random(this.rnd)), 1.25 + this.rnd() * 0.9); this.timer = 12 + this.rnd() * 14; if (!this.memory && this.target && this.rnd() < (this.age > this.honest ? 0.75 : 0.35)) { const q = this.target.head, a = this.rnd() * 6.283; this.go(this.nav.point(this.nav.nearest(q[0] + Math.cos(a) * 3, q[1] - EYES, q[2] + Math.sin(a) * 3)), 1.7); this.timer = 40; } } // players drift back together
    if (state === 'follow') { this.timer = 9 + this.rnd() * 16; this.gapTo = 1.7 + this.rnd() * 1.5; }
    if (state === 'hide') { const list = this.map.hides.map(h => [h, Math.hypot(h[0] - this.pos[0], h[2] - this.pos[2]) * (0.7 + this.rnd() * 0.6)]).sort((a, b) => a[1] - b[1]); this.go(list[0][0], 1.9); this.timer = 16 + this.rnd() * 14; }
    if (state === 'wait' && near) { let best = null, top = -1e9; for (let i = 0; i < 24; i++) { const a = this.rnd() * 6.283, r = 3 + this.rnd() * 4, p = this.nav.point(this.nav.nearest(near[0] + Math.cos(a) * r, near[1] - EYES, near[2] + Math.sin(a) * r)), v = this.rnd() - Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]) * 0.08; if (v > top) { top = v; best = p; } } this.go(best, 1.5); this.timer = 9 + this.rnd() * 10; }
    if (state === 'suspicious') { this.timer = 5 + this.rnd() * 3; this.away(near || this.head, 1.5, 7); }
    if (state === 'escape') { this.timer = 14; this.away(this.fear || near || this.head, this.flee ? 2.7 : 2.3, 14); }
    if (state === 'attack') { this.timer = this.s.attackTime; this.unseen = 0; this.pace = 0; }
  }
  /** Somewhere further from a point, and out of its sight if possible. */
  away(from, pace, far) { let best = null, top = -1e9; for (let i = 0; i < 40; i++) { const p = this.nav.point(this.nav.random(this.rnd)), d = Math.hypot(p[0] - from[0], p[2] - from[2]), q = [p[0], p[1] + EYES, p[2]], ahead = ((p[0] - this.pos[0]) * (from[0] - this.pos[0]) + (p[2] - this.pos[2]) * (from[2] - this.pos[2])) > 0 ? 5 : 0, v = Math.min(d, far) + (this.clear(from, q) ? 0 : 4) - ahead - Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]) * 0.25; if (v > top) { top = v; best = p; } } this.go(best, pace); }

  /** Who to go for: someone close, on their own, looking the other way, and not freshly suspicious of it. */
  chooseTarget(players) {
    let best = null, top = -1e9; for (const q of players) {
      const d = dist3(q.head, this.head), lonely = Math.min(...players.filter(o => o !== q).map(o => dist3(o.head, q.head)), 9), look = this.watchedBy(q); const v = -d * 0.5 + lonely * 0.8 - (look ? 2 : 0) + (this.target && q.id !== undefined && q.id === this.target.id ? 0.8 : 0); if (v > top) { top = v; best = q; } }
    return best;
  }
  watchedBy(q, cone = 0.86) { const d = this.head.map((v, i) => v - q.head[i]), l = Math.hypot(...d) || 1; return !!q.look && l < 16 && (d[0] * q.look[0] + d[1] * q.look[1] + d[2] * q.look[2]) / l > cone && this.clear(q.head, this.head); }

  /** players = [{ head, look, noise, hands }]. hunter = the other monster, if it is about. Returns events. */
  update(dt, players, hunter = null) {
    const ev = [], s = this.s; this.time += dt; if (this.state === 'away') { if ((this.back -= dt) <= 0 && !this.arrive(players)) this.back = 2; return ev; }
    this.age += dt; this.node = this.nav.nearest(...this.pos); if (this.stun > 0) { this.stun -= dt; this.pace = 0; this.tilt += Math.sin(this.time * 31) * 0.05; if (this.stun <= 0) { this.flee = true; this.enter('escape'); } this.walk(dt); this.moveHands(dt, null); return ev; }

    // NOTICE. It only knows about people it has really seen, and it forgets them.
    const same = this.target && players.find(q => q.id === this.target.id); this.target = this.state === 'attack' && same ? same : this.chooseTarget(players); // the same person, where they are NOW
    const t = this.target, p = t.head, d = dist3(p, this.head), ahead = (-Math.sin(this.face) * (p[0] - this.head[0]) - Math.cos(this.face) * (p[2] - this.head[2])) / (Math.hypot(p[0] - this.head[0], p[2] - this.head[2]) || 1), sees = d < 15 && (ahead > 0.1 || d < 2) && !t.hidden && this.clear(this.head, p), watched = this.watchedBy(t); this.sees = sees;
    if (sees) { this.memory = { at: [...p], t: 0 }; this.met += dt; } else if (this.memory && (this.memory.t += dt) > s.memory) this.memory = null;
    this.stared = watched && d < 7 ? this.stared + dt : Math.max(this.stared - dt, 0); this.suspicion = Math.max(this.suspicion - dt * 0.03, 0);
    const hunted = hunter && hunter.hittable && dist3(hunter.pos, this.head) < 9 && (hunter.state === 'hunt' || dist3(hunter.pos, this.head) < 4.5);

    if (this.state === 'attack') this.chase(dt, t, d, sees, ev);
    else if (this.state === 'escape') { this.reveal = Math.max(this.reveal - (this.flee ? 0 : dt), 0); const lost = !players.some(q => dist3(q.head, this.head) < 30 && this.clear(q.head, this.head)); this.timer -= dt; // once nobody can see it, it is gone
      if (this.flee && lost && d > 6) { this.leave(this.span(s.hideAgain)); ev.push({ type: 'gone' }); return ev; } if (this.timer <= 0) { if (this.flee) { this.enter('escape'); } else this.enter('disguised'); } }
    else this.pretend(dt, players, t, d, sees, watched, hunted, hunter, ev);

    this.look(dt, t, d, sees, hunted); this.walk(dt); this.moveHands(dt, t);
    if (this.state === 'attack' && this.reveal >= 1 && sees !== false && this.gap(p) < 0 && this.clear(this.head, p)) ev.push({ type: 'catch' }); return ev;
  }

  /** Everything it does while it still looks like one of you. */
  pretend(dt, players, t, d, sees, watched, hunted, hunter, ev) {
    const s = this.s, p = t.head; this.timer -= dt;
    if (hunted && this.state !== 'escape') { this.flee = false; this.act = null; this.fear = [...hunter.pos]; this.enter('escape'); ev.push({ type: 'mimicHop', at: [...this.head] }); return; } // runs from the monster, just as you would
    // Being studied makes it nervous: it drifts off and acts casual.
    if (this.stared > 4.5 && this.state !== 'suspicious' && this.slip?.kind !== 'stare') { this.stared = 0; this.suspicion = Math.min(this.suspicion + 0.35, 1); this.enter('suspicious'); }
    // Small social habits. It waves back, after about as long as a person would take.
    if (sees && d < 8 && this.isWaving(t, dt)) { if (!this.act && !this.waveLag) this.waveLag = 0.5 + this.rnd() * 0.7; } if (this.waveLag > 0 && (this.waveLag -= dt) <= 0) { this.waveLag = 0; this.gesture('wave', 1.6); }
    if (sees && watched && d < 4 && !this.greeted) { this.greeted = true; if (this.rnd() < 0.75) this.gesture(this.rnd() < 0.7 ? 'wave' : 'nod', 1.5); } if (d > 9) this.greeted = false;
    if (!this.act && this.pace < 0.3 && this.rnd() < dt * 0.05) this.gesture(['nod', 'point', 'stretch'][Math.floor(this.rnd() * 3)], 1.4); if (this.act && (this.act.t -= dt) <= 0) this.act = null;
    // Now and then it slips.
    if ((this.mistake -= dt) <= 0) { const list = ['stare', 'snap', 'still', 'glitch', 'tail'], kind = list[Math.floor(this.rnd() * list.length)]; this.slip = { kind, t: { stare: 6, snap: 1.5, still: 7, glitch: 0.5, tail: 1 }[kind] }; this.mistake = this.span(s.mistakeEvery); ev.push({ type: 'slip', kind, at: [...this.head] }); if (kind === 'glitch') this.glitch = 1; if (kind === 'tail' && this.memory) { this.enter('follow'); this.timer = 35; } if (kind === 'still') this.goal = null; }
    if (this.slip && (this.slip.t -= dt) <= 0) this.slip = null; this.glitch = Math.max(this.glitch - dt * 2.5, 0);
    if (t.noise > 0.45 && d < 10 && this.glance.t < 1) this.glance = { at: [...p], t: 1.5 };

    // WHEN TO STRIKE. Patience first. Then it waits for you to be near, alone, and looking away.
    if (this.age > this.honest && this.memory && !this.act) {
      const alone = players.every(q => q === t || dist3(q.head, p) > 5), quiet = !watched ? 1 : 0.12, near = d > 1.2 && d < s.attackRange ? 1 : 0; this.nerve += dt * 0.16 * s.nerve * near * quiet * (alone ? 1 : 0.1) * (sees ? 1 : 0) * (1 - this.suspicion * 0.6);
      if (this.nerve > 1) { this.nerve = 0; this.slip = null; this.enter('attack'); ev.push({ type: 'reveal', at: [...this.head] }); return; }
    }

    // CARRY OUT whatever it is pretending to do.
    const there = !this.goal || Math.hypot(this.goal[0] - this.pos[0], this.goal[2] - this.pos[2]) < 0.6 || this.field[this.node] < 1;
    if (this.slip?.kind === 'still') this.pace = 0;
    else if (this.state === 'follow') { if (!this.memory) this.timer = 0; else { const m = this.memory.at, far = Math.hypot(m[0] - this.pos[0], m[2] - this.pos[2]); if (far > this.gapTo + (this.pace > 0.3 ? 0 : 0.9)) { if (!this.goal || Math.hypot(this.goal[0] - m[0], this.goal[2] - m[2]) > 0.8) { const y = this.floor(m[0], m[2], m[1]); this.goal = [m[0], y, m[2]]; this.think = 0; } this.pace = clamp(0.9 + (far - this.gapTo) * 0.7, 1, 2.5); } else this.pace = 0; } }
    else if (there) this.pace = 0;
    if (this.state === 'explore' && there && this.timer > 3) this.timer = 1 + this.rnd() * 2.5; // pause to look at what it found
    if (this.timer <= 0) this.decide(players, d, hunted);
  }

  /** Weighs up what to do next. Different every time, but never at random. */
  decide(players, d) {
    const k = this.memory ? 1 : 0, late = this.age > this.honest ? 1 : 0, w = { disguised: 0.8, explore: 1.3 - k * 0.3 + this.suspicion, follow: k * (this.state === 'follow' ? 0.3 : 1.2 + late * 0.7) * (1 - this.suspicion) * (d < 16 ? 1 : 0.4), hide: 0.4 + this.suspicion * 0.4, wait: k * (0.45 + late * 0.8) }; w[this.state] = (w[this.state] || 0) * 0.4;
    let total = 0; for (const v of Object.values(w)) total += v; let r = this.rnd() * total; for (const [name, v] of Object.entries(w)) if ((r -= v) <= 0) return this.enter(name); this.enter('explore');
  }

  gesture(kind, t) { this.act = { kind, t, long: t }; }
  isWaving(q, dt) { let yes = false; (q.hands || []).forEach((h, i) => { const was = (this.seen || (this.seen = []))[i]; if (h && was && h[1] > q.head[1] - 0.08) { const v = Math.hypot(h[0] - was[0], h[2] - was[2]) / dt; if (v > 0.6) yes = true; } this.seen[i] = h && [...h]; }); this.waves = clamp((this.waves || 0) + (yes ? dt : -dt * 0.7), 0, 1); return this.waves > 0.45; }

  /** The mask comes off, then it comes for you. */
  chase(dt, t, d, sees, ev) {
    const was = this.reveal; this.reveal = Math.min(this.reveal + dt / 0.85, 1); if (this.reveal < 1) { this.pace = 0; this.glitch = 1; return; } if (was < 1) ev.push({ type: 'mimicScream', at: [...this.head] });
    this.glitch = 0.35 + 0.35 * Math.sin(this.time * 7); this.timer -= dt; this.unseen = sees ? 0 : this.unseen + dt; const p = sees || this.unseen < 1 ? t.head : this.memory ? this.memory.at : t.head; if (!this.goal || Math.hypot(this.goal[0] - p[0], this.goal[2] - p[2]) > 0.5) { this.goal = [p[0], this.floor(p[0], p[2], p[1]), p[2]]; if (this.think > 0.25) this.think = 0.25; } this.pace = this.s.attackSpeed * (d < 1.8 ? 1.25 : 1);
    if (this.unseen > this.s.loseTime || this.timer <= 0) { this.flee = true; this.enter('escape'); ev.push({ type: 'mimicFlee', at: [...this.head] }); }
  }

  /** A pear hits it. In disguise that only rattles it. Unmasked, it reels and runs. */
  hit(push) {
    if (!this.here || this.stun > 0) return null; if (this.reveal > 0.3) { this.stun = this.s.stunTime; const l = Math.hypot(push[0], push[2]) || 1; this.vel = [push[0] / l * 2, push[2] / l * 2]; return 'hurt'; }
    this.suspicion = 1; this.glitch = 1; this.nerve = Math.max(this.nerve - 0.5, 0); this.enter('suspicious'); return 'flinch';
  }
  gap(p) { const body = [this.head[0], this.head[1] - 0.38, this.head[2]], me = [p, [p[0], p[1] - 0.3, p[2]]]; let g = 9; for (const q of me) { g = Math.min(g, dist3(q, this.head) - 0.32, dist3(q, body) - 0.42); if (q === p && this.reveal >= 1) for (const h of this.hands) g = Math.min(g, dist3(q, h.pos) - 0.2); } return g; }
  /** Distance from a thrown pear to its body. */
  gapTo3(q) { return Math.min(dist3(q, this.head) - 0.27, dist3(q, [this.head[0], this.head[1] - 0.36, this.head[2]]) - 0.33); }

  /** Where it looks. People glance, drift and overshoot; they do not track you like a turret. */
  look(dt, t, d, sees, hunted) {
    let at = null, quick = 5.5; const g = this.glance; g.t -= dt; const moving = Math.hypot(...this.vel) > 0.4, stare = this.slip?.kind === 'stare' || this.state === 'attack';
    if (stare && this.memory) at = t.head; else if (this.slip?.kind === 'snap') { at = t.head; quick = 30; } else if (this.act && this.act.kind === 'wave' && sees) at = t.head;
    else { if (g.t <= 0) { const r = this.rnd(), a = this.yaw + (this.rnd() - 0.5) * (moving ? 1.3 : 3.2); g.t = 0.7 + this.rnd() * 2.2; g.at = sees && d < 9 && r < (this.state === 'suspicious' ? 0.12 : this.state === 'follow' ? 0.5 : 0.34) ? 'them' : [this.head[0] - Math.sin(a) * 4, this.head[1] + (this.rnd() - 0.55) * 1.6, this.head[2] - Math.cos(a) * 4]; } at = g.at === 'them' ? t.head : g.at; }
    if (this.slip?.kind === 'still') quick = 0; if (hunted && moving) at = null;
    const dx = at ? at[0] - this.head[0] : -Math.sin(this.yaw), dy = at ? at[1] - this.head[1] : -0.05, dz = at ? at[2] - this.head[2] : -Math.cos(this.yaw), want = Math.atan2(-dx, -dz), up = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.8, 0.8), turn = turnTo(this.face, want), k = 1 - Math.exp(-quick * dt); // eases in and out, like a neck does
    this.faceV = (this.faceV || 0) + (clamp(turn * quick, -quick * 0.9, quick * 0.9) - (this.faceV || 0)) * (1 - Math.exp(-quick * 2.4 * dt)); if (quick) this.face += this.faceV * dt; this.pitch += (up - this.pitch) * k * 0.7;
    if (!moving) this.yaw += turnTo(this.yaw, this.face) * (1 - Math.exp(-2.2 * dt)) * (Math.abs(turnTo(this.yaw, this.face)) > 0.5 ? 1 : 0.15);
    const human = this.slip?.kind === 'still' ? 0 : 1, T = this.time; this.tilt += (((noise(T * 0.4, 3, 1) - 0.5) * 0.22 * human + this.glitch * Math.sin(T * 47) * 0.45 + (this.act?.kind === 'nod' ? Math.sin(this.act.t * 9) * 0.12 : 0)) - this.tilt) * (1 - Math.exp(-14 * dt));
  }

  walk(dt) {
    if (this.goal && this.pace > 0.05 && (this.think -= dt) <= 0) { this.nav.spread(this.nav.nearest(...this.goal), this.field, this.node); this.think = this.state === 'attack' ? 0.35 : 1.5; }
    let wx = 0, wz = 0; if (this.goal && this.pace > 0.05) { let n = this.node; for (let i = 0; i < 3; i++) { const q = this.nav.downhill(n, this.field); if (q === n) break; const a = this.nav.point(q); if (i && !this.clear([this.pos[0], this.pos[1] + 0.5, this.pos[2]], [a[0], a[1] + 0.5, a[2]])) break; n = q; } const c = n === this.node ? this.goal : this.nav.point(n); wx = c[0] - this.pos[0]; wz = c[2] - this.pos[2]; }
    const l = Math.hypot(wx, wz), pull = 1 + 0.28 * Math.sin(this.phase * 12.566), v = l > 0.08 ? this.pace * pull : 0, k = 1 - Math.exp(-6 * dt); this.vel[0] += ((l ? wx / l : 0) * v - this.vel[0]) * k; this.vel[1] += ((l ? wz / l : 0) * v - this.vel[1]) * k; // surges with each pull of the arms
    this.pos[0] += this.vel[0] * dt; this.pos[2] += this.vel[1] * dt; const chest = this.pos[1] + 0.45, n = this.n || (this.n = [0, 0, 0]);
    // Snagged on furniture? Wriggle straight through to the next clear spot.
    this.wriggle = Math.max((this.wriggle || 0) - dt, 0); if (v > 0.4) { this.stall = (this.stall || 0) + dt; if (!this.mark || Math.hypot(this.pos[0] - this.mark[0], this.pos[2] - this.mark[1]) > 0.3) { this.mark = [this.pos[0], this.pos[2]]; this.stall = 0; } if (this.stall > 0.9) { this.stall = 0; this.wriggle = 1; this.think = 0; this.snags = (this.snags || 0) + 1; if (this.snags > 2 && this.state !== 'attack') { this.snags = 0; const back = this.nav.nodes[this.node].next, q = back.length ? this.nav.point(back[Math.floor(this.rnd() * back.length)][0]) : this.pos; if (this.state === 'follow') this.memory = null; this.enter('explore'); this.vel = [(q[0] - this.pos[0]) * 3, (q[2] - this.pos[2]) * 3]; } } else if (this.stall === 0 && !this.wriggle) this.snags = 0; } else this.stall = 0;
    for (let i = 0; i < 2; i++) { const e = 0.06, D = this.solid(this.pos[0], chest, this.pos[2]), gap = Math.max(D - (this.wriggle ? 0.19 : 0.27), -1.8 * dt); if (gap >= 0) break; n[0] = this.solid(this.pos[0] + e, chest, this.pos[2]) - this.solid(this.pos[0] - e, chest, this.pos[2]); n[2] = this.solid(this.pos[0], chest, this.pos[2] + e) - this.solid(this.pos[0], chest, this.pos[2] - e); const q = Math.hypot(n[0], n[2]) || 1; this.pos[0] -= n[0] / q * gap; this.pos[2] -= n[2] / q * gap; }
    const step = this.pos[1] + 0.34, g = this.solid(this.pos[0], step, this.pos[2]) < 0.02 ? this.nav.nodes[this.node].y : this.floor(this.pos[0], this.pos[2], step); this.pos[1] += clamp((g - this.pos[1]) * (1 - Math.exp(-12 * dt)), -4 * dt, 2.5 * dt); const speed = Math.hypot(...this.vel); if (speed > 0.35) this.yaw += turnTo(this.yaw, Math.atan2(-this.vel[0], -this.vel[1])) * (1 - Math.exp(-5 * dt));
    this.phase = (this.phase + dt * (speed > 0.25 ? clamp(speed * 0.85, 0.75, 2.4) : 0)) % 1; const T = this.time, still = this.slip?.kind === 'still' ? 0 : 1, hop = Math.pow(Math.abs(Math.sin(this.phase * 6.283)), 1.5) * clamp(speed * 0.045, 0, 0.11);
    const want = EYES + hop + this.reveal * 0.42 - (this.state === 'hide' && speed < 0.3 ? 0.07 : 0) + (this.act?.kind === 'nod' ? Math.sin(this.act.t * 9) * 0.035 : 0) + (this.act?.kind === 'stretch' ? 0.03 : 0); this.lift += (want - this.lift) * (1 - Math.exp(-13 * dt));
    this.head = [this.pos[0] + (noise(T * 0.7, 0, 5) - 0.5) * 0.05 * still, this.pos[1] + this.lift + (noise(T * 0.9, 9, 5) - 0.5) * 0.02 * still, this.pos[2] + (noise(T * 0.7, 5, 9) - 0.5) * 0.05 * still]; this.velocity = [this.vel[0], 0, this.vel[1]];
  }

  /** Hands plant on the floor and push while it travels, and idle in front of it like tired arms otherwise. */
  moveHands(dt, t) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), at = (x, y, z) => [this.head[0] + x * c + z * s, this.head[1] + y, this.head[2] - x * s + z * c], speed = Math.hypot(...this.vel), T = this.time, long = 1 + this.reveal * 0.8, still = this.slip?.kind === 'still' ? 0 : 1;
    this.hands.forEach((h, i) => {
      const side = i ? 1 : -1, p = (this.phase + i * 0.5) % 1, travelling = speed > 0.3; let goal, quick = 16; h.touching = false; h.grip = 0.1;
      if (travelling) { const down = p < 0.56, aim = a => { const q = at(side * 0.25, 0, a), y = this.floor(q[0], q[2], this.pos[1] + 0.45); return [q[0], y + 0.05, q[2]]; }; if (down) { if (!h.spot) h.spot = aim(-0.34 * long); goal = h.spot; quick = 40; h.touching = dist3(h.pos, goal) < 0.05; } else { h.spot = null; const k = (p - 0.56) / 0.44; goal = aim(0.3 - 0.66 * k * long); goal[1] += Math.sin(k * 3.14) * 0.2; quick = 26; } }
      else { h.spot = null; goal = at(side * (0.27 + (noise(T * 0.5, i * 7, 2) - 0.5) * 0.08 * still), -0.33 + (noise(T * 0.6, i * 5, 8) - 0.5) * 0.09 * still, -0.27 + (noise(T * 0.45, 3, i * 4) - 0.5) * 0.08 * still); quick = 7; }
      const a = this.act; if (a && i === 1 && !travelling) { const e = clamp(Math.min(a.long - a.t, a.t) * 4, 0, 1); let to = null; if (a.kind === 'wave') { to = at(0.34 + Math.sin(a.t * 11) * 0.13, 0.17, -0.2); h.grip = 0; } if (a.kind === 'point') { const q = this.face, r = 0.6; to = [this.head[0] - Math.sin(q) * r, this.head[1] - 0.08, this.head[2] - Math.cos(q) * r]; } if (a.kind === 'stretch') to = at(0.3, 0.28, -0.05); if (to) { goal = goal.map((v, k) => v + (to[k] - v) * e); quick = 14; } }
      if (a && a.kind === 'stretch' && i === 0) goal = at(-0.3, 0.28, -0.05);
      if (this.state === 'attack' && t && this.reveal >= 1) { const d = dist3(t.head, this.head); if (d < 1.9 && (d < 1.1 || p > 0.56)) { goal = t.head.map((v, k) => v + (this.head[k] - v) * 0.12 + (k === 1 ? -0.05 : 0)); quick = 11; h.touching = false; } } else if (this.state === 'attack') { goal = at(side * (0.3 + this.reveal * 0.45), 0.1 + this.reveal * 0.25, -0.15); quick = 9; }
      const k = 1 - Math.exp(-quick * dt); for (let n = 0; n < 3; n++) h.pos[n] += (goal[n] - h.pos[n]) * k;
    });
  }
}
