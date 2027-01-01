// The hunter's brain and gait. Pure logic: it finds its way, looks, listens, and
// plants its hands on the real ground. It has no legs: it walks on its two long arms. Drawing it is hunterbody.js's job.
import { clamp, gradient, makeRandom } from './math.js';
import { groundHeight } from './level.js';

const N = 46, CELL = 0.5, EDGE = -N * CELL / 2, LIMIT = 10.4;
const LEGS = [1.12, -1.12]; // where each arm reaches, in radians from straight ahead: blade arm, clawed arm

export class Hunter {
  constructor(solid, settings, seed = 77) {
    this.solid = solid; this.s = settings; this.rnd = makeRandom(seed); this.n = [0, 0, 0];
    this.free = new Uint8Array(N * N); this.field = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = EDGE + (i + 0.5) * CELL, z = EDGE + (j + 0.5) * CELL, y = groundHeight(x, z);
      this.free[i + j * N] = Math.hypot(x, z) < LIMIT && solid(x, y + 1.3, z) > 0.5 && solid(x, y + 0.95, z) > 0.12 ? 1 : 0;
    }
    this.keepLargestArea();
    this.pos = [0, -3, 0]; this.vel = [0, 0]; this.yaw = 0; this.head = [0, -3, 0]; this.feet = LEGS.map(a => ({ a, pos: [0, 0, 0], from: [0, 0, 0], to: [0, 0, 0], t: 1 }));
    this.bury();
  }

  keepLargestArea() { // ignore pockets it could never walk out of
    const mark = new Int16Array(N * N); let best = 0, bestSize = 0, id = 0;
    for (let s = 0; s < N * N; s++) { if (!this.free[s] || mark[s]) continue; const stack = [s]; mark[s] = ++id; let size = 0; while (stack.length) { const c = stack.pop(); size++; for (const d of [1, -1, N, -N]) if (this.free[c + d] && !mark[c + d]) { mark[c + d] = id; stack.push(c + d); } } if (size > bestSize) { bestSize = size; best = id; } }
    for (let i = 0; i < N * N; i++) if (mark[i] !== best) this.free[i] = 0;
    this.area = bestSize * CELL * CELL;
  }

  bury() { this.state = 'buried'; this.aware = 0; this.unseen = 0; this.stretch = 0; this.rise = 0; this.lean = 0.25; this.sees = false; this.think = 0; this.goal = null; this.wait = 0; this.stun = 0; this.guard = 0; this.frozen = false; this.stared = 0; this.roam = 0; this.grab = 0; this.claw = [...this.pos]; this.pos[1] = -4; this.head = [...this.pos]; }

  /** Every solid part as a capsule [from, to, radius], matching the model. The arms only matter while it hunts. */
  hitboxes(arms = true) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), L = Math.sin(this.lean), U = Math.cos(this.lean), p = this.pos, part = (side, up) => [p[0] + side * c - s * up * L, p[1] + up * U, p[2] - side * s - c * up * L];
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
    let best = -1, top = -1e9; for (let t = 0; t < 90; t++) { const c = this.randomCell(), p = this.centre(c), dx = p[0] - player[0], dz = p[1] - player[2], d = Math.hypot(dx, dz), score = look ? -Math.abs(d - 7.5) - 5 * (dx * look[0] + dz * look[2]) / (d || 1) : d; if (score > top) { top = score; best = c; } }
    const p = this.centre(best); const g = groundHeight(p[0], p[1]); this.pos = [p[0], g + this.s.standHeight, p[1]]; this.vel = [0, 0]; this.yaw = Math.atan2(-(player[0] - p[0]), -(player[2] - p[1])); this.state = 'rising'; this.rise = 0; this.stretch = 0; this.aware = 0;
    for (const f of this.feet) { f.pos = this.footTarget(f); f.t = 1; }
    this.pos[1] = g - 1.6; this.head = [this.pos[0], this.pos[1], this.pos[2]]; // legs are out first, then the body hauls itself up
  }

  cell(x, z) { const i = clamp(Math.floor((x - EDGE) / CELL), 0, N - 1), j = clamp(Math.floor((z - EDGE) / CELL), 0, N - 1); return i + j * N; }
  centre(c) { return [EDGE + ((c % N) + 0.5) * CELL, EDGE + (Math.floor(c / N) + 0.5) * CELL]; }
  randomCell() { let c; do c = Math.floor(this.rnd() * N * N); while (!this.free[c]); return c; }
  nearestFree(x, z) { let best = 0, bd = 1e9; for (let c = 0; c < N * N; c++) { if (!this.free[c]) continue; const p = this.centre(c), d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; best = c; } } return best; }

  /** Spreads distances outwards from the goal; the hunter then walks downhill. */
  plan(x, z) {
    const f = this.field.fill(1e9), start = this.nearestFree(x, z); let wave = [start]; f[start] = 0;
    while (wave.length) { const next = []; for (const c of wave) for (const [d, w] of [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, 1.41], [N - 1, 1.41], [-N + 1, 1.41], [-N - 1, 1.41]]) { const q = c + d; if (this.free[q] && f[c] + w < f[q] - 1e-4) { f[q] = f[c] + w; next.push(q); } } wave = next; }
  }

  /** Height of whatever is underneath a point: ground, boulder or ruin. */
  surface(x, z, from) { let y = from; for (let i = 0; i < 40; i++) { const d = this.solid(x, y, z); if (d < 0.015) break; y -= Math.max(d * 0.9, 0.015); if (y < -2) break; } return y; }

  /** Is there a clear line between two points? Stones, trunks and the log all block it. */
  clear(a, b) {
    const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); let t = 0.2;
    while (t < l - 0.2) { const h = this.solid(a[0] + d[0] / l * t, a[1] + d[1] / l * t, a[2] + d[2] / l * t); if (h < 0.03) return false; t += Math.max(h * 0.9, 0.05); }
    return true;
  }

  /** Something made a noise over there. Returns true if it goes to look. */
  hearAt(at, range) {
    if (!this.hittable || this.sees || this.stun > 0 || Math.hypot(at[0] - this.pos[0], at[2] - this.pos[2]) > range) return false;
    this.state = 'search'; this.goal = [at[0], at[2]]; this.wait = this.s.searchTime; this.think = 1.2; this.plan(...this.goal); this.aware = Math.min(this.aware, 0.5); return true;
  }
  /** Hit by a thrown pear: it reels back and loses track of you. It cannot be stunned again straight away. */
  stagger(push, player) {
    if (this.guard > 0) return false; const l = Math.hypot(push[0], push[2]) || 1; this.stun = this.s.stunTime; this.guard = this.s.stunTime + this.s.stunRest; this.vel = [push[0] / l * 2.2, push[2] / l * 2.2];
    this.state = 'search'; this.aware = 0; this.stretch *= 0.5; this.wait = this.s.searchTime; this.goal = [player[0], player[2]]; this.think = 1.2; this.plan(...this.goal); return true;
  }

  /** player = { head, look, noise 0..1, stillness 0..1 }, rage 0..1 makes it faster. Returns events. */
  update(dt, player, anger = 0) {
    const s = this.s, events = [], p = player.head; if (this.state === 'buried') return events;
    if (this.state === 'rising' || this.state === 'sinking') {
      this.rise = clamp(this.rise + (this.state === 'rising' ? dt / 2.2 : -dt / 2.5), 0, 1); const g = groundHeight(this.pos[0], this.pos[2]); this.pos[1] = g - 1.6 + this.rise * (1.6 + s.standHeight); this.poseHead(p, dt, false);
      if (this.state === 'rising' && this.rise >= 1) this.state = 'stalk'; if (this.state === 'sinking' && this.rise <= 0) { this.bury(); events.push({ type: 'sunk' }); } return events;
    }
    this.guard = Math.max(this.guard - dt, 0);
    if (this.stun > 0) { this.stun -= dt; const k = Math.exp(-5 * dt); this.vel[0] *= k; this.vel[1] *= k; if (this.solid(this.pos[0] + this.vel[0] * dt, this.pos[1], this.pos[2] + this.vel[1] * dt) > 0.4) { this.pos[0] += this.vel[0] * dt; this.pos[2] += this.vel[1] * dt; } this.poseHead(p, dt, false); this.walk(dt, events); return events; }
    const dx = p[0] - this.pos[0], dz = p[2] - this.pos[2], flat = Math.hypot(dx, dz), dist = Math.hypot(flat, p[1] - this.pos[1]);

    // LOOK. Being behind it, far away or behind something solid keeps you hidden.
    const facing = (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / (flat || 1), still = player.stillness || 0, inView = dist < s.sightRange * (1 - 0.5 * still) && (facing > s.sightCone || dist < 2.2);
    this.sees = inView && this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p);
    this.aware = clamp(this.aware + (this.sees ? dt / (0.25 + dist * 0.1) * (1 - 0.6 * still) * (this.frozen ? 0.15 : 1) : -dt * 0.35), 0, 1);
    if (this.sees && this.aware >= 1 && this.state !== 'hunt') { this.state = 'hunt'; events.push({ type: 'spot', at: [...this.head] }); }
    // STATUE. While it is stalking you it stops dead whenever you look at it. Stare too long and it charges.
    const look = player.look, watched = look && this.state === 'stalk' && dist < 13 && -(dx * look[0] + (p[1] - this.head[1]) * look[1] + dz * look[2]) / (Math.hypot(dx, p[1] - this.head[1], dz) || 1) > 0.86 && this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p);
    if (watched && !this.frozen) events.push({ type: 'freeze', at: [...this.head] }); this.frozen = !!watched; this.stared = watched ? this.stared + dt : Math.max(this.stared - dt * 0.5, 0);
    if (watched && this.stared > s.patience) { this.frozen = false; this.stared = 0; this.aware = 1; this.state = 'hunt'; this.unseen = 0; events.push({ type: 'spot', at: [...this.head] }); }
    if (this.frozen) { this.vel = [0, 0]; if (this.touches(p)) events.push({ type: 'catch' }); return events; } // do not hug the statue
    // BURROW. If it cannot find you it sinks away, and comes up somewhere worse.
    this.roam = this.state === 'stalk' && this.aware < 0.2 ? this.roam + dt : 0; if (this.roam > s.burrowAfter) { this.state = 'sinking'; this.rise = 1; this.roam = 0; events.push({ type: 'sink', at: [...this.pos] }); return events; }
    // LISTEN. Hard slaps and flaps carry; slow, gentle movement does not.
    if (this.state !== 'hunt' && !(this.state === 'search' && this.wait > s.searchTime - 1) && player.noise > 0.12 && dist < player.noise * s.hearingRange) { if (this.state !== 'search') events.push({ type: 'hear', at: [...this.head] }); this.state = 'search'; this.goal = [p[0] + this.rnd() - 0.5, p[2] + this.rnd() - 0.5]; this.wait = s.searchTime; this.think = 1.2; this.plan(...this.goal); }

    if (this.state === 'hunt') {
      if (this.sees || dist < 2) { this.unseen = 0; this.goal = [p[0], p[2]]; } else if ((this.unseen += dt) > s.loseTime) { this.state = 'search'; this.wait = s.searchTime; this.aware = 0.4; events.push({ type: 'lose', at: [...this.head] }); }
    } else {
      const there = !this.goal || Math.hypot(this.goal[0] - this.pos[0], this.goal[1] - this.pos[2]) < 0.9 || this.field[this.cell(this.pos[0], this.pos[2])] < 1.5;
      if (this.state === 'search' && (this.wait -= dt) <= 0) { this.state = 'stalk'; this.goal = null; }
      if (there || !this.goal) { // choose somewhere new: near you, or anywhere
        const r = this.rnd(), near = this.state === 'search' ? [this.pos[0], this.pos[2], 3.5] : r < 0.6 ? [p[0], p[2], 5] : null, a = this.rnd() * 6.283;
        this.goal = near ? [near[0] + Math.cos(a) * near[2], near[1] + Math.sin(a) * near[2]] : this.centre(this.randomCell()); this.goal = this.centre(this.nearestFree(...this.goal)); this.think = 0;
      }
    }
    if (!this.goal) this.goal = [this.pos[0], this.pos[2]];
    if ((this.think -= dt) <= 0) { this.plan(...this.goal); this.think = this.state === 'hunt' ? 0.3 : 1.2; }

    // Perched or hovering out of reach? Its legs simply keep growing.
    const above = p[1] - this.pos[1], hungry = this.state === 'hunt' && flat < 4 && above > 0.1;
    this.stretch = clamp(this.stretch + (hungry ? s.growSpeed * (1 + anger * 0.5) : -1.3) * dt, 0, s.maxStretch);

    // MOVE: straight at you when close or towering over obstacles, otherwise along the plan.
    let wx, wz; const here = this.cell(this.pos[0], this.pos[2]);
    if (this.state === 'hunt' && (this.stretch > 0.8 || (flat < 1.6 && this.sees))) { wx = dx; wz = dz; }
    else { let best = here, v = this.field[here]; for (const o of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) if (this.field[here + o] < v) { v = this.field[here + o]; best = here + o; } const c = v >= 1e9 ? this.centre(this.nearestFree(this.pos[0], this.pos[2])) : best === here ? this.goal : this.centre(best); wx = c[0] - this.pos[0]; wz = c[1] - this.pos[2]; }
    const l = Math.hypot(wx, wz), top = (this.state === 'hunt' ? s.huntSpeed + anger * s.angerSpeed : this.state === 'search' ? s.searchSpeed : s.stalkSpeed) * (1 - 0.35 * this.stretch / s.maxStretch), pace = l < 0.25 ? l * 2 : top, k = 1 - Math.exp(-4.5 * dt);
    this.vel[0] += ((l ? wx / l : 0) * pace - this.vel[0]) * k; this.vel[1] += ((l ? wz / l : 0) * pace - this.vel[1]) * k;
    this.pos[0] += this.vel[0] * dt; this.pos[2] += this.vel[1] * dt;
    const r = Math.hypot(this.pos[0], this.pos[2]); if (r > LIMIT) { this.pos[0] *= LIMIT / r; this.pos[2] *= LIMIT / r; }
    for (let i = 0; i < 2; i++) { const d = this.solid(...this.pos) - 0.4; if (d < 0) { gradient(this.solid, ...this.pos, 0.06, this.n); const h = Math.hypot(this.n[0], this.n[2]); if (h > 0.25) { this.pos[0] -= this.n[0] / h * d; this.pos[2] -= this.n[2] / h * d; } else this.pos[1] -= d * 0.5; } }

    const base = Math.max(this.surface(this.pos[0], this.pos[2], this.pos[1]), groundHeight(this.pos[0], this.pos[2]) - 0.1), low = this.stretch > 0.8 ? groundHeight(this.pos[0], this.pos[2]) : base;
    this.pos[1] += (low + s.standHeight + this.stretch - this.pos[1]) * (1 - Math.exp(-4 * dt));
    const face = this.state === 'hunt' || this.sees ? [dx, dz] : this.vel, want = Math.atan2(-face[0], -face[1]); let turn = want - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw += clamp(turn, -s.turnSpeed * dt, s.turnSpeed * dt) * (Math.hypot(...face) > 0.1 ? 1 : 0);
    this.poseHead(p, dt, this.state === 'hunt'); this.walk(dt, events);
    // The clawed hand leaves the ground and reaches for you. It takes a moment, so you can still pull away.
    const near = this.state === 'hunt' ? clamp(1 - (Math.hypot(p[0] - this.pos[0], p[1] - this.pos[1], p[2] - this.pos[2]) - 0.75) / 1.1, 0, 1) : 0; this.grab += (near * 0.95 - this.grab) * (1 - Math.exp(-5 * dt)); this.claw = this.feet[1].pos.map((v, i) => v + (p[i] - v) * this.grab);
    if (this.touches(p)) events.push({ type: 'catch' });
    return events;
  }

  poseHead(p, dt, lunge) { // the neck strains towards you when it is close
    const far = Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]), above = p[1] - this.pos[1]; // stoops over you, straightens to look up
    this.lean += ((lunge ? clamp(0.5 + (1 - far / 2.5) * 0.45 - above * 0.3, 0.15, 0.95) : 0.28) - this.lean) * (1 - Math.exp(-5 * dt));
    const ahead = 0.52 * Math.sin(this.lean) + 0.1, neck = [this.pos[0] - Math.sin(this.yaw) * ahead, this.pos[1] + 0.52 * Math.cos(this.lean) + 0.44, this.pos[2] - Math.cos(this.yaw) * ahead], d = p.map((v, i) => v - neck[i]), l = Math.hypot(...d) || 1, reach = lunge ? clamp(1 - (l - 0.9) / 1.6, 0, 1) * Math.min(1.05, l) : 0, k = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < 3; i++) this.head[i] += (neck[i] + d[i] / l * reach - this.head[i]) * (this.head[1] < -2.5 ? 1 : k);
  }

  footTarget(f) {
    const a = f.a - this.yaw; let r = 0.78 + this.stretch * 0.1; while (r > 0.3 && this.solid(this.pos[0] + Math.sin(a) * r, this.pos[1], this.pos[2] - Math.cos(a) * r) < 0.06) r *= 0.8; // tuck in beside walls
    let x = this.pos[0] + Math.sin(a) * r + this.vel[0] * 0.24, z = this.pos[2] - Math.cos(a) * r + this.vel[1] * 0.24; const h = Math.hypot(x, z); if (h > 11.2) { x *= 11.2 / h; z *= 11.2 / h; }
    for (let i = 0; i < 6 && this.solid(x, this.pos[1], z) < 0.06; i++) { x += (this.pos[0] - x) * 0.35; z += (this.pos[2] - z) * 0.35; }
    for (let i = 0; ; i++) { // find real ground; if the spot is no good, try nearer the body
      const from = Math.max(this.pos[1], groundHeight(x, z) + 0.3), y = clamp(this.surface(x, z, from), groundHeight(x, z) - 0.15, this.pos[1] + 0.5); if (i > 6 || Math.abs(this.solid(x, y, z)) < 0.05) return [x, y, z];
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
