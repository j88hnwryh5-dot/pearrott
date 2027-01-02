// The monsters a player can BE. The Blind One is built from the project's own "phase 5" drawing; the Reaper is our own
// take on the old folk figure: a hollow hooded robe with a scythe where its right arm should end. Both face -Z.
import { smin, limb, ellipsoid, ball, noise, mix3, smoothstep, clamp } from './math.js';
import { sculpt, place } from './sculpt.js';
import { toGeometry, worldMaterial, stained } from './materials.js';
import { BUILD } from './build.js';
import { finish, steel, HunterBody } from './hunterbody.js';
import { blindParts, JAW, CHEEK, THROAT } from './blind.js';
import { scareParts, rottenParts, SCARE_JAW, ROTTEN_JAW } from './shapes-new.js';
import { matronParts, drownedParts, MATRON_JAW, DROWNED_JAW } from './shapes-deep.js';
import { mummyParts, dollParts, yetiParts, MUMMY_JAW, DOLL_JAW, YETI_JAW } from './shapes-more.js';
import { spiderParts, loggerParts, stokerParts, keeperParts, SPIDER_JAW, LOGGER_JAW, STOKER_JAW, KEEPER_JAW } from './shapes-wild.js';
import { gunnerParts, cookParts, plumberParts, joinerParts, GUNNER_JAW, COOK_JAW, PLUMBER_JAW, JOINER_JAW, MUZZLE, CUP } from './shapes-tools.js';

const H = Math.hypot, INK = [0.3, 0.02, 0.025], RED = [0.2, 0.05, 0.05], PALE = [0.36, 0.25, 0.22], DARK = [0.03, 0.008, 0.01], BONE = [0.5, 0.46, 0.38], ROBE = [0.075, 0.075, 0.085], FADED = [0.19, 0.185, 0.2];
export { BUILD } from './build.js';

const scratch = (x, y, z, c = PALE) => mix3(mix3(c, RED, smoothstep(0.3, 0.65, noise(x * 9, y * 5, z * 9))), INK, smoothstep(0.56, 0.72, noise(x * 46, y * 8, z * 46)) * 0.85);
const chain = (x, y, z, p, r0, r1) => { let d = 9; for (let i = 0; i < p.length - 1; i++) d = Math.min(d, limb(x, y, z, p[i], p[i + 1], r0 + (r1 - r0) * i / (p.length - 1), r0 + (r1 - r0) * (i + 1) / (p.length - 1))); return d; };
/** A limb piece from the origin along -Z with knuckly ends. */
const rod = (L, r, knob, paint) => finish(sculpt((x, y, z) => smin(limb(x, y, z, [0, 0, 0], [0, 0, -L], r, r * 0.8), Math.min(ball(x, y, z, 0.006, 0, 0, knob), ball(x, y, z, -0.006, 0, -L, knob * 0.95)), 0.03) + (noise(x * 30, y * 30, z * 8) - 0.5) * 0.012, { min: [-0.08, -0.08, -L - 0.07], max: [0.08, 0.08, 0.07] }, 0.0135), (x, y, z) => mix3(paint(x, y, z), INK, Math.max(smoothstep(-0.06, 0, z), smoothstep(-L + 0.06, -L, z)) * 0.7));

function claws(n, L) { const s = []; for (let i = 0; i < n; i++) { const q = (i / (n - 1) - 0.5) * 2, k = L * (1 - Math.abs(q) * 0.22); s.push([[q * 0.02, 0, -0.01], [q * 0.05, 0.012, -L * 0.3]], [[q * 0.05, 0.012, -L * 0.3], [q * 0.07, 0.022, -L * 0.62]], [[q * 0.07, 0.022, -L * 0.62], [q * 0.08, -0.012, -k]]); } return (x, y, z) => { let d = ellipsoid(x, y, z, 0, 0, 0, 0.042, 0.026, 0.045); s.forEach(([a, b], i) => { d = smin(d, limb(x, y, z, a, b, i % 3 === 2 ? 0.0125 : 0.014, i % 3 === 2 ? 0.002 : 0.0125), 0.006); }); return d; }; }
const clawHand = (n, L, paint) => finish(sculpt(claws(n, L), { min: [-0.13, -0.06, -L - 0.02], max: [0.13, 0.07, 0.07] }, 0.0095), (x, y, z) => mix3(paint(x, y, z), INK, smoothstep(-L * 0.6, -L, z) * 0.9));

