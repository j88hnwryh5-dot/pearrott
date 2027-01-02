// What you see and hear when somebody swims: flying drops, spreading rings, and the murk below the surface.
const DROPS = 90, RINGS = 8, rnd = (a, b) => a + Math.random() * (b - a);

export class Splash {
  constructor(scene) {
    const g = (this.g = new THREE.BufferGeometry()); this.p = new Float32Array(DROPS * 3).fill(-50); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.d = Array.from({ length: DROPS }, () => ({ t: 0, v: [0, 0, 0] })); this.next = 0;
    this.drops = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.028, color: 0x9fc4cc, transparent: true, opacity: 0.75, depthWrite: false })); this.drops.frustumCulled = false; this.drops.visible = false; scene.add(this.drops);
    const N = 40, at = [], turn = []; for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319; for (const r of [0.9, 1]) at.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i < N) turn.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } const ring = new THREE.BufferGeometry(); ring.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); ring.setIndex(new THREE.BufferAttribute(new Uint16Array(turn), 1)); ring.computeBoundingSphere(); this.rings = Array.from({ length: RINGS }, () => { const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: 0x8fb2ba, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 0, size: 1 }; }); this.nextRing = 0; this.quiet = 0;
  }
  /** at = a point on the surface, power 0 to 1. */
  make(at, power) {
    const n = Math.round(6 + power * 34); for (let i = 0; i < n; i++) { const k = this.next, a = rnd(0, 6.283), r = rnd(0.2, 1.3) * (0.4 + power); this.next = (k + 1) % DROPS; this.p.set([at[0] + Math.cos(a) * 0.15, at[1] + 0.02, at[2] + Math.sin(a) * 0.15], k * 3); this.d[k] = { t: 1.6, v: [Math.cos(a) * r, rnd(0.6, 2.6) * (0.35 + power), Math.sin(a) * r], floor: at[1] }; }
    const q = this.rings[this.nextRing]; this.nextRing = (this.nextRing + 1) % RINGS; q.t = 1; q.size = 0.5 + power * 1.6; q.m.position.set(at[0], at[1] + 0.012, at[2]); q.m.visible = true; this.drops.visible = true;
  }
  /** body = your Locomotion. */
  update(dt, body, sound) {
    const s = body.swim, top = s.level, v = body.velocity; this.quiet -= dt;
    if (top !== null) {
      const at = [body.head[0], top, body.head[2]]; if (s.entered) { this.make(at, s.entered); if (sound) sound.play('splash', { level: 0.5 + s.entered * 0.8, rate: 1.1 - s.entered * 0.25 }); this.quiet = 0.4; }
      if (s.stroke > 0.25 && this.quiet <= 0) { this.quiet = 0.5; if (sound) sound.play(s.under ? 'bubbles' : 'swim', { level: 0.2 + s.stroke * 0.35, rate: 1.1 }); }
      body.hands.forEach((h, i) => { const wet = h.pos[1] < top, was = this['w' + i]; this['w' + i] = wet; if (was !== undefined && wet && !was && h.active) this.make([h.pos[0], top, h.pos[2]], Math.min(Math.hypot(...v) * 0.1 + 0.12, 0.35)); });
    } else this.w0 = this.w1 = undefined;
    if (sound) { if (s.under && !sound.loops.deep && sound.takes.deep && sound.takes.deep[0]) sound.loop('deep', 0); sound.ease('deep', s.under ? 0.9 : 0, 0.12); }
    if (this.drops.visible) { let any = false; for (let i = 0; i < DROPS; i++) { const d = this.d[i]; if (d.t <= 0) continue; d.t -= dt; d.v[1] -= 9.8 * dt; const k = i * 3; for (let a = 0; a < 3; a++) this.p[k + a] += d.v[a] * dt; if (this.p[k + 1] < d.floor || d.t <= 0) { d.t = 0; this.p[k + 1] = -50; } else any = true; } this.g.attributes.position.needsUpdate = true; this.drops.visible = any; }
    for (const q of this.rings) { if (q.t <= 0) continue; q.t -= dt / 1.5; if (q.t <= 0) { q.m.visible = false; continue; } q.m.scale.setScalar(0.1 + (1 - q.t) * q.size); q.m.material.opacity = q.t * q.t * 0.4; }
  }
  /** Below the surface everything turns dark green and close. */
  static murk(air, body) { if (!body.swim || !body.swim.under) return air; air.fog = Math.max(air.fog, 0.24); air.ambient *= 0.9; air.water = true; return air; }
}
