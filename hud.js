// Words that stay in view during a match: a small strip low down, and short announcements in the middle.
const FONT = 'ui-rounded, system-ui, sans-serif';
export class Hud {
  constructor(camera) {
    const make = (w, h, px, at, size) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })); m.position.set(...at); m.renderOrder = 60; m.frustumCulled = false; m.visible = false; camera.add(m); return { c, t, m, size, text: '' }; };
    this.strip = make(0.62, 0.11, 768, [0, -0.36, -1.1], 46); this.big = make(1.0, 0.34, 1024, [0, 0.08, -1.25], 74); this.left = 0;
  }
  /** Left-handed players have the buttons the other way round. */
  words(t) { return this.lefty && t ? t.replace(/\b(PRESS|HOLDING) ([ABXY])\b|\b([ABXY])(?=:)/g, (_, w, a, b) => { const k = { A: 'X', B: 'Y', X: 'A', Y: 'B' }[a || b]; return w ? `${w} ${k}` : k; }) : t; }
  /** Called when settings change. */
  setUp({ lefty, bigText }) { this.lefty = lefty; const k = bigText ? 1.45 : 1; this.strip.m.scale.setScalar(k); this.big.m.scale.setScalar(k); this.strip.m.position.y = bigText ? -0.33 : -0.36; }
  draw(p, text, colour) { text = this.words(text);
    if (text === p.text) return; p.text = text; p.m.visible = !!text; if (!text) return; const g = p.c.getContext('2d'), W = p.c.width, Q = p.c.height, lines = text.split('\n'); g.clearRect(0, 0, W, Q); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    lines.forEach((l, i) => { const s = i ? p.size * 0.62 : p.size; g.font = `800 ${s}px ${FONT}`; g.lineWidth = s * 0.22; g.strokeStyle = 'rgba(0,0,0,.8)'; const y = Q / 2 + (i - (lines.length - 1) / 2) * p.size * 1.02; g.strokeText(l, W / 2, y, W - 24); g.fillStyle = i ? '#e6ead2' : colour; g.fillText(l, W / 2, y, W - 24); }); p.t.needsUpdate = true;
  }
  /** Shows an announcement for a few seconds. */
  say(text, seconds = 4, colour = '#ffd070') { if (this.quiet && this.quiet()) return; this.big.text = ''; this.draw(this.big, text, colour); this.left = seconds; }
  update(dt, status, colour = '#c9e07c') { this.draw(this.strip, status, colour); if (this.left > 0 && (this.left -= dt) <= 0) this.draw(this.big, '', ''); }
}
