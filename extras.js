// The comfort tunnel and the far horizon.
import { noise, clamp, smoothstep } from './math.js';

/**
 * A soft dark edge round your view. It narrows at flying speed, which eases motion sickness, and
 * sits slightly closed while you are safe so that it can burst wide open when you are chased.
 * (A headset's true field of view is fixed by its lenses; no game can change it.)
 */
export class ComfortTunnel {
  constructor(camera, { tunnel, calmView }) {
    this.strength = tunnel; this.calm = calmView; this.level = calmView; this.chase = 0; const pos = [], col = [], idx = [], rings = 6, seg = 40, R = 1.5;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) {
      const a = 0.56 + (i / rings) * 0.75, b = (j / seg) * 6.2832; pos.push(Math.sin(a) * Math.cos(b) * R, Math.sin(a) * Math.sin(b) * R, -Math.cos(a) * R); col.push(0.008, 0.016, 0.022, smoothstep(0, 0.55, i / rings));
      if (i < rings && j < seg) { const q = i * (seg + 1) + j, w = q + seg + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })); this.mesh.renderOrder = 40; this.mesh.frustumCulled = false; this.mesh.visible = false; camera.add(this.mesh);
  }
  update(dt, velocity, airborne, chased) {
    this.chase += ((chased ? 1 : 0) - this.chase) * (1 - Math.exp(-(chased ? 7 : 0.8) * dt)); // opens fast, closes slowly
    const flying = airborne ? smoothstep(2.2, 5.5, Math.hypot(...velocity)) * this.strength : 0, want = Math.max(flying * (1 - 0.5 * this.chase), this.calm * (1 - this.chase)); this.level += (want - this.level) * (1 - Math.exp(-(want > this.level ? 6 : 8) * dt));
    this.mesh.visible = this.level > 0.015; this.mesh.material.opacity = clamp(this.level, 0, 1);
  }
}

/** Ridges and dead treetops rising out of the mist, seen once you fly above the cliffs. */
export function horizonMesh() {
  const pos = [], col = [], idx = [], mist = [0.03, 0.062, 0.082], N = 420;
  for (const [layer, radius, base, tall, dark] of [[0, 42, 1.5, 9, 0.84], [1, 30, -1.5, 7, 0.62], [2, 21, -2.5, 5, 0.42]]) {
    const start = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 6.28319, x = Math.cos(a), z = Math.sin(a), hill = base + noise(x * 2.4 + layer * 9, 1, z * 2.4) * tall, spike = Math.pow(noise(x * 46 + layer * 5, 7, z * 46), 5) * (layer ? 7 : 2.5);
      for (const [y, k] of [[hill + spike, dark], [hill - 2.5, dark + (1 - dark) * 0.45], [-9, 1]]) { pos.push(x * radius, y, z * radius); col.push(mist[0] * k, mist[1] * k, mist[2] * k); }
      if (i < N) { const q = start + i * 3; for (const o of [0, 1]) idx.push(q + o, q + o + 1, q + o + 3, q + o + 3, q + o + 1, q + o + 4); }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), idx: new Uint32Array(idx) };
}
export function makeHorizon() {
  const d = horizonMesh(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(d.col, 3)); g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); m.renderOrder = -7; /* a backdrop: everything else is drawn over it */ m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
