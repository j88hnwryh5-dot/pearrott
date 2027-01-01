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

  bury() { this.state = 'buried'; this.aware = 0; this.unseen = 0; this.stretch = 0; this.rise = 0; this.lean = 0.25; this.sees = false; this.think = 0; this.goal = null; this.wait = 0; this.pos[1] = -4; this.head = [...this.pos]; }

  /** Climbs out of the ground at the open spot furthest from the player. */
  wake(player) {
    let best = -1, far = -1; for (let t = 0; t < 60; t++) { const c = this.randomCell(), p = this.centre(c), d = Math.hypot(p[0] - player[0], p[1] - player[2]); if (d > far) { far = d; best = c; } }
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

  /** player = { head, noise 0..1 }, anger 0..1 rises as pears are taken. Returns events. */
  update(dt, player, anger = 0, lures = []) {
    const s = this.s, events = [], p = player.head; if (this.state === 'buried') return events;
    if (this.state === 'rising' || this.state === 'sinking') {
      this.rise = clamp(this.rise + (this.state === 'rising' ? dt / 2.2 : -dt / 2.5), 0, 1); const g = groundHeight(this.pos[0], this.pos[2]); this.pos[1] = g - 1.6 + this.rise * (1.6 + s.standHeight); this.poseHead(p, dt, false);
      if (this.state === 'rising' && this.rise >= 1) this.state = 'stalk'; if (this.state === 'sinking' && this.rise <= 0) this.bury(); return events;
    }
    const dx = p[0] - this.pos[0], dz = p[2] - this.pos[2], flat = Math.hypot(dx, dz), dist = Math.hypot(flat, p[1] - this.pos[1]);

    // LOOK. Being behind it, far away or behind something solid keeps you hidden.
    const facing = (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / (flat || 1), inView = dist < s.sightRange && (facing > s.sightCone || dist < 2.2);
    this.sees = inView && this.clear([this.pos[0], this.pos[1] + 0.35, this.pos[2]], p);
    this.aware = clamp(this.aware + (this.sees ? dt / (0.25 + dist * 0.1) : -dt * 0.35), 0, 1);
    if (this.sees && this.aware >= 1 && this.state !== 'hunt') { this.state = 'hunt'; events.push({ type: 'spot', at: [...this.head] }); }
    // LISTEN. Hard slaps and flaps carry; slow, gentle movement does not.
    if (this.state !== 'hunt' && !(this.state === 'search' && this.wait > s.searchTime - 1) && player.noise > 0.12 && dist < player.noise * s.hearingRange) { if (this.state !== 'search') events.push({ type: 'hear', at: [...this.head] }); this.state = 'search'; this.goal = [p[0] + this.rnd() - 0.5, p[2] + this.rnd() - 0.5]; this.wait = s.searchTime; this.think = 0; }

    if (this.state === 'hunt') {
      if (this.sees || dist < 2) { this.unseen = 0; this.goal = [p[0], p[2]]; } else if ((this.unseen += dt) > s.loseTime) { this.state = 'search'; this.wait = s.searchTime; this.aware = 0.4; events.push({ type: 'lose', at: [...this.head] }); }
    } else {
      const there = !this.goal || Math.hypot(this.goal[0] - this.pos[0], this.goal[1] - this.pos[2]) < 0.9 || this.field[this.cell(this.pos[0], this.pos[2])] < 1.5;
      if (this.state === 'search' && (this.wait -= dt) <= 0) { this.state = 'stalk'; this.goal = null; }
      if (there || !this.goal) { // choose somewhere new: near you, near a pear, or anywhere
        const r = this.rnd(), near = this.state === 'search' ? [this.pos[0], this.pos[2], 3.5] : r < 0.4 ? [p[0], p[2], 7] : r < 0.75 && lures.length ? [...lures[Math.floor(this.rnd() * lures.length)], 2] : null, a = this.rnd() * 6.283;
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
    const look = this.state === 'hunt' || this.sees ? [dx, dz] : this.vel, want = Math.atan2(-look[0], -look[1]); let turn = want - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw += clamp(turn, -s.turnSpeed * dt, s.turnSpeed * dt) * (Math.hypot(...look) > 0.1 ? 1 : 0);
    this.poseHead(p, dt, this.state === 'hunt'); this.walk(dt, events);
    if (this.state === 'hunt' && Math.hypot(...this.head.map((v, i) => v - p[i])) < s.catchDistance) events.push({ type: 'catch' });
    return events;
  }

  poseHead(p, dt, lunge) { // the neck strains towards you when it is close
    const far = Math.hypot(p[0] - this.pos[0], p[2] - this.pos[2]), above = p[1] - this.pos[1]; // stoops over you, straightens to look up
    this.lean += ((lunge ? clamp(0.5 + (1 - far / 2.5) * 0.45 - above * 0.3, 0.15, 0.95) : 0.28) - this.lean) * (1 - Math.exp(-5 * dt));
    const ahead = 0.52 * Math.sin(this.lean) + 0.1, neck = [this.pos[0] - Math.sin(this.yaw) * ahead, this.pos[1] + 0.52 * Math.cos(this.lean) + 0.2, this.pos[2] - Math.cos(this.yaw) * ahead], d = p.map((v, i) => v - neck[i]), l = Math.hypot(...d) || 1, reach = lunge ? clamp(1 - (l - 0.9) / 1.6, 0, 1) * Math.min(0.75, l) : 0, k = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < 3; i++) this.head[i] += (neck[i] + d[i] / l * reach - this.head[i]) * (this.head[1] < -2.5 ? 1 : k);
  }

  footTarget(f) {
    const a = f.a - this.yaw; let r = 0.78 + this.stretch * 0.1; while (r > 0.3 && this.solid(this.pos[0] + Math.sin(a) * r, this.pos[1], this.pos[2] - Math.cos(a) * r) < 0.06) r *= 0.8; // tuck in beside walls
    let x = this.pos[0] + Math.sin(a) * r + this.vel[0] * 0.24, z = this.pos[2] - Math.cos(a) * r + this.vel[1] * 0.24; const h = Math.hypot(x, z); if (h > 11.2) { x *= 11.2 / h; z *= 11.2 / h; }
    for (let i = 0; i < 6 && this.solid(x, this.pos[1], z) < 0.06; i++) { x += (this.pos[0] - x) * 0.35; z += (this.pos[2] - z) * 0.35; }
    const from = Math.max(this.pos[1], groundHeight(x, z) + 0.3); return [x, clamp(this.surface(x, z, from), groundHeight(x, z) - 0.15, this.pos[1] + 0.5), z];
  }

  walk(dt, events) {
    this.feet.forEach((f, i) => {
      if (f.t < 1) { const was = f.t; f.t = Math.min(f.t + dt / clamp(0.5 / (Math.hypot(...this.vel) + 0.01), 0.15, 0.34), 1); const e = f.t * f.t * (3 - 2 * f.t); for (let a = 0; a < 3; a++) f.pos[a] = f.from[a] + (f.to[a] - f.from[a]) * e; f.pos[1] += Math.sin(f.t * Math.PI) * (0.3 + this.stretch * 0.1); if (was < 1 && f.t === 1) events.push({ type: 'step', at: [...f.pos] }); return; }
      if (this.feet[1 - i].t < 1) return; // one arm always holds it up
      const want = this.footTarget(f); if (Math.hypot(want[0] - f.pos[0], want[2] - f.pos[2]) > 0.42) { f.from = [...f.pos]; f.to = want; f.t = 0; }
    });
  }
}
