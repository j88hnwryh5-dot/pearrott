// Words that float in front of you, and the fade to black.
export function drawMessage(canvas, title, detail = '') {
  const g = canvas.getContext('2d'); g.clearRect(0, 0, 1024, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 16;
  g.fillStyle = '#f6edcf'; g.font = '800 76px system-ui, sans-serif'; g.fillText(title, 512, detail ? 88 : 128); if (detail) { g.fillStyle = '#d9ef8e'; g.font = '500 44px system-ui, sans-serif'; g.fillText(detail, 512, 178); }
}

export class Hud {
  constructor(camera) {
    this.canvas = document.createElement('canvas'); this.canvas.width = 1024; this.canvas.height = 256; this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace;
    const over = { transparent: true, depthTest: false, depthWrite: false, fog: false };
    this.text = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: this.texture, ...over })); this.text.position.set(0, -0.05, -1.5); this.text.renderOrder = 60; this.text.visible = false;
    this.cover = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, ...over })); this.cover.renderOrder = 55; this.cover.visible = false; this.cover.frustumCulled = false;
    camera.add(this.text, this.cover); this.left = 0; this.shown = 0; this.dark = 0; this.wantDark = 0; this.darkSpeed = 1;
  }
  say(title, detail, seconds = 3) { drawMessage(this.canvas, title, detail); this.texture.needsUpdate = true; this.left = seconds; }
  fade(to, seconds) { this.wantDark = to; this.darkSpeed = 1 / seconds; }
  update(dt) {
    this.left -= dt; this.shown += ((this.left > 0 ? 1 : 0) - this.shown) * (1 - Math.exp(-6 * dt)); this.text.visible = this.shown > 0.02; this.text.material.opacity = this.shown;
    this.dark += Math.max(-dt * this.darkSpeed, Math.min(dt * this.darkSpeed, this.wantDark - this.dark)); this.cover.visible = this.dark > 0.01; this.cover.material.opacity = this.dark;
  }
}
