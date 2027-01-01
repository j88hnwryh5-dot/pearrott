// Automated checks for physics and world. Run with: node tests.mjs
import { SETTINGS as S } from './settings.js';
import { solidDistance, worldDistance, groundHeight, MIRROR, PEAR_SPOTS } from './level.js';
import { Locomotion } from './locomotion.js';
import { Flight } from './flight.js';
import { PearPhysics } from './pears.js';

// A pretend player whose arms make running and hopping strokes. Used by these tests only.
const mix = (a, b, t) => a + (b - a) * t;
const EYE = 1.6;

class SimulatedPlayer {
  constructor() { this.move = [0, 0]; this.hop = false; this.grip = 0; this.phase = 0; this.hopTime = -1; this.pitch = 0; this.hands = [[-0.24, EYE - 0.42, -0.3], [0.24, EYE - 0.42, -0.3]]; }

  /** Returns tracked poses shaped exactly like the headset's. */
  update(dt) {
    const [mx, my] = this.move, amount = Math.min(Math.hypot(mx, my), 1);
    if (this.hop && this.hopTime < 0) this.hopTime = 0;
    this.hop = false;
    if (amount > 0.1) this.phase = (this.phase + dt * (1.1 + amount * 0.7)) % 1;
    const dirX = amount ? mx / Math.hypot(mx, my) : 0, dirZ = amount ? -my / Math.hypot(mx, my) : -1;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1; let goal = [side * 0.24, EYE - 0.42, -0.3], speed = 12;
      if (this.hopTime >= 0) { // both hands reach down, then shove hard
        const t = this.hopTime, reach = t < 0.16 ? 0.02 : 0.02 + Math.min((t - 0.16) / 0.14, 1) * 0.3, lean = amount > 0.1 ? Math.min(Math.max(t - 0.16, 0) / 0.14, 1) * 0.3 : 0;
        goal = t < 0.34 ? [side * 0.24 - dirX * lean, EYE - 0.49 - reach, -0.12 - dirZ * lean * (amount > 0.1 ? 1 : 0)] : goal; speed = 60;
      } else if (amount > 0.1) { // alternate strokes: plant, pull past the body, lift, repeat
        const p = (this.phase + i * 0.5) % 1, plant = p < 0.56, k = plant ? p / 0.56 : (p - 0.56) / 0.44, along = (plant ? mix(0.32, -0.34, k) : mix(-0.34, 0.32, k)) * (0.5 + amount * 0.5);
        goal = [side * 0.22 + dirX * along, EYE - (plant ? 0.565 : 0.565 - Math.sin(k * Math.PI) * 0.22), dirZ * along]; speed = 45;
      }
      const f = 1 - Math.exp(-speed * dt); for (let a = 0; a < 3; a++) this.hands[i][a] += (goal[a] - this.hands[i][a]) * f;
    }
    if (this.hopTime >= 0 && (this.hopTime += dt) > 0.6) this.hopTime = -1;
    return { head: [0, EYE, 0], hands: [[...this.hands[0]], [...this.hands[1]]] };
  }
}

let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (info !== '' ? '  [' + info + ']' : '')); if (!ok) failed++; };
const HEAD = [0, 1.6, 0], rest = { head: HEAD, hands: [null, null] }, f2 = v => +v.toFixed(2);
function spawn(solid = solidDistance, x = S.spawn.x, z = S.spawn.z, yaw = 0, h = 1.1) { const l = new Locomotion(solid, S.move); l.flight = new Flight(S.fly); l.teleport([x, (solid === solidDistance ? groundHeight(x, z) : 0) + h, z], yaw, HEAD); return l; }
const run = (l, n, t, hz = 72) => { for (let i = 0; i < n; i++) l.step(1 / hz, typeof t === 'function' ? t(i) : t); };
const flat = (x, y) => y, wallWorld = (x, y, z) => Math.min(y, z + 2);

