// Assembles the bird and poses it every frame from your real head and hands.
import { makeBirdParts, ARM, LEAF_PIVOT, JAW_PIVOT } from './bird.js';
import { toGeometry, actorMaterial } from './materials.js';
import { shapeOf, hidesLeaf, leafTint, recolour, SPINS } from './cosmetics.js';

const library = {}; // shapes shared by every bird in the game
const shared = () => { if (!library.body) for (const [k, m] of Object.entries(makeBirdParts())) library[k] = toGeometry(m); return library; };
/** The same shape with its own copy of the colours. */
function paintable(g) { const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) n.setAttribute(k, g.attributes[k]); n.setAttribute('color', new THREE.BufferAttribute(g.attributes.color.array.slice(), 3)); n.setIndex(g.index); n.boundingSphere = g.boundingSphere; return n; }

const EYES = 0.1; // your view is at the front of the face, so the head and neck sit this far behind it
const UP = new THREE.Vector3(0, 1, 0), FORWARD = new THREE.Vector3(0, 0, -1);

export class Avatar {
  /** other = someone else's body: you can see its head, and it has no reflection. geo = ready-made parts to share. */
  constructor(scene, lamp, { other = false, mirrors = [] } = {}) {
    const base = shared(), geo = {}; for (const k in base) geo[k] = paintable(base[k]); this.geo = geo; this.other = other; this.worn = {}; this.extras = []; this.colour = '';
    const skin = actorMaterial(lamp), downy = actorMaterial(lamp, { down: true }), leafy = actorMaterial(lamp, { roughness: 0.45 });
    // Your own head would block your view, so it is invisible to you but still casts a shadow.
    const ghost = actorMaterial(lamp, { colorWrite: false, depthWrite: false });
    this.parts = []; this.scene = scene; this.skin = skin; this.ghost = ghost;
    const add = (name, material, hidden) => { const m = new THREE.Mesh(geo[name], material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (hidden && !other) { m.userData.trueMaterial = material; m.material = ghost; } scene.add(m); this.parts.push(m); return m; };
    this.body = add('body', downy); this.head = add('head', downy, true); this.face = add('face', skin, true); this.jaw = add('jaw', skin, true); this.mouth = 0; this.blink = 0; this.leaf = add('leaf', leafy, true);
    this.arms = [-1, 1].map(side => ({ side, upper: add('upper', skin), fore: add('fore', skin), wrist: add('wrist', skin), flight: add('flight', skin), curl: 0, flat: 0, spread: 0, quat: new THREE.Quaternion() }));
    // The reflection: the same meshes, flipped across the glass inside a real alcove.
    // mirrors = [{ at: [x, y, z], facing: [x, z], width }] in the world.
    this.mirrors = mirrors.map(m => { const [nx, nz] = m.facing, d = 2 * (m.at[0] * nx + m.at[2] * nz); return { ...m, flip: new THREE.Matrix4().set(1 - 2 * nx * nx, 0, -2 * nx * nz, d * nx, 0, 1, 0, 0, -2 * nx * nz, 0, 1 - 2 * nz * nz, d * nz, 0, 0, 0, 1) }; });
    this.twin = new THREE.Group(); this.twin.visible = false; this.twinParts = []; if (this.mirrors.length) { scene.add(this.twin); this.parts.forEach(p => this.reflect(p)); }
    this.bodyYaw = 0; this.sway = new THREE.Vector2(); this.swayV = new THREE.Vector2(); this.lastVel = [0, 0, 0]; this.tilt = new THREE.Vector2();
    this.v = Array.from({ length: 8 }, () => new THREE.Vector3()); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.m = new THREE.Matrix4();
  }

  /** Out of sight until the next update. */
  conceal() { for (const p of [...this.parts, ...this.extras.map(e => e.mesh), this.twin]) p.visible = false; this.wasOff = true; }

  /** pose = { head:[...], headQuat, hands:[{pos, quat, grip, visible}], velocity:[...] } in world space. */
  update(dt, pose) {
    if (this.off) { for (const p of this.parts) p.visible = false; this.twin.visible = false; this.wasOff = true; return; } if (this.wasOff) { this.wasOff = false; for (const p of this.parts) p.visible = true; } // you are a monster just now
    const [fwd, shoulder, hand, pole, elbow, a, b, c] = this.v;
    this.head.position.set(0, -0.02, EYES).applyQuaternion(pose.headQuat); this.head.position.x += pose.head[0]; this.head.position.y += pose.head[1]; this.head.position.z += pose.head[2]; this.head.quaternion.copy(pose.headQuat);

    this.face.position.copy(this.head.position); this.face.quaternion.copy(this.head.quaternion); this.mouth += ((pose.mouth || 0) - this.mouth) * (1 - Math.exp(-28 * dt)); this.jaw.position.set(...JAW_PIVOT).applyQuaternion(pose.headQuat).add(this.head.position); this.jaw.quaternion.copy(pose.headQuat).multiply(this.q.setFromAxisAngle(a.set(1, 0, 0), -this.mouth * 0.95)); // talking
    fwd.copy(FORWARD).applyQuaternion(pose.headQuat); if (Math.abs(fwd.y) > 0.8) fwd.copy(UP).applyQuaternion(pose.headQuat).multiplyScalar(fwd.y > 0 ? -1 : 1);
    const yaw = Math.atan2(-fwd.x, -fwd.z); let turn = yaw - this.bodyYaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); this.bodyYaw += turn * (1 - Math.exp(-8 * dt));
    const cy = Math.cos(this.bodyYaw), sy = Math.sin(this.bodyYaw), vx = pose.velocity[0] * cy - pose.velocity[2] * sy, vz = pose.velocity[0] * sy + pose.velocity[2] * cy, k = 1 - Math.exp(-7 * dt), lim = v => Math.max(-0.3, Math.min(0.3, v));
    this.tilt.x += (lim(-vz * 0.07) - this.tilt.x) * k; this.tilt.y += (lim(vx * 0.07) - this.tilt.y) * k; // body trails behind your motion
    this.body.position.set(pose.head[0] + sy * EYES, pose.head[1] - 0.01 - (pose.drop || 0), pose.head[2] + cy * EYES); this.e.set(-this.tilt.x, this.bodyYaw, -this.tilt.y); this.body.quaternion.setFromEuler(this.e); this.body.updateMatrix();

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
      hand.set(...h.pos).addScaledVector(a.set(...h.normal), -0.028 * arm.flat); shoulder.set(ARM.shoulder[0] * arm.side, ARM.shoulder[1], ARM.shoulder[2]).applyMatrix4(this.body.matrix);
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

    this.attach();
    let near = null, best = 7; for (const m of this.mirrors) { const dx = pose.head[0] - m.at[0], dz = pose.head[2] - m.at[2], out = dx * m.facing[0] + dz * m.facing[1], d = Math.hypot(dx, dz); if (out > 0 && d < best && Math.abs(dx * m.facing[1] - dz * m.facing[0]) < m.width * 0.5 + out * 1.1) { near = m; best = d; } }
    this.twin.visible = !!near;
    if (near) this.twinParts.forEach((t, i) => { const p = this.parts[i]; p.updateMatrixWorld(); t.visible = p.visible; t.matrix.multiplyMatrices(near.flip, p.matrixWorld); t.matrixWorldNeedsUpdate = true; });
  }
  reflect(p) { const m = new THREE.Mesh(p.geometry, p.userData.trueMaterial || p.material); m.matrixAutoUpdate = false; m.frustumCulled = false; this.twin.add(m); this.twinParts.push(m); }

