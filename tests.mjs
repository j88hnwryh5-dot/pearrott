// Automated checks for physics and world. Run with: node tests.mjs
import { SETTINGS as S } from './settings.js';
import { solidDistance, worldDistance, groundHeight, MIRROR, PEAR_SPOTS } from './level.js';
import { Locomotion } from './locomotion.js';
import { PearPhysics } from './pears.js';
import { SimulatedPlayer } from './simhands.js';
let failed = 0;
const check = (name, ok, info = '') => { console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (info !== '' ? '  [' + info + ']' : '')); if (!ok) failed++; };
const HEAD = [0, 1.6, 0], rest = { head: HEAD, hands: [null, null] }, f2 = v => +v.toFixed(2);
function spawn(solid = solidDistance, x = S.spawn.x, z = S.spawn.z, yaw = 0, h = 1.1) { const l = new Locomotion(solid, S.move); l.teleport([x, (solid === solidDistance ? groundHeight(x, z) : 0) + h, z], yaw, HEAD); return l; }
const run = (l, n, t, hz = 72) => { for (let i = 0; i < n; i++) l.step(1 / hz, typeof t === 'function' ? t(i) : t); };
const flat = (x, y) => y, wallWorld = (x, y, z) => Math.min(y, z + 2);

{ const l = spawn(); run(l, 200, rest); const gap = l.head[1] - groundHeight(l.head[0], l.head[2]); check('falls and rests on the ground', l.grounded && gap > 0.6 && gap < 0.85, f2(gap) + ' m eye height'); const p = [...l.head]; run(l, 300, rest); check('no drift or jitter at rest', Math.hypot(l.head[0] - p[0], l.head[2] - p[2]) < 0.02, Math.hypot(...l.head.map((v, i) => v - p[i])).toFixed(4)); }
{ const l = spawn(flat); run(l, 120, rest); const y = l.head[1], z0 = l.head[2];
  const at = (d, z) => ({ head: HEAD, hands: [[-0.25, 1.6 - d, z], [0.25, 1.6 - d, z]] });
  run(l, 30, i => at(0.4 + i * 0.01, -0.3)); run(l, 20, i => at(0.72, -0.3 + i * 0.03)); const dz = z0 - l.head[2];
  check('pulling hands back along the floor moves you forward', dz > 0.4, f2(dz) + ' m'); }
{ const l = spawn(flat); run(l, 120, rest); const y = l.head[1]; let top = 0;
  run(l, 30, () => ({ head: HEAD, hands: [[-0.25, 0.95, -0.1], [0.25, 0.95, -0.1]] }));
  run(l, 8, i => ({ head: HEAD, hands: [[-0.25, 0.9 - i * 0.045, -0.1], [0.25, 0.9 - i * 0.045, -0.1]] }));
  for (let i = 0; i < 90; i++) { l.step(1 / 72, { head: HEAD, hands: [[-0.25, 1.2, -0.3], [0.25, 1.2, -0.3]] }); top = Math.max(top, l.head[1] - y); }
  check('slamming both hands down jumps', top > 0.5 && top < 2.5, f2(top) + ' m'); }
{ // brace between two walls and climb, hand over hand (one flat wall alone just pushes you away)
  const gap = (x, y) => Math.min(y, 0.5 - Math.abs(x)), l = spawn(gap, 0, 0); run(l, 100, rest); const y = l.head[1];
  run(l, 720, i => { const hand = k => { const t = (i / 36 + k) % 2, side = k ? 1 : -1; return t < 1.15 ? [side * 0.85, 1.7 - t * 0.5, -0.15] : [side * 0.15, 1.12 + (t - 1.15) * 0.68, -0.15]; }; return { head: HEAD, hands: [hand(0), hand(1)] }; });
  check('can climb between two walls hand over hand', l.head[1] - y > 1.5, f2(l.head[1] - y) + ' m up in 10 s'); }
