// The hunter's look: a huge rotten pear with something burning inside it, carried
// on legs of dead branch. It is a dark echo of the player, leaf and all.
import { smin, limb, ellipsoid, ball, noise, mix3, smoothstep, clamp } from './math.js';
import { sculpt, paint } from './sculpt.js';
import { toGeometry, worldMaterial } from './materials.js';
import { glowTexture } from './sky.js';

const BARK = [0.15, 0.125, 0.12], PALE = [0.36, 0.31, 0.27], SKIN = [0.37, 0.33, 0.15], ROT = [0.16, 0.1, 0.08], MOULD = [0.5, 0.56, 0.45];
const UPPER = 0.95, LOWER = 1.1;

/** glow(x,y,z) -> how brightly that point burns from within, 0..1 */
function finish(mesh, painter, glow = () => 0) {
  paint(mesh, painter); mesh.bake = new Float32Array((mesh.pos.length / 3) * 4);
  for (let i = 0; i < mesh.pos.length / 3; i++) { const g = glow(mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]); mesh.bake.set([0.1 + g * 3.4, 0.11 + g * 2.1, 0.12 + g * 0.9, 1 - g], i * 4); }
  return mesh;
}
const barkColour = (x, y, z) => mix3(BARK, PALE, smoothstep(0.45, 0.85, noise(x * 22, y * 22, z * 6)) * 0.8);

function makeHead() {
  const outer = (x, y, z) => smin(smin(ellipsoid(x, y, z, 0, -0.06, 0, 0.31, 0.27, 0.29), ball(x, y, z, 0.015, 0.25, 0.02, 0.145), 0.2), ellipsoid(x, y, z, 0.17, -0.16, 0.1, 0.17, 0.14, 0.15), 0.08) + (noise(x * 9, y * 9, z * 9) - 0.5) * 0.035;
  const holes = (x, y, z) => {
    const ax = Math.abs(x), tilt = (y - 0.075) - (ax - 0.12) * 0.55, eye = Math.hypot((ax - 0.125) / 0.062, tilt / 0.034) - 1; // narrow, slanted eyes
    const line = -0.13 + x * x * 1.7, saw = Math.abs(((x * 11 + 50) % 1) - 0.5) * 0.085, gap = 0.072 * (1 - Math.pow(ax / 0.235, 2)) - saw * (y > line ? 1 : 0.75) + 0.012; // a grin full of teeth
    return Math.max(Math.min(eye * 0.03, Math.max(Math.abs(y - line) - gap, ax - 0.225) * 0.7), z + 0.06);
  };
  const shape = (x, y, z) => { const o = outer(x, y, z); let d = Math.max(o, -Math.max(holes(x, y, z), -(o + 0.085))); d = smin(d, limb(x, y, z, [0.015, 0.36, 0.02], [-0.05, 0.53, 0.05], 0.03, 0.018), 0.03); return smin(d, limb(x, y, z, [-0.05, 0.53, 0.05], [-0.15, 0.56, 0.02], 0.016, 0.008), 0.02); };
  const inside = (x, y, z) => smoothstep(-0.028, -0.06, outer(x, y, z));
  return finish(sculpt(shape, { min: [-0.4, -0.42, -0.4], max: [0.4, 0.62, 0.4] }, 0.0165), (x, y, z) => {
    if (inside(x, y, z) > 0.1) return mix3([0.5, 0.16, 0.05], [1, 0.62, 0.2], inside(x, y, z));
    if (y > 0.38) return BARK; const n = noise(x * 7, y * 7, z * 7); let c = mix3(SKIN, ROT, smoothstep(0.35, 0.65, n)); c = mix3(c, MOULD, smoothstep(0.72, 0.86, noise(x * 24 + 5, y * 24, z * 24)) * 0.5);
    return mix3(c, ROT, smoothstep(0.03, 0.005, holes(x, y, z)) * 0.8); // scorched edges
  }, inside);
}

function makeTorso() {
  const roots = []; for (let i = 0; i < 9; i++) { const a = i * 0.698, r = 0.13 + (i % 3) * 0.03; roots.push([[Math.cos(a) * r, 0.05, Math.sin(a) * r], [Math.cos(a + 0.7) * (r + 0.05), -0.3 - (i % 4) * 0.09, Math.sin(a + 0.7) * (r + 0.03)]]); }
  const f = (x, y, z) => { let d = smin(ellipsoid(x, y, z, 0, 0.02, 0.02, 0.24, 0.17, 0.27), limb(x, y, z, [0, 0.08, -0.05], [0, 0.34, -0.3], 0.11, 0.065), 0.1); for (const [a, b] of roots) d = smin(d, limb(x, y, z, a, b, 0.042, 0.007), 0.03); return d + (noise(x * 14, y * 14, z * 14) - 0.5) * 0.03; };
  return finish(sculpt(f, { min: [-0.36, -0.7, -0.45], max: [0.36, 0.46, 0.38] }, 0.021), barkColour);
}

