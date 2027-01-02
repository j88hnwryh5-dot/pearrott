// The lighthouse's turning light: two soft cones of brightness in the mist. They cost two small meshes and light nothing.
export class Beam {
  /** parent = the harbour. at = the middle of the lamp. */
  constructor(parent, at) {
    const L = 30, n = 14, pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.28319; for (const [t, r] of [[0, 0.3], [1, 3.4]]) { pos.push(Math.cos(a) * r, Math.sin(a) * r, t * L); uv.push(i / n, t); } if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), f = x.createLinearGradient(0, 64, 0, 0); f.addColorStop(0, 'rgba(255,226,160,0.34)'); f.addColorStop(0.3, 'rgba(255,220,150,0.13)'); f.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = f; x.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); this.pivot = new THREE.Group(); this.pivot.position.set(...at); for (const s of [0, Math.PI]) { const cone = new THREE.Mesh(g, m); cone.rotation.set(0, s, 0); cone.renderOrder = 4; cone.frustumCulled = false; this.pivot.add(cone); } parent.add(this.pivot); this.mesh = this.pivot;
  }
  update(time) { this.pivot.rotation.set(0.05, time * 0.35, 0); }
}