{ const l = spawn(); run(l, 200, rest); const gap = l.head[1] - groundHeight(l.head[0], l.head[2]); check('falls and rests on the ground', l.grounded && gap > 0.45 && gap < 0.58, f2(gap) + ' m eye height'); const p = [...l.head]; run(l, 300, rest); check('no drift or jitter at rest', Math.hypot(l.head[0] - p[0], l.head[2] - p[2]) < 0.02, Math.hypot(...l.head.map((v, i) => v - p[i])).toFixed(4)); }
{ const l = spawn(flat); run(l, 120, rest); const y = l.head[1], z0 = l.head[2];
  const at = (d, z) => ({ head: HEAD, hands: [[-0.25, 1.6 - d, z], [0.25, 1.6 - d, z]] });
  run(l, 30, i => at(0.2 + i * 0.01, -0.3)); run(l, 20, i => at(0.52, -0.3 + i * 0.03)); const dz = z0 - l.head[2];
  check('pulling hands back along the floor moves you forward', dz > 0.4, f2(dz) + ' m'); }
{ const l = spawn(flat); run(l, 120, rest); const y = l.head[1]; let top = 0;
  run(l, 30, () => ({ head: HEAD, hands: [[-0.25, 1.15, -0.1], [0.25, 1.15, -0.1]] }));
  run(l, 8, i => ({ head: HEAD, hands: [[-0.25, 1.1 - i * 0.045, -0.1], [0.25, 1.1 - i * 0.045, -0.1]] }));
  for (let i = 0; i < 90; i++) { l.step(1 / 72, { head: HEAD, hands: [[-0.25, 1.2, -0.3], [0.25, 1.2, -0.3]] }); top = Math.max(top, l.head[1] - y); }
  check('slamming both hands down jumps', top > 0.5 && top < 2.5, f2(top) + ' m'); }
{ // brace between two walls and climb, hand over hand (one flat wall alone just pushes you away)
  const gap = (x, y) => Math.min(y, 0.5 - Math.abs(x)), l = spawn(gap, 0, 0); run(l, 100, rest); const y = l.head[1];
  run(l, 720, i => { const hand = k => { const t = (i / 36 + k) % 2, side = k ? 1 : -1; return t < 1.15 ? [side * 0.85, 1.7 - t * 0.5, -0.15] : [side * 0.15, 1.12 + (t - 1.15) * 0.68, -0.15]; }; return { head: HEAD, hands: [hand(0), hand(1)] }; });
  check('can climb between two walls hand over hand', l.head[1] - y > 1.5, f2(l.head[1] - y) + ' m up in 10 s'); }
for (const reach of [0.5, 0.55, 0.6]) { // how far below the eyes the hands can get, small child upwards
  const l = spawn(flat); run(l, 120, rest); const z0 = l.head[2]; const sweep = (k, side) => { const p = k % 1, down = p < 0.5, s = down ? p * 2 : 2 - p * 2; return [side * 0.2, 1.6 - (down ? reach : reach - 0.12), -0.22 + s * 0.4]; };
  run(l, 216, i => ({ head: HEAD, hands: [sweep(i / 40, -1), sweep(i / 40 + 0.5, 1)] })); check(`arms reaching only ${reach} m below the eyes can walk`, z0 - l.head[2] > 1.2, f2((z0 - l.head[2]) / 3) + ' m/s'); }
