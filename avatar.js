// Assembles the bird and poses it every frame from your real head and hands.
import { makeBirdParts, ARM, LEAF_PIVOT } from './bird.js';
import { toGeometry, actorMaterial } from './materials.js';
import { MAP } from './level.js';

const EYES = 0.1; // your view is at the front of the face, so the head and neck sit this far behind it
const UP = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(0, 0, -1);

export class Avatar {
  /** other = someone else's body: you can see its head, and it has no reflection. geo = ready-made parts to share. */
  constructor(scene, lamp, { other = false, geo = {} } = {}) {
    if (!geo.body) for (const [k, m] of Object.entries(makeBirdParts())) geo[k] = toGeometry(m);
    const skin = actorMaterial(lamp), leafy = actorMaterial(lamp, { roughness: 0.45 });
    // Your own head would block your view, so it is invisible to you but still casts a shadow.
    const ghost = actorMaterial(lamp, { colorWrite: false, depthWrite: false });
    this.parts = []; this.scene = scene;
    const add = (name, material, hidden) => { const m = new THREE.Mesh(geo[name], material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (hidden && !other) { m.userData.trueMaterial = material; m.material = ghost; } scene.add(m); this.parts.push(m); return m; };
    this.body = add('body', skin); this.head = add('head', skin, true); this.leaf = add('leaf', leafy, true);
    this.arms = [-1, 1].map(side => ({ side, upper: add('upper', skin), fore: add('fore', skin), wrist: add('wrist', skin), flight: add('flight', skin), curl: 0, flat: 0, spread: 0, quat: new THREE.Quaternion() }));
    // The reflection: the same meshes, flipped across the glass inside a real alcove.
    const M = other ? null : MAP.mirror; this.mirror = M; if (M) {
      this.flip = new THREE.Matrix4().set(-1, 0, 0, 2 * M.x, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
      this.twin = new THREE.Group(); this.twin.visible = false; scene.add(this.twin);
      this.twinParts = this.parts.map(p => { const m = new THREE.Mesh(p.geometry, p.userData.trueMaterial || p.material); m.matrixAutoUpdate = false; m.frustumCulled = false; this.twin.add(m); return m; });
    }
    this.bodyYaw = 0; this.sway = new THREE.Vector2(); this.swayV = new THREE.Vector2(); this.lastVel = [0, 0, 0]; this.tilt = new THREE.Vector2();
    this.v = Array.from({ length: 8 }, () => new THREE.Vector3()); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.m = new THREE.Matrix4();
  }

  /** pose = { head:[...], headQuat, hands:[{pos, quat, grip, visible}], velocity:[...] } in world space. */
  update(dt, pose) {
    const [fwd, shoulder, hand, pole, elbow, a, b, c] = this.v;
    this.head.position.set(0, -0.02, EYES).applyQuaternion(pose.headQuat); this.head.position.x += pose.head[0]; this.head.position.y += pose.head[1]; this.head.position.z += pose.head[2]; this.head.quaternion.copy(pose.headQuat);

    fwd.copy(FORWARD).applyQuaternion(pose.headQuat); if (Math.abs(fwd.y) > 0.8) fwd.copy(UP).applyQuaternion(pose.headQuat).multiplyScalar(fwd.y > 0 ? -1 : 1);
    const yaw = Math.atan2(-fwd.x, -fwd.z); let turn = yaw - this.bodyYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.bodyYaw += turn * (1 - Math.exp(-8 * dt));
    const cy = Math.cos(this.bodyYaw), sy = Math.sin(this.bodyYaw), vx = pose.velocity[0] * cy - pose.velocity[2] * sy, vz = pose.velocity[0] * sy + pose.velocity[2] * cy, k = 1 - Math.exp(-7 * dt), lim = v => Math.max(-0.3, Math.min(0.3, v));
    this.tilt.x += (lim(-vz * 0.07) - this.tilt.x) * k; this.tilt.y += (lim(vx * 0.07) - this.tilt.y) * k; // body trails behind your motion
    this.body.position.set(pose.head[0] + sy * EYES, pose.head[1] - 0.01 - (pose.drop || 0), pose.head[2] + cy * EYES); this.e.set(-this.tilt.x, this.bodyYaw, -this.tilt.y); this.body.quaternion.setFromEuler(this.e); this.body.updateMatrixWorld();

    // The leaf is a small spring pulled around by acceleration.
    const ax = Math.max(-25, Math.min(25, (pose.velocity[0] - this.lastVel[0]) / dt)), ay = Math.max(-25, Math.min(25, (pose.velocity[1] - this.lastVel[1]) / dt)); this.lastVel = [...pose.velocity];
    this.swayV.x += (-this.sway.x * 130 - this.swayV.x * 9 - ax * 1.2 + Math.sin(performance.now() * 0.0016) * 1.5) * dt; this.swayV.y += (-this.sway.y * 130 - this.swayV.y * 9 - ay * 1.6) * dt;
    this.sway.addScaledVector(this.swayV, dt).clampScalar(-0.7, 0.7);
    this.leaf.position.set(...LEAF_PIVOT).applyQuaternion(pose.headQuat).add(this.head.position);
    this.leaf.quaternion.copy(pose.headQuat).multiply(this.q.setFromEuler(this.e.set(this.sway.x * 0.5, 0, this.sway.y)));

    this.arms.forEach((arm, i) => {
      const h = pose.hands[i], show = h.visible; for (const p of [arm.upper, arm.fore, arm.wrist, arm.flight]) p.visible = show; if (!show) return;
      // Against a surface the wing lies flat on it, instead of stabbing through.
      arm.flat += ((h.touching ? 1 : 0) - arm.flat) * (1 - Math.exp(-(h.touching ? 30 : 12) * dt)); arm.quat.copy(h.quat);
      if (arm.flat > 0.01) { a.set(...h.normal); b.set(0, 0, 1).applyQuaternion(h.quat); b.addScaledVector(a, -b.dot(a)); if (b.length() > 0.15) { b.normalize(); c.crossVectors(a, b); arm.quat.slerp(this.q.setFromRotationMatrix(this.m.makeBasis(c, a, b)), arm.flat); } }
      // Gliding: wings open flat, tips outwards and feathers trailing behind.
      arm.spread += (pose.glide * (1 - arm.flat) - arm.spread) * (1 - Math.exp(-14 * dt));
      if (arm.spread > 0.01) { b.set(arm.side * 0.16, -0.22, 0).applyQuaternion(this.body.quaternion); b.x = pose.head[0] + b.x - h.pos[0]; b.y = (pose.head[1] - 0.22 - h.pos[1]) * 0.8; b.z = pose.head[2] + b.z - h.pos[2]; b.normalize(); a.copy(UP).addScaledVector(b, -b.y); if (a.length() > 0.2) { a.normalize(); c.crossVectors(a, b); arm.quat.slerp(this.q.setFromRotationMatrix(this.m.makeBasis(c, a, b)), arm.spread); } }
      hand.set(...h.pos).addScaledVector(a.set(...h.normal), -0.028 * arm.flat); shoulder.set(ARM.shoulder[0] * arm.side, ARM.shoulder[1], ARM.shoulder[2]).applyMatrix4(this.body.matrixWorld);
      // Wrist sits behind the palm.
      a.set(0, 0, 0.07).applyQuaternion(arm.quat).add(hand);
      const reach = b.copy(a).sub(shoulder).length(), stretch = Math.max(1, reach / ((ARM.upper + ARM.fore) * 0.985)), U = ARM.upper * stretch, F = ARM.fore * stretch;
      b.normalize(); const along = Math.max(Math.min((U * U - F * F + reach * reach) / (2 * Math.max(reach, 0.01)), U), -U), out = Math.sqrt(Math.max(U * U - along * along, 0));
      pole.set(arm.side * 0.75, -0.45, 0.65).applyQuaternion(this.body.quaternion); pole.addScaledVector(b, -pole.dot(b)).normalize();
      elbow.copy(shoulder).addScaledVector(b, along).addScaledVector(pole, out);
      c.set(arm.side, 0, 0).applyQuaternion(arm.quat); pole.addScaledVector(c, arm.spread * 3).normalize(); // open the whole wing, not just the tip
      this.aim(arm.upper, shoulder, elbow, pole, ARM.upper, arm.side); pole.multiplyScalar(0.5).add(c.set(arm.side, 0, 0).applyQuaternion(arm.quat)); // forearm feathers line up with the wing tip
      this.aim(arm.fore, elbow, a, pole, ARM.fore, arm.side);
      arm.wrist.position.copy(hand); arm.wrist.quaternion.copy(arm.quat); arm.wrist.scale.set(arm.side, 1, 1);
      arm.curl += (h.grip * 1.15 - arm.curl) * (1 - Math.exp(-22 * dt));
      arm.flight.position.copy(c.set(0, 0, -0.03).applyQuaternion(arm.quat).add(hand)); arm.flight.quaternion.copy(arm.quat).multiply(this.q.setFromAxisAngle(c.set(1, 0, 0), -arm.curl)); arm.flight.scale.set(arm.side, 1, 1);
    });

    if (!this.mirror) return; const M = this.mirror, near = Math.hypot(pose.head[0] - M.x, pose.head[2] - M.z) < 7 && pose.head[0] > M.x && pose.head[0] < M.x + M.depth;
    this.twin.visible = near;
    if (near) this.twinParts.forEach((t, i) => { const p = this.parts[i]; p.updateMatrixWorld(); t.visible = p.visible; t.matrix.multiplyMatrices(this.flip, p.matrixWorld); t.matrixWorldNeedsUpdate = true; });
  }

  aim(part, from, to, pole, length, side) {
    const z = this.zAxis || (this.zAxis = new THREE.Vector3()), x = this.xAxis || (this.xAxis = new THREE.Vector3()), y = this.yAxis || (this.yAxis = new THREE.Vector3());
    z.copy(from).sub(to); const l = Math.max(z.length(), 0.001); z.divideScalar(l); y.copy(pole).multiplyScalar(-1); x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
    part.position.copy(from); part.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); part.scale.set(side, 1, l / length);
  }
}