// ---- The Reaper ----
const HINGE = [0, -0.085, 0.01];
function reaperHood() { // origin at the eyes: a skull deep inside a torn hood
  const hood = (x, y, z) => { let d = ellipsoid(x, y, z, 0, 0.015, 0.05, 0.19, 0.235, 0.225); d = smin(d, limb(x, y, z, [0, 0.19, 0.06], [0, 0.285, 0.17], 0.07, 0.015), 0.07); d = smin(d, ellipsoid(x, y, z, 0, -0.25, 0.05, 0.23, 0.13, 0.17), 0.09); const face = ellipsoid(x, y, z, 0, -0.02, -0.16, 0.125, 0.185, 0.25); return Math.max(d + Math.sin(Math.atan2(x, z) * 9 + y * 8) * 0.006, -face, -(ellipsoid(x, y, z, 0, 0.0, 0.03, 0.146, 0.195, 0.2))) ; };
  const back = (x, y, z) => ellipsoid(x, y, z, 0, -0.05, 0.13, 0.15, 0.22, 0.06);
  const eye = (x, y, z) => ellipsoid(Math.abs(x), y, z, 0.046, 0.005, -0.085, 0.032, 0.03, 0.05), nose = (x, y, z) => limb(Math.abs(x), y, z, [0.003, -0.045, -0.1], [0.012, -0.075, -0.1], 0.006, 0.009);
  const skull = (x, y, z) => { const a = Math.abs(x); let d = smin(ellipsoid(x, y, z, 0, 0.035, 0.0, 0.1, 0.11, 0.1), ellipsoid(x, y, z, 0, -0.09, -0.035, 0.062, 0.06, 0.055), 0.035); d = smin(d, limb(a, y, z, [0.085, -0.035, -0.03], [0.055, -0.055, -0.07], 0.016, 0.014), 0.02); d = smin(d, limb(a, y, z, [0.075, -0.1, 0.01], [0.02, -0.165, -0.055], 0.014, 0.02), 0.015); d = Math.max(d, -eye(x, y, z), -nose(x, y, z)); return Math.max(d, -Math.max(Math.abs(y + 0.123) - 0.0045, z + 0.02)) + (noise(x * 30, y * 30, z * 30) - 0.5) * 0.005; };
  const top = (x, y, z) => Math.max(skull(x, y, z), Math.max(-0.119 - y, z - 0.03)), low = (x, y, z) => Math.max(skull(x, y, z), Math.max(y + 0.127, z - 0.03)), look = (x, y, z) => skull(x, y, z) < 0.006 && skull(x, y, z) < hood(x, y, z) ? mix3(mix3(BONE, [0.3, 0.25, 0.19], noise(x * 24, y * 24, z * 24)), DARK, Math.max(smoothstep(0.012, 0, eye(x, y, z)), smoothstep(0.01, 0, nose(x, y, z)), y < -0.1 ? Math.pow(Math.abs(Math.sin(x * 190)), 12) * 0.8 : 0)) : back(x, y, z) < 0.006 ? DARK : mix3(ROBE, FADED, noise(x * 14, y * 6, z * 14)), glow = (x, y, z) => (eye(x, y, z) < -0.014 && z > -0.075 ? 0.16 : 0); void look; return { head: finish(sculpt((x, y, z) => Math.min(hood(x, y, z), top(x, y, z), back(x, y, z)), { min: [-0.27, -0.42, -0.23], max: [0.27, 0.32, 0.31] }, 0.0118), look, glow), jaw: place(finish(sculpt(low, { min: [-0.13, -0.22, -0.14], max: [0.13, -0.1, 0.05] }, 0.0078), look), HINGE.map(v => -v)) };
}
function reaperRobe() { // origin between the shoulders, hanging to a shredded hem that never touches the floor
  const hem = (x, z, top, deep) => { const a = Math.atan2(x, z); return top + deep * Math.abs(((a * 2.55 + 9) % 1) - 0.5) * 2 + deep * 0.5 * noise(a * 7, 2, 1); };
  const f = (x, y, z) => { const t = clamp(-y / 1.15, 0, 1), a = Math.atan2(x, z), fold = Math.sin(a * 8 + y * 2) * (0.006 + t * 0.022), w = 0.2 + t * 0.14 - Math.sin(t * 3.14) * 0.055 + fold, d0 = w * 0.72, shell = Math.abs((H(x / w, z / d0) - 1) * d0 * 0.8) - 0.014; const gown = Math.max(shell, y - 0.02, hem(x, z, -1.24, 0.34) - y); const cw = 0.3 - Math.max(y, -0.35) * 0.22 + fold * 0.7, cape = Math.max(Math.abs((H(x / cw, z / (cw * 0.62)) - 1) * cw * 0.5) - 0.013, y - 0.06 + H(x, z) * 0.25, hem(x + 0.3, z, -0.42, 0.2) - y); return Math.min(gown, smin(cape, Math.max(ellipsoid(x, y, z, 0, -0.01, 0.01, 0.32, 0.085, 0.17), -y - 0.1), 0.04)); };
  return finish(sculpt(f, { min: [-0.46, -1.28, -0.34], max: [0.46, 0.13, 0.34] }, 0.0215), (x, y, z) => { const k = noise(x * 11, y * 3, z * 11); return mix3(mix3(ROBE, FADED, k * 0.6 + 0.4 * smoothstep(-0.2, 0.9, Math.sin(Math.atan2(x, z) * 8 + y * 2))), DARK, smoothstep(-0.9, -1.25, y) * 0.6); });
}
const boneRod = (x, y, z) => mix3([0.34, 0.31, 0.26], [0.16, 0.13, 0.11], noise(x * 20, y * 20, z * 20));
export const SCYTHE = 0.95;
function reaperScythe() { // replaces the right hand: bone fused to an old haft, runs along -Z, the blade sweeps down (-Y) from its end
  const haft = (x, y, z) => limb(x, y, z, [0, 0, 0.28], [0, 0.02, -0.52], 0.02, 0.017), wrap = (x, y, z) => { let d = 9; for (let i = 0; i < 6; i++) d = Math.min(d, H(H(x, y) - 0.021, z - 0.06 + i * 0.03 + x * 0.3) - 0.008); return Math.min(d, ball(x, y, z, 0, 0.02, -0.51, 0.033)); };
  const edge = (x, y, z) => { const a = Math.atan2(y - 0.03 + 0.46, -(z + 0.45)), r = H(y - 0.03 + 0.46, z + 0.45), t = clamp((1.5708 - a) / 1.9, 0, 1), w = 0.062 * Math.pow(1 - t, 0.7) + 0.002; if (a > 1.68 || a < -0.5) return Math.max(r - 0.55, 0.03); const m = Math.abs(r - 0.47 + w * 0.3) - w; return Math.max(m * 0.8, Math.abs(x) - 0.011 * clamp((r - 0.47 + w * 1.3) / (w * 1.6), 0.12, 1), -(1.68 - a) * 0.4); };
  return finish(sculpt((x, y, z) => Math.min(haft(x, y, z), wrap(x, y, z), edge(x, y, z)), { min: [-0.06, -0.72, -1.0], max: [0.06, 0.12, 0.32] }, 0.0112), (x, y, z) => haft(x, y, z) < 0.005 ? mix3([0.2, 0.13, 0.085], [0.09, 0.055, 0.04], noise(x * 30, y * 30, z * 6)) : wrap(x, y, z) < 0.005 ? [0.16, 0.05, 0.05] : mix3(steel(x, y, z, -0.1), [0.55, 0.58, 0.6], smoothstep(0.44, 0.39, H(y + 0.43, z + 0.45)) * 0.8));
}