for (const hz of [72, 90, 120]) { const l = spawn(flat, 0, 0), sim = new SimulatedPlayer(); sim.move = [0, 1]; for (let i = 0; i < hz * 3; i++) l.step(1 / hz, sim.update(1 / hz)); check(`running gait at ${hz} Hz`, -l.head[2] > 3, f2(-l.head[2] / 3) + ' m/s'); }
{ const l = spawn(flat), sim = new SimulatedPlayer(); for (let i = 0; i < 100; i++) l.step(1 / 72, sim.update(1 / 72)); const y = l.head[1]; let top = 0; sim.hop = true; for (let i = 0; i < 100; i++) { l.step(1 / 72, sim.update(1 / 72)); top = Math.max(top, l.head[1] - y); } check('preview hop leaves the ground', top > 0.35, f2(top) + ' m'); }
{ // soak test: wander randomly around the real level
  let worst = 9, far = 0, fast = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let t = 0, frames = 0;
  for (let run = 0; run < 24; run++) { const l = spawn(solidDistance, 0, 6, rnd() * 6.28), sim = new SimulatedPlayer();
    for (let i = 0; i < 72 * 20; i++) { if (i % 50 === 0) { sim.move = [rnd() - 0.5, rnd() * 1.2]; if (rnd() < 0.5) sim.hop = true; } if (i % 120 === 0) l.turn((rnd() - 0.5) * 2, HEAD);
      const a = performance.now(); l.step(1 / 72, sim.update(1 / 72)); t += performance.now() - a; frames++;
      worst = Math.min(worst, solidDistance(l.head[0], l.head[1], l.head[2])); far = Math.max(far, Math.hypot(l.head[0], l.head[2])); fast = Math.max(fast, Math.hypot(...l.velocity)); if (!isFinite(l.head[0])) { check('finite', false); break; } } }
  check('8 minutes of random play: head never inside a wall', worst > 0.1, f2(worst) + ' m closest'); check('player never escapes the arena', far < 13.5, f2(far) + ' m'); check('speed stays under control', fast < 12, f2(fast) + ' m/s'); console.log('      physics cost', (t / frames).toFixed(3), 'ms per frame on this machine'); }
{ const l = spawn(), d = [l.head, [0, 0, 0]][0], at = [1.3, 1.4, 0.2], before = l.toWorld(at); l.turn(0.8, at); const after = l.toWorld(at); check('snap turn pivots on your head', Math.hypot(...before.map((v, i) => v - after[i])) < 1e-9); }
{ const p = new PearPhysics(solidDistance, PEAR_SPOTS.map(([x, z]) => [x, groundHeight(x, z) + 0.5, z]), S.hands), none = [{ active: false }, { active: false }]; for (let i = 0; i < 72 * 12; i++) p.step(1 / 72, none);
  check('pears settle on the ground and sleep', p.list.every(q => q.still > 0.6 && solidDistance(...q.pos) > 0.06), p.list.filter(q => q.still > 0.6).length + '/8');
  const q = p.list[0], h = { pos: [...q.pos], grip: 1, active: true }; p.step(1 / 72, [h, none[1]]); check('grip picks up a pear', q.heldBy === 0);
  for (let i = 0; i < 20; i++) { h.pos = [h.pos[0], h.pos[1] + 0.03, h.pos[2] - 0.05]; p.step(1 / 72, [h, none[1]]); } h.grip = 0; h.pos = [h.pos[0], h.pos[1] + 0.03, h.pos[2] - 0.05]; p.step(1 / 72, [h, none[1]]); check('letting go throws it', q.heldBy < 0 && q.vel[2] < -3, f2(Math.hypot(...q.vel)) + ' m/s'); for (let i = 0; i < 900; i++) p.step(1 / 72, none); check('thrown pear lands inside the level', solidDistance(...q.pos) > 0.05 && q.pos[1] > -1); }
{ check('mirror glass is solid, alcove behind is open', solidDistance(MIRROR.x - 0.06, 1, MIRROR.z) < 0 && worldDistance(MIRROR.x - 1.5, 1, MIRROR.z) > 0.3); }
console.log(failed ? `\n${failed} FAILED` : '\nAll checks passed'); process.exitCode = failed ? 1 : 0;