  /** look = { c: [r, g, b] 0-9, w: { head, face, neck, hands } }. Changes colour and cosmetics. */
  dress(look) {
    const key = look.c.join(); if (key !== this.colour) { this.colour = key; for (const k in this.geo) if (k !== 'leaf') { const a = this.geo[k].attributes.color; recolour(library[k].attributes.color.array, a.array, look.c); a.needsUpdate = true; } }
    const w = JSON.stringify(look.w); if (w === this.wearing) return; this.wearing = w; this.worn = { ...look.w };
    for (const e of this.extras) { const i = this.parts.indexOf(e.mesh); this.parts.splice(i, 1); this.scene.remove(e.mesh); if (this.twinParts[i]) { this.twin.remove(this.twinParts[i]); this.twinParts.splice(i, 1); } } this.extras = [];
    for (const [slot, id] of Object.entries(look.w)) { const top = SPINS[id]; if (top) { const tg = library['item-' + top[0]] || (library['item-' + top[0]] = toGeometry(shapeOf(top[0]))), t = new THREE.Mesh(tg, this.other ? this.skin : this.ghost); if (!this.other) t.userData.trueMaterial = this.skin; t.castShadow = true; t.frustumCulled = false; this.scene.add(t); this.parts.push(t); this.extras.push({ mesh: t, slot: 'head', side: 0, spin: top }); if (this.mirrors.length) this.reflect(t); } const shape = shapeOf(id); if (!shape) continue; const g = library['item-' + id] || (library['item-' + id] = toGeometry(shape)); for (const side of slot === 'hands' ? [0, 1] : [0]) { const onHead = slot === 'head' || slot === 'face', m = new THREE.Mesh(g, onHead && !this.other ? this.ghost : this.skin); if (onHead && !this.other) m.userData.trueMaterial = this.skin; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.parts.push(m); this.extras.push({ mesh: m, slot, side }); if (this.mirrors.length) this.reflect(m); } }
    const leaf = this.geo.leaf.attributes.color, from = library.leaf.attributes.color.array, t = leafTint(look.w.head) || [1, 1, 1]; for (let i = 0; i < from.length; i++) leaf.array[i] = Math.min(from[i] * t[i % 3], 1); leaf.needsUpdate = true; this.leafShown = !hidesLeaf(look.w.head);
  }
  attach() {
    if (this.bare !== this.wasBare) { this.wasBare = this.bare; this.face.visible = this.jaw.visible = !this.bare; } this.leaf.visible = this.leafShown !== false && this.bare !== true; const head = this.head;
    for (const { mesh, slot, side, spin } of this.extras) { if (spin) { const T = performance.now() * 0.001; mesh.visible = !this.bare && head.visible; mesh.position.set(spin[1][0], spin[1][1] + Math.sin(T * 1.7) * spin[3], spin[1][2]).applyQuaternion(head.quaternion).add(head.position); mesh.quaternion.copy(head.quaternion).multiply(this.q.setFromAxisAngle(UP, (T * spin[2] * 6.28319) % 6.28319)); continue; } if (slot === 'hands') { const a = this.arms[side].wrist; mesh.visible = a.visible; mesh.position.copy(a.position); mesh.quaternion.copy(a.quaternion); mesh.scale.set(a.scale.x, 1, 1); } else { const low = slot === 'neck' || slot === 'body', p = low ? this.body : head; mesh.visible = !(this.bare && !low); mesh.position.copy(p.position); mesh.quaternion.copy(p.quaternion); } }
  }

  aim(part, from, to, pole, length, side) {
    const z = this.zAxis || (this.zAxis = new THREE.Vector3()), x = this.xAxis || (this.xAxis = new THREE.Vector3()), y = this.yAxis || (this.yAxis = new THREE.Vector3());
    z.copy(from).sub(to); const l = Math.max(z.length(), 0.001); z.divideScalar(l); y.copy(pole).multiplyScalar(-1); x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
    part.position.copy(from); part.quaternion.setFromRotationMatrix(this.m.makeBasis(x, y, z)); part.scale.set(side, 1, l / length);
  }
}