const dress = (m, skin, shine) => { m.kind.fill(shine * 0.45); m.skin.fill(skin); return m; };
/** The raw shapes of a monster. worker.js makes these in the background, so that meeting one never freezes your view. */
export const rawParts = form => (form === 'blind' ? blindParts() : form === 'scare' ? scareParts() : form === 'rotten' ? rottenParts() : form === 'matron' ? matronParts() : form === 'drowned' ? drownedParts() : form === 'gunner' ? gunnerParts() : form === 'cook' ? cookParts() : form === 'plumber' ? plumberParts() : form === 'joiner' ? joinerParts() : form === 'mummy' ? mummyParts() : form === 'doll' ? dollParts() : form === 'yeti' ? yetiParts() : form === 'spider' ? spiderParts() : form === 'logger' ? loggerParts() : form === 'stoker' ? stokerParts() : form === 'keeper' ? keeperParts() : { ...reaperHood(), torso: dress(reaperRobe(), 9, 0.05), upper: rod(0.6, 0.021, 0.036, boneRod), fore: rod(0.6, 0.019, 0.034, boneRod), left: clawHand(5, 0.3, boneRod), right: reaperScythe() });
const store = {}, parts = form => store[form] || (store[form] = Object.fromEntries(Object.entries(rawParts(form)).map(([k, m]) => [k, toGeometry(m)])));
export const giveParts = (form, meshes) => { if (!store[form]) store[form] = Object.fromEntries(Object.entries(meshes).map(([k, m]) => [k, toGeometry(m)])); };
export const bodyReady = form => form === 'hunter' || !!store[form];
/** hinge, rest, wide = the jaw; L = length of each arm piece; down, back = where the body hangs from the eyes; hang = how much it swings; shoulder, wrist = where the arms join. */
const FRAME = {
  blind: { hinge: JAW, rest: 0.16, wide: 0.5, L: 0.66, G: 0.66, down: 0.5, back: 0.13, hang: 0.25, shoulder: [0.235, 0.02], wrist: 0.2, restless: 0.12 },
  reaper: { hinge: HINGE, rest: 0.03, wide: 0.42, L: 0.6, G: 0.6, down: 0.24, back: 0.13, hang: 1, shoulder: [0.19, -0.04], wrist: 0.12, restless: 0 },
  scare: { hinge: SCARE_JAW, rest: 0.03, wide: 0.75, L: 0.6, G: 0.6, down: 0.31, back: 0.1, hang: 0.3, shoulder: [0.27, 0], wrist: 0.06, restless: 0.05 },
  rotten: { hinge: ROTTEN_JAW, rest: 0.05, wide: 0.5, L: 0.5, G: 0.5, down: 0.66, back: 0.1, hang: 0.3, shoulder: [0.42, 0.36], wrist: 0.04, restless: 0.03 },
  matron: { hinge: MATRON_JAW, rest: 0.03, wide: 0.6, L: 0.6, G: 0.6, down: 0.27, back: 0.09, hang: 0.7, shoulder: [0.19, -0.05], wrist: 0.08, restless: 0.14 },
  drowned: { hinge: DROWNED_JAW, rest: 0.06, wide: 0.5, L: 0.56, G: 0.56, down: 0.28, back: 0.14, hang: 0.35, shoulder: [0.29, -0.08], wrist: 0.07, restless: 0.04 },
  gunner: { hinge: GUNNER_JAW, rest: 0.03, wide: 0.5, L: 0.58, G: 0.58, down: 0.27, back: 0.09, hang: 0.5, shoulder: [0.21, -0.05], wrist: 0.08, restless: 0.03 },
  cook: { hinge: COOK_JAW, rest: 0.04, wide: 0.5, L: 0.56, G: 0.56, down: 0.26, back: 0.07, hang: 0.3, shoulder: [0.24, -0.06], wrist: 0.08, restless: 0.08 },
  plumber: { hinge: PLUMBER_JAW, rest: 0.05, wide: 0.6, L: 0.58, G: 0.58, down: 0.27, back: 0.09, hang: 0.3, shoulder: [0.21, -0.05], wrist: 0.08, restless: 0.06 },
  mummy: { hinge: MUMMY_JAW, rest: 0.05, wide: 0.55, L: 0.58, G: 0.58, down: 0.27, back: 0.09, hang: 0.25, shoulder: [0.2, -0.05], wrist: 0.06, restless: 0.02 },
  doll: { hinge: DOLL_JAW, rest: 0.0, wide: 0.45, L: 0.52, G: 0.52, down: 0.25, back: 0.06, hang: 0.5, shoulder: [0.18, -0.06], wrist: 0.05, restless: 0.01 },
  yeti: { hinge: YETI_JAW, rest: 0.05, wide: 0.6, L: 0.6, G: 0.6, down: 0.26, back: 0.12, hang: 0.3, shoulder: [0.33, -0.08], wrist: 0.07, restless: 0.05 },
  spider: { hinge: SPIDER_JAW, rest: 0.0, wide: 0.75, L: 0.42, G: 0.42, down: 0.2, back: 0.13, hang: 0.25, shoulder: [0.13, -0.02], wrist: 0.05, restless: 0.1 },
  logger: { hinge: LOGGER_JAW, rest: 0.05, wide: 0.5, L: 0.58, G: 0.58, down: 0.27, back: 0.09, hang: 0.3, shoulder: [0.25, -0.06], wrist: 0.08, restless: 0.05 },
  stoker: { hinge: STOKER_JAW, rest: 0.03, wide: 0.45, L: 0.58, G: 0.58, down: 0.27, back: 0.08, hang: 0.25, shoulder: [0.24, -0.06], wrist: 0.08, restless: 0.02 },
  keeper: { hinge: KEEPER_JAW, rest: 0.04, wide: 0.5, L: 0.58, G: 0.58, down: 0.27, back: 0.09, hang: 0.35, shoulder: [0.23, -0.06], wrist: 0.08, restless: 0.07 },
  joiner: { hinge: JOINER_JAW, rest: 0.03, wide: 0.4, L: 0.58, G: 0.58, down: 0.28, back: 0.09, hang: 0.25, shoulder: [0.27, -0.05], wrist: 0.08, restless: 0.02 },
};
/** Forms whose right hand is a tool that points where the hand points. */
const TOOLED = ['reaper', 'matron', 'drowned', 'gunner', 'cook', 'plumber', 'joiner', 'logger', 'stoker', 'keeper'];