for (const hz of [72, 90, 120]) { const l = spawn(flat, 0, 0), sim = new SimulatedPlayer(); sim.move = [0, 1]; for (let i = 0; i < hz * 3; i++) l.step(1 / hz, sim.update(1 / hz)); check(`running gait at ${hz} Hz`, -l.head[2] > 3, f2(-l.head[2] / 3) + ' m/s'); }
{ const l = spawn(flat), sim = new SimulatedPlayer(); for (let i = 0; i < 100; i++) l.step(1 / 72, sim.update(1 / 72)); const y = l.head[1]; let top = 0; sim.hop = true; for (let i = 0; i < 100; i++) { l.step(1 / 72, sim.update(1 / 72)); top = Math.max(top, l.head[1] - y); } check('two-handed hop leaves the ground', top > 0.35, f2(top) + ' m'); }
{ // soak test: wander randomly around the real level
  let worst = 9, far = 0, fast = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let t = 0, frames = 0;
  for (let run = 0; run < 24; run++) { const l = spawn(solidDistance, 0, 6, rnd() * 6.28), sim = new SimulatedPlayer();
    for (let i = 0; i < 72 * 20; i++) { if (i % 50 === 0) { sim.move = [rnd() - 0.5, rnd() * 1.2]; if (rnd() < 0.5) sim.hop = true; } if (i % 120 === 0) l.turn((rnd() - 0.5) * 2, HEAD);
      const a = performance.now(); l.step(1 / 72, sim.update(1 / 72)); t += performance.now() - a; frames++;
      worst = Math.min(worst, solidDistance(l.head[0], l.head[1], l.head[2])); far = Math.max(far, Math.hypot(l.head[0], l.head[2])); fast = Math.max(fast, Math.hypot(...l.velocity)); if (!isFinite(l.head[0])) { check('finite', false); break; } } }
  check('8 minutes of random play: head never inside a wall', worst > 0.1, f2(worst) + ' m closest'); check('player never escapes the arena', far < 13.5, f2(far) + ' m'); check('speed stays under control', fast < 12, f2(fast) + ' m/s'); console.log('      physics cost', (t / frames).toFixed(3), 'ms per frame on this machine'); }
// ---- Flight. half = half the distance between the hands; rate = flaps per second ----
const wings = (half, t, rate, size = 0.3) => { const p = (t * rate) % 1, y = p < 0.4 ? size - (p / 0.4) * 2 * size : -size + ((p - 0.4) / 0.6) * 2 * size; return { head: HEAD, hands: [[-half, 1.45 + y, -0.05], [half, 1.45 + y, -0.05]] }; };
const out = (half, tilt = 0) => ({ head: HEAD, hands: [[-half, 1.42 + tilt, 0], [half, 1.42 - tilt, 0]] });
const fly = (l, secs, pose, hz = 72) => { for (let i = 0; i < secs * hz; i++) l.step(1 / hz, pose(i / hz)); };
for (const [who, half, size] of [['adult', 0.72, 0.32], ['child', 0.45, 0.24], ['small child', 0.4, 0.2]]) { const l = spawn(flat, 0, 0); run(l, 60, rest); const y = l.head[1]; fly(l, 4, t => wings(half, t, 1.5, size)); check(`${who} arms: flapping flies up from the ground`, l.head[1] - y > 2, f2(l.head[1] - y) + ' m after 4 s'); }
for (const hz of [72, 120]) { const l = spawn(flat, 0, 0); run(l, 60, rest); fly(l, 3, t => wings(0.65, t, 1.5), hz); console.log(`      height after 3 s of flapping at ${hz} Hz: ${f2(l.head[1])} m`); }
{ const l = spawn(flat, 0, 0); run(l, 60, rest); let top = 0; fly(l, 30, t => { top = Math.max(top, l.head[1]); return wings(0.72, t, 2.2, 0.35); }); check('frantic flapping cannot pass the ceiling', top < 10.5, f2(top) + ' m'); }
for (const [who, half] of [['adult', 0.72], ['child', 0.47]]) { const l = spawn(flat, 0, 0, 0, 6); fly(l, 3, () => out(half)); check(`${who} arms: gliding sinks gently and moves forwards`, l.velocity[1] > -1.4 && -l.head[2] > 4, `${f2(-l.velocity[1])} m/s down, ${f2(-l.head[2])} m forwards in 3 s`); }
{ const l = spawn(flat, 0, 0, 0, 6); fly(l, 0.8, () => ({ head: HEAD, hands: [[-0.2, 1.2, -0.1], [0.2, 1.2, -0.1]] })); check('tucking your arms in makes you drop', l.velocity[1] < -6, f2(-l.velocity[1]) + ' m/s down'); }
{ const l = spawn(flat, 0, 0), sim = new SimulatedPlayer(); let most = 0; for (let i = 0; i < 300; i++) { if (i % 60 === 0) sim.hop = true; l.step(1 / 72, sim.update(1 / 72)); most = Math.max(most, l.head[1]); } check('an ordinary jump stays an ordinary jump', most < 1.3, f2(most) + ' m'); }
{ const a = spawn(flat, 0, 0, 0, 6), b = spawn(flat, 0, 0, 0, 6); fly(a, 2, () => out(0.7, -0.2)); fly(b, 2, () => out(0.7, 0.2)); check('dipping a wing steers that way', a.head[0] < -0.8 && b.head[0] > 0.8, f2(a.head[0]) + ' / ' + f2(b.head[0]) + ' m'); }
{ const l = spawn(flat, 0, 0, 0, 6); l.yaw = Math.PI / 2; fly(l, 2, () => out(0.7)); check('gliding follows the way you face after turning', l.head[0] < -2, f2(l.head[0]) + ' m'); }
{ const l = spawn(flat, 0, 0), sim = new SimulatedPlayer(); sim.move = [0, 1]; let lift = 0, glide = 0, high = 0; for (let i = 0; i < 600; i++) { l.step(1 / 72, sim.update(1 / 72)); lift += l.flight.power / 72 * S.fly.flapLift; glide = Math.max(glide, l.flight.glide); high = Math.max(high, l.head[1]); } check('ordinary running does not turn into flying', lift < 0.3 && glide < 0.1 && high < 1.2, `lift ${f2(lift)}, glide ${f2(glide)}`); }
{ let worst = 9, far = 0, high = 0, seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 24; n++) { const l = spawn(solidDistance, 0, 6, rnd() * 6.28); let mode = 0, tilt = 0;
    for (let i = 0; i < 72 * 20; i++) { if (i % 90 === 0) { mode = rnd(); tilt = (rnd() - 0.5) * 0.5; } if (i % 100 === 0) l.turn((rnd() - 0.5) * 2, HEAD); l.step(1 / 72, mode < 0.6 ? wings(0.65, i / 72, 1.6) : out(0.65, tilt)); worst = Math.min(worst, solidDistance(...l.head)); far = Math.max(far, Math.hypot(l.head[0], l.head[2])); high = Math.max(high, l.head[1]); } }
  check('8 minutes of random flying: never inside walls, never escapes', worst > 0.1 && far < 13.5 && high < 10.5, `closest ${f2(worst)} m, furthest ${f2(far)} m, highest ${f2(high)} m`); }