function makeLeg(lower) {
  const L = lower ? LOWER : UPPER, twigs = lower ? [[-0.3, 0.16, 0.5], [-0.62, -0.12, 0.4]] : [[-0.35, 0.13, 0.9], [-0.68, -0.14, -0.6]];
  const f = (x, y, z) => { let d = lower ? limb(x, y, z, [0, 0, 0], [0, 0, -L], 0.05, 0.009) : limb(x, y, z, [0, 0, 0], [0, 0, -L], 0.062, 0.046); d = smin(d, ball(x, y, z, 0, 0, 0, lower ? 0.068 : 0.075), 0.04); for (const [at, up, side] of twigs) d = smin(d, limb(x, y, z, [0, 0, at], [side * 0.12, up, at - 0.16], 0.02, 0.005), 0.02); return d + (noise(x * 18, y * 18, z * 7) - 0.5) * 0.018; };
  return finish(sculpt(f, { min: [-0.17, -0.19, -L - 0.05], max: [0.17, 0.22, 0.1] }, 0.0185), barkColour);
}

export const hunterParts = () => ({ head: makeHead(), torso: makeTorso(), upper: makeLeg(false), lower: makeLeg(true) });

export class HunterBody {
  constructor(scene) {
    const geo = {}; for (const [k, m] of Object.entries(hunterParts())) geo[k] = toGeometry(m);
    const skin = worldMaterial({ light: { value: 1 } }); this.skin = skin; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const add = g => { const m = new THREE.Mesh(g, skin); m.castShadow = true; m.frustumCulled = false; this.group.add(m); return m; };
    this.head = add(geo.head); this.neck = add(geo.upper); this.torso = add(geo.torso); this.legs = [0, 1, 2, 3].map(() => ({ upper: add(geo.upper), lower: add(geo.lower) }));
    const glow = glowTexture([[0, 'rgba(255,170,70,.75)'], [0.35, 'rgba(255,110,30,.22)'], [1, 'rgba(255,80,10,0)']]); // visible through the mist before its body is
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.halo.scale.setScalar(1.15); this.group.add(this.halo);
    this.v = Array.from({ length: 9 }, () => new THREE.Vector3()); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.time = 0;
  }

  update(dt, h, player) {
    this.time += dt; this.group.visible = h.state !== 'buried'; if (!this.group.visible) return;
    const [hip, foot, knee, dir, pole, x, y, z, t] = this.v, sway = Math.sin(this.time * 2.1) * 0.05;
    this.torso.position.set(...h.pos); this.torso.quaternion.setFromEuler(this.e.set(sway * 0.6, h.yaw, sway));
    this.face(h.head, h.state === 'hunt' || h.sees ? player : [h.head[0] - Math.sin(h.yaw + Math.sin(this.time * 0.7) * 0.7), h.head[1] - 0.25, h.head[2] - Math.cos(h.yaw + Math.sin(this.time * 0.7) * 0.7)], Math.sin(this.time * 1.3) * 0.16, 1 - Math.exp(-7 * dt));
    h.feet.forEach((f, i) => {
      const a = f.a - h.yaw; hip.set(h.pos[0] + Math.sin(a) * 0.19, h.pos[1] + 0.03, h.pos[2] - Math.cos(a) * 0.19); foot.set(...f.pos);
      dir.copy(foot).sub(hip); const l = Math.max(dir.length(), 0.01), k = Math.max(1, l / ((UPPER + LOWER) * 0.97)), U = UPPER * k, W = LOWER * k; dir.divideScalar(l);
      const along = clamp((U * U - W * W + l * l) / (2 * l), -U, U), out = Math.sqrt(Math.max(U * U - along * along, 0)); pole.set(Math.sin(a) * 0.5, 1, -Math.cos(a) * 0.5); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      knee.copy(hip).addScaledVector(dir, along).addScaledVector(pole, out); this.aim(this.legs[i].upper, hip, knee, UPPER, pole, x, y, z); this.aim(this.legs[i].lower, knee, foot, LOWER, pole, x, y, z);
    });
    hip.set(0, 0.3, -0.26).applyQuaternion(this.torso.quaternion).add(this.torso.position); foot.set(0, -0.05, 0.16).applyQuaternion(this.head.quaternion).add(this.head.position); this.aim(this.neck, hip, foot, UPPER, pole.set(0, 1, 0.3), x, y, z);
    t.copy(this.head.position); this.halo.position.copy(t);
  }

  face(at, look, tilt, ease) {
    const [, , , d] = this.v; d.set(look[0] - at[0], look[1] - at[1], look[2] - at[2]); const yaw = Math.atan2(-d.x, -d.z), pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.9, 0.9);
    this.head.position.set(...at); this.head.quaternion.slerp(this.q.setFromEuler(this.e.set(pitch, yaw, tilt)), ease);
  }

  /** The moment it gets you: its face, right in front of yours. */
  lunge(at, look) { this.group.visible = true; this.torso.visible = this.neck.visible = false; for (const l of this.legs) l.upper.visible = l.lower.visible = false; this.face(at, look, 0.25, 1); this.halo.position.copy(this.head.position); }
  endLunge() { this.torso.visible = this.neck.visible = true; for (const l of this.legs) l.upper.visible = l.lower.visible = true; this.group.visible = false; }

  aim(part, from, to, length, pole, x, y, z) { z.copy(from).sub(to); const l = Math.max(z.length(), 0.001); z.divideScalar(l); x.crossVectors(pole, z).normalize(); y.crossVectors(z, x); part.position.copy(from); part.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); part.scale.set(1, 1, l / length); }
}