/** A player-driven monster. Everything follows your real head and hands. */
class Beast {
  constructor(scene, form) {
    this.form = form; const g = parts(form), skin = (this.skin = worldMaterial({ light: { value: 1 }, stain: stained })); skin.transparent = true; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group); const add = k => { const m = new THREE.Mesh(g[k], skin); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; };
    this.head = add('head'); this.jaw = add('jaw'); const F = (this.frame = FRAME[form]); this.hinge = F.hinge; this.rest = F.rest; this.wide = F.wide; this.open = 0; this.pole = g.pole ? add('pole') : null; this.cords = g.cord ? [-1, 1].map(side => ({ side, m: add('cord') })) : []; this.neck = g.neck ? add('neck') : null; this.torso = add('torso'); this.arms = [-1, 1].map(side => ({ side, upper: add('upper'), fore: add('fore'), end: add(side > 0 && g.right ? 'right' : 'left') })); this.L = F.L; this.legs = g.thigh ? [-1, 1].map(side => ({ side, thigh: add('thigh'), shin: add('shin'), foot: add('foot'), at: null, from: null, t: 1 })) : []; this.many = g.stilt ? Array.from({ length: 8 }, (_, i) => ({ side: i % 2 ? 1 : -1, row: i >> 1, thigh: add('stilt'), shin: add('spike'), at: null, from: null, t: 1 })) : []; if (g.stilt) { this.thread = add('spike'); this.thread.visible = false; }
    this.v = Array.from({ length: 10 }, () => new THREE.Vector3()); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.m = new THREE.Matrix4(); this.yaw = 0; this.time = 0; this.sway = [0, 0];
  }
  /** self = it is you, so your own head is hidden. fade = 1 solid, 0 gone. ground(x, y, z) = height of the floor below a point. */
  update(dt, pose, { self = false, fade = 1, ground = null } = {}) {
    this.time += dt; this.group.visible = fade > 0.02; if (!this.group.visible) return; this.skin.opacity = fade; this.skin.depthWrite = fade > 0.6; const [f, a, b, c, pole, sh] = this.v, T = this.time, F = this.frame, blind = this.form === 'blind', hp = pose.head; for (const m of [this.head, this.jaw, this.neck, ...this.cords.map(q => q.m)]) if (m) m.visible = !self;
    f.set(0, 0, -1).applyQuaternion(pose.headQuat); if (Math.abs(f.y) > 0.8) f.set(0, f.y > 0 ? -1 : 1, 0).applyQuaternion(pose.headQuat); let turn = Math.atan2(-f.x, -f.z) - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.yaw += turn * (1 - Math.exp(-6 * dt)); const s = Math.sin(this.yaw), k = Math.cos(this.yaw), v = pose.velocity, fast = -(v[0] * s + v[2] * k), ease = 1 - Math.exp(-4 * dt);
    this.sway[0] += (clamp(fast * 0.09, -0.45, 0.45) - this.sway[0]) * ease; this.sway[1] += (clamp((v[0] * k - v[2] * s) * 0.07, -0.3, 0.3) - this.sway[1]) * ease;
    this.head.position.set(...hp).add(a.set(0, 0, 0.1).applyQuaternion(pose.headQuat)); this.head.quaternion.copy(pose.headQuat).multiply(this.q.setFromEuler(this.e.set(0, 0, blind ? Math.sin(T * 1.3) * 0.12 + (Math.sin(T * 7.1) > 0.97 ? 0.3 : 0) : pose.still ? 0.12 : Math.sin(T * 1.9) * F.restless + 0.03)));
    const say = pose.mouth || 0, yawn = blind ? Math.max(0, Math.sin(T * 0.9) - 0.6) * 0.5 : 0; this.open += (Math.max(say, yawn) - this.open) * (1 - Math.exp(-22 * dt)); this.jaw.position.set(...this.hinge).applyQuaternion(this.head.quaternion).add(this.head.position); this.jaw.quaternion.copy(this.head.quaternion).multiply(this.q.setFromAxisAngle(c.set(1, 0, 0), -this.rest - this.open * this.wide + Math.sin(T * 1.7) * 0.015)); for (const q of this.cords) this.span(q.m, a.set(CHEEK.up[0] * q.side, CHEEK.up[1], CHEEK.up[2]).applyQuaternion(this.head.quaternion).add(this.head.position), b.set((CHEEK.down[0] - JAW[0]) * q.side, CHEEK.down[1] - JAW[1], CHEEK.down[2] - JAW[2]).applyQuaternion(this.jaw.quaternion).add(this.jaw.position), 1, sh.set(q.side, 0, 0.3).applyQuaternion(this.head.quaternion));
    const down = F.down, hang = F.hang, back = self ? 0.24 : F.back; this.torso.position.set(hp[0] + s * back, hp[1] - down, hp[2] + k * back); this.torso.quaternion.setFromEuler(this.e.set(-this.sway[0] * hang + Math.sin(T * 1.1) * 0.02, this.yaw, -this.sway[1] * hang + Math.sin(T * 0.8) * 0.02));
    if (this.neck) this.span(this.neck, a.set(0, 0.05, 0.05).applyQuaternion(this.torso.quaternion).add(this.torso.position), b.set(0, -0.07, 0.075).applyQuaternion(this.head.quaternion).add(this.head.position), THROAT, sh.set(s, 0.3, k));
    this.arms.forEach((arm, i) => {
      const h = pose.hands[i], show = h.visible, side = arm.side; for (const p of [arm.upper, arm.fore, arm.end]) p.visible = show; if (!show) return; sh.set(side * F.shoulder[0], F.shoulder[1], 0).applyQuaternion(this.torso.quaternion).add(this.torso.position);
      const scythe = side > 0 && TOOLED.includes(this.form); a.set(0, 0, scythe ? 0.0 : F.wrist).applyQuaternion(h.quat).add(b.set(...h.pos)); this.bend(arm.upper, arm.fore, sh, a, pole.set(side * k + s * 0.5, -0.15, -side * s + k * 0.5), this.L, this.L);
      arm.end.position.copy(a); arm.end.quaternion.copy(h.quat); if (!scythe) arm.end.quaternion.multiply(this.q.setFromAxisAngle(c.set(1, 0, 0), -h.grip * 0.7)); arm.end.scale.set(scythe ? 1 : side, 1, 1);
    });
    if (this.pole) { const low = ground ? ground(hp[0], hp[1] - 0.4, hp[2]) : hp[1] - BUILD[this.form].eye; a.set(0, -0.6, 0).applyQuaternion(this.torso.quaternion).add(this.torso.position); b.set(a.x, Math.min(low - 0.03, a.y - 0.05), a.z); this.span(this.pole, a, b, 1, sh.set(s, 0, k)); } // one wooden leg, as long as it needs to be
    this.scuttle(dt, pose, ground, s, k);
    this.legs.forEach((leg, i) => { // long thin legs that step to keep up
      const side = leg.side, gy = ground ? ground(hp[0], hp[1] - 0.4, hp[2]) : hp[1] - BUILD[this.form].eye; sh.set(side * 0.05, -0.56, 0.02).applyQuaternion(this.torso.quaternion).add(this.torso.position); const wx = hp[0] + k * side * 0.17 + s * 0.24 + v[0] * 0.16, wz = hp[2] - s * side * 0.17 + k * 0.24 + v[2] * 0.16; if (!leg.at || H(leg.at[0] - wx, leg.at[2] - wz) > 2.5) { leg.at = [wx, gy, wz]; leg.t = 1; }
      if (leg.t >= 1 && H(leg.at[0] - wx, leg.at[2] - wz) > 0.3 && this.legs[1 - i].t >= 1) { leg.from = [...leg.at]; leg.t = 0; } if (leg.t < 1) { leg.t = Math.min(leg.t + dt * 4.2, 1); const u = leg.t * leg.t * (3 - 2 * leg.t); leg.at[0] = leg.from[0] + (wx - leg.from[0]) * u; leg.at[2] = leg.from[2] + (wz - leg.from[2]) * u; } leg.at[1] += (gy - leg.at[1]) * (1 - Math.exp(-12 * dt)); const lift = leg.t < 1 ? Math.sin(leg.t * 3.14) * 0.22 : 0;
      a.set(leg.at[0], leg.at[1] + 0.07 + lift, leg.at[2]); if (H(a.x - sh.x, a.y - sh.y, a.z - sh.z) > 1.3) a.sub(sh).normalize().multiplyScalar(1.3).add(sh); this.bend(leg.thigh, leg.shin, sh, a, pole.set(side * k * 0.45 - s, 0.25, -side * s * 0.45 - k), 0.44, 0.48, 0.72, 0.78); leg.foot.position.copy(a); leg.foot.quaternion.setFromEuler(this.e.set(-0.25 - lift * 2, this.yaw + side * -0.25, 0));
    });
  }
  /** Eight legs. Two groups of four take turns, and each foot stays where it is until the body has moved on. */
  scuttle(dt, pose, ground, s, k) {
    if (!this.many.length) return; const hp = pose.head, v = pose.velocity, [, a, , , pole, sh] = this.v, air = ground ? hp[1] - ground(hp[0], hp[1] - 0.3, hp[2]) > 1.7 : false; this.hangs = (this.hangs || 0) + ((air ? 1 : 0) - (this.hangs || 0)) * (1 - Math.exp(-6 * dt));
    if (this.thread) { this.thread.visible = this.hangs > 0.5; if (this.thread.visible) { a.set(this.torso.position.x + s * 0.5, this.torso.position.y + 0.25, this.torso.position.z + k * 0.5); this.span(this.thread, a, sh.set(a.x, a.y + 5, a.z), 0.84, pole.set(s, 0, k)); this.thread.scale.x = this.thread.scale.y = 0.16; } }
    this.many.forEach((leg, i) => { const side = leg.side, row = leg.row, out = [0.72, 1.0, 1.0, 0.8][row], ahead = [-0.85, -0.3, 0.38, 1.0][row], root = [-0.06, 0.06, 0.18, 0.29][row], wx = hp[0] + k * side * out + s * (ahead + 0.12) + v[0] * 0.14, wz = hp[2] - s * side * out + k * (ahead + 0.12) + v[2] * 0.14, gy = ground ? ground(wx, hp[1] + 0.2, wz) : hp[1] - BUILD[this.form].eye; sh.set(side * 0.12, -0.2, root + 0.02).applyQuaternion(this.torso.quaternion).add(this.torso.position);
      if (!leg.at || H(leg.at[0] - wx, leg.at[2] - wz) > 2.5) { leg.at = [wx, gy, wz]; leg.t = 1; } const turn = (row + (side > 0 ? 1 : 0)) % 2, other = this.many.some(q => (q.row + (q.side > 0 ? 1 : 0)) % 2 !== turn && q.t < 0.55); if (leg.t >= 1 && !other && H(leg.at[0] - wx, leg.at[2] - wz) > 0.2) { leg.from = [...leg.at]; leg.t = 0; } if (leg.t < 1) { leg.t = Math.min(leg.t + dt * 7.5, 1); const u = leg.t; leg.at[0] = leg.from[0] + (wx - leg.from[0]) * u; leg.at[2] = leg.from[2] + (wz - leg.from[2]) * u; } leg.at[1] += (clamp(gy, hp[1] - 2.2, hp[1] + 0.4) - leg.at[1]) * (1 - Math.exp(-14 * dt));
      const lift = leg.t < 1 ? Math.sin(leg.t * 3.14) * 0.17 : 0, h = this.hangs, w = Math.sin(this.time * 2.2 + i) * 0.05; a.set(leg.at[0] + (sh.x + k * side * (0.45 + w) - s * 0.1 - leg.at[0]) * h, leg.at[1] + lift + (sh.y - 0.35 + w - leg.at[1]) * h, leg.at[2] + (sh.z - s * side * (0.45 + w) - k * 0.1 - leg.at[2]) * h); this.bend(leg.thigh, leg.shin, sh, a, pole.set(side * k * 0.4, 1, -side * s * 0.4), 0.72, 0.84); });
  }
  /** Two straight pieces from p to q with the joint pushed towards pole. They stretch a little if they must. */
  /** Stretches a part so that it reaches from a to b. L = its own length; up = which way its back faces. */
  span(m, a, b, L, up) { const [, , , , , , , , x, y] = this.v, z = this.zz || (this.zz = new THREE.Vector3()); z.copy(a).sub(b); const l = Math.max(z.length(), 0.001); z.divideScalar(l); x.crossVectors(up, z).normalize(); y.crossVectors(z, x); m.position.copy(a); m.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); m.scale.set(1, 1, l / L); }
  bend(one, two, p, q, pole, L1, L2, G1 = L1, G2 = L2) { // L = length to use, G = length of the model
    const [, , , , , , d, mid, x, y] = this.v; d.copy(q).sub(p); const l = Math.max(d.length(), 0.01), g = Math.max(1, l / ((L1 + L2) * 0.985)), U = L1 * g, W = L2 * g; d.divideScalar(l); pole.addScaledVector(d, -pole.dot(d)).normalize(); const along = clamp((U * U - W * W + l * l) / (2 * l), -U, U), out = Math.sqrt(Math.max(U * U - along * along, 0)); mid.copy(p).addScaledVector(d, along).addScaledVector(pole, out);
    for (const [m, a, b, L] of [[one, p, mid, G1], [two, mid, q, G2]]) { const z = this.zz || (this.zz = new THREE.Vector3()); z.copy(a).sub(b); const len = Math.max(z.length(), 0.001); z.divideScalar(len); x.crossVectors(pole, z).normalize(); y.crossVectors(z, x); m.position.copy(a); m.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); m.scale.set(1, 1, len / L); }
  }
  remove() { this.group.parent && this.group.parent.remove(this.group); }
}