{ const l = spawn(), d = [l.head, [0, 0, 0]][0], at = [1.3, 1.4, 0.2], before = l.toWorld(at); l.turn(0.8, at); const after = l.toWorld(at); check('snap turn pivots on your head', Math.hypot(...before.map((v, i) => v - after[i])) < 1e-9); }
{ const p = new PearPhysics(solidDistance, PEAR_SPOTS.map(([x, z]) => [x, groundHeight(x, z) + 0.5, z]), S.hands), none = [{ active: false }, { active: false }]; for (let i = 0; i < 72 * 12; i++) p.step(1 / 72, none);
  check('pears settle on the ground and sleep', p.list.every(q => q.still > 0.6 && solidDistance(...q.pos) > 0.06), p.list.filter(q => q.still > 0.6).length + '/8');
  const q = p.list[0], h = { pos: [...q.pos], grip: 1, active: true }; p.step(1 / 72, [h, none[1]]); check('grip picks up a pear', q.heldBy === 0);
  for (let i = 0; i < 20; i++) { h.pos = [h.pos[0], h.pos[1] + 0.03, h.pos[2] - 0.05]; p.step(1 / 72, [h, none[1]]); } h.grip = 0; h.pos = [h.pos[0], h.pos[1] + 0.03, h.pos[2] - 0.05]; p.step(1 / 72, [h, none[1]]); check('letting go throws it', q.heldBy < 0 && q.vel[2] < -3, f2(Math.hypot(...q.vel)) + ' m/s'); for (let i = 0; i < 900; i++) p.step(1 / 72, none); check('thrown pear lands inside the level', solidDistance(...q.pos) > 0.05 && q.pos[1] > -1); }
{ check('mirror glass is solid, alcove behind is open', solidDistance(MIRROR.x - 0.06, 1, MIRROR.z) < 0 && worldDistance(MIRROR.x - 1.5, 1, MIRROR.z) > 0.3); }
console.log(failed ? `\n${failed} FAILED` : '\nAll checks passed'); process.exitCode = failed ? 1 : 0;
