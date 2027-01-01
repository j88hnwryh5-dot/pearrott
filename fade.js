// The fade to black when you are caught. There are no words in the game.
export class Fade {
  constructor(camera) {
    this.cover = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.cover.renderOrder = 55; this.cover.visible = false; this.cover.frustumCulled = false;
    camera.add(this.cover); this.dark = 0; this.want = 0; this.speed = 1;
  }
  to(dark, seconds) { this.want = dark; this.speed = 1 / seconds; }
  update(dt) { this.dark += Math.max(-dt * this.speed, Math.min(dt * this.speed, this.want - this.dark)); this.cover.visible = this.dark > 0.01; this.cover.material.opacity = this.dark; }
}