/** The first monster, worn by a player: its own body, with your head and hands moving it. */
class Crawler {
  constructor(scene) { this.body = new HunterBody(scene); this.group = this.body.group; this.skin = this.body.skin; this.skin.transparent = true; this.yaw = 0; this.h = { state: 'hunt', pos: [0, 0, 0], head: [0, 0, 0], yaw: 0, lean: 0.25, roll: 0, vel: [0, 0], stretch: 0, grab: 0, claw: [0, 0, 0], fury: 0, mouth: 0, idle: null, stun: 0, frozen: false, sees: true, feet: [{ pos: [0, 0, 0], t: 1 }, { pos: [0, 0, 0], t: 1 }] }; this.f = new THREE.Vector3(); }
  update(dt, pose, { self = false, fade = 1 } = {}) {
    const h = this.h, f = this.f.set(0, 0, -1).applyQuaternion(pose.headQuat), p = pose.head; if (fade <= 0.02) { this.group.visible = false; return; } this.skin.opacity = fade; let turn = Math.atan2(-f.x, -f.z) - this.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); if (Math.abs(f.y) < 0.9) this.yaw += turn * (1 - Math.exp(-6 * dt)); const s = Math.sin(this.yaw), k = Math.cos(this.yaw), back = self ? 0.42 : 0.3; h.yaw = this.yaw; h.pos = [p[0] + s * back, p[1] - 0.42, p[2] + k * back]; h.head = [p[0] + s * 0.14, p[1], p[2] + k * 0.14]; h.vel = [pose.velocity[0], pose.velocity[2]]; h.mouth = pose.mouth || 0; h.state = h.mouth > 0.02 ? 'talk' : 'hunt';
    [1, 0].forEach((hand, i) => { const q = pose.hands[hand], side = hand ? 1 : -1; h.feet[i].pos = q.visible ? [...q.pos] : [p[0] + k * side * 0.5, p[1] - 1, p[2] - s * side * 0.5]; }); this.body.update(dt, h, [p[0] + f.x * 3, p[1] + f.y * 3, p[2] + f.z * 3]); const b = this.body; for (const m of [b.head, b.jaw, b.neck, ]) m.visible = !self;
  }
  remove() { this.group.parent && this.group.parent.remove(this.group); }
}
export const makeBeast = (scene, form) => (form === 'hunter' ? new Crawler(scene) : new Beast(scene, form));
/** What replaces a right hand, as points along it. */
const LONG_HAND = { matron: [[0, -0.15], [0, -0.4], [0, -0.65]], drowned: [[0, -0.15], [0, -0.38], [-0.2, -0.45]], gunner: [[0, -0.2], [0, -0.45], [0, MUZZLE]], cook: [[0, -0.25], [0, -0.5], [0, -0.68]], plumber: [[0, -0.2], [0, -0.45], [0, CUP]], logger: [[0, -0.25], [0, -0.48], [0, -0.7]], stoker: [[0, -0.25], [0, -0.5]], keeper: [[0, -0.2], [0, -0.42]], joiner: [[0, -0.25], [0, -0.55], [-0.13, -0.57], [0.13, -0.57]] };
/** The far end of a tool hand, in the world. h = { pos, quat }. */
export function toolTip(form, h) { const f = new THREE.Vector3(0, form === 'gunner' ? 0.018 : 0, form === 'gunner' ? MUZZLE : CUP).applyQuaternion(h.quat); return [h.pos[0] + f.x, h.pos[1] + f.y, h.pos[2] + f.z]; }
/** Where each form can hurt: points and radii in the world, from its real hands and head. */
export function reachOf(form, pose) {
  const out = [], f = new THREE.Vector3(); pose.hands.forEach((h, i) => { if (!h.visible) return; if (form === 'reaper' && i === 1) { for (const [y, z] of [[0, -0.35], [0, -0.55], [-0.1, -0.78], [-0.3, -0.9], [-0.5, -0.9]]) { f.set(0, y, z).applyQuaternion(h.quat); out.push([h.pos[0] + f.x, h.pos[1] + f.y, h.pos[2] + f.z, 0.16]); } return; } if (i === 1 && LONG_HAND[form]) { for (const [y, z] of LONG_HAND[form]) { f.set(0, y, z).applyQuaternion(h.quat); out.push([h.pos[0] + f.x, h.pos[1] + f.y, h.pos[2] + f.z, 0.17]); } return; } f.set(0, 0, -0.1).applyQuaternion(h.quat); out.push([h.pos[0] + f.x, h.pos[1] + f.y, h.pos[2] + f.z, 0.2]); });
  if (form === 'blind') { const p = pose.head; for (const d of [0, 0.35, 0.7, 1.05]) out.push([p[0], p[1] - d, p[2], 0.34]); } return out; // the Blind One kills with any part of itself
}
