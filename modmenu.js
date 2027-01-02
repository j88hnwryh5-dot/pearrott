// The mod menu you hold on your left wing and press with your right, and the markers that show monsters through walls.
import { Board, FONT } from './board.js';
import { MODS, PAGES } from './mods.js';

const W = 0.34, H = 0.42, xyz = v => [v.x, v.y, v.z];

export class ModMenu {
  constructor(scene, mods) {
    this.mods = mods; const B = (this.board = new Board(scene, { w: W, h: H, px: 1500 })); B.mesh.visible = false; B.mesh.renderOrder = 30; B.depth = 0.006; this.at = new THREE.Vector3(); this.up = new THREE.Vector3(); this.n = new THREE.Vector3(); this.r = new THREE.Vector3(); this.lay();
    B.draw = (g, k) => {
      const m = this.mods; g.fillStyle = '#0c1412'; g.fillRect(0, 0, B.canvas.width, B.canvas.height); g.strokeStyle = '#9be35a'; g.lineWidth = 0.003 * k; g.strokeRect(0.003 * k, 0.003 * k, (W - 0.006) * k, (H - 0.006) * k);
      for (const b of B.buttons) { const q = b.mod; if (q) { b.label = m.label(q); b.colour = m.isOn(q) || q.id === 'build-' + m.tool ? '#3f7a2c' : q.id === 'own-kick' || q.id === 'own-ban' ? '#7a2b25' : q.id === 'own-sounds' || q.id === 'own-haunt' ? '#4b2f6b' : q.id === 'snd-who' || q.id === 'snd-where' || q.id === 'gst-who' ? '#5b4a20' : q.values || q.owner ? '#29424a' : '#6a4a1c'; } else if (b.id.startsWith('tab')) b.colour = +b.id[3] === (m.page > 7 ? 4 : Math.min(m.page, 5)) ? '#8a5a1d' : '#1f3036'; B.drawButton(g, k, b, b.size || 0.0155); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${0.0135 * k}px ${FONT}`; g.fillStyle = '#ffb763'; g.fillText(m.allowed || (m.page > 4 && m.page < 8) ? m.note : 'OFF IN PUBLIC SERVERS', (W / 2) * k, 0.358 * k, (W - 0.03) * k);
    }; B.paint();
    const ring = c => { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.arc(32, 32, 24, 0, 7); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(32, 32, 9, 0, 7); g.fill(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(k), depthTest: false, fog: false, transparent: true })); s.renderOrder = 40; s.visible = false; scene.add(s); return s; };
    this.marks = [ring('#ff3b2f'), ring('#c77bff')];
  }
  /** Lays out the buttons of the page you are on. */
  lay() {
    const B = this.board, m = this.mods, list = MODS.filter(q => q.page === m.page && m.has(q.id)), two = list.length > 7; B.buttons = []; this.shown = m.page; const show = m.tabs, tabs = show.length, tw = 0.324 / Math.max(tabs, 1); this.tabs = show.join() + m.role; show.forEach((p, i) => B.button('tab' + p, 0.01 + i * tw, 0.012, tw - 0.004, 0.036, p === 5 && m.role === 'admin' ? 'ADMIN' : PAGES[p])); B.buttons.forEach(b => { b.size = tabs > 5 ? 0.0088 : tabs > 4 ? 0.0105 : 0.0125; });
    if (m.page > 4 && m.page < 8) list.forEach((q, i) => { const three = m.page === 6 && i > 1, k = i - 2, h = m.page === 6 ? 0.049 : 0.057; if (three) B.button(q.id, 0.01 + (k % 3) * 0.1085, 0.06 + (1 + Math.floor(k / 3)) * h, 0.103, h - 0.007, ''); else B.button(q.id, 0.01 + (i % 2) * 0.163, 0.06 + Math.floor(i / 2) * h, i === list.length - 1 && !(i % 2) ? 0.32 : 0.157, h - 0.007, ''); const b = B.buttons[B.buttons.length - 1]; b.mod = q; b.size = three ? 0.0135 : 0.014; });
    else list.forEach((q, i) => { const w = two ? 0.157 : 0.32, many = list.length > 10, h = two ? (many ? 0.042 : list.length > 8 ? 0.05 : 0.06) : 0.036; B.button(q.id, 0.01 + (two ? (i % 2) * 0.163 : 0), 0.06 + (two ? Math.floor(i / 2) * (many ? 0.048 : list.length > 8 ? 0.057 : 0.068) : i * 0.041), w, h, ''); B.buttons[B.buttons.length - 1].mod = q; });
    if (m.page > 5) B.button('back', 0.01, 0.374, 0.157, 0.036, 'BACK', '#8a5a1d'); else B.button('off', 0.01, 0.374, 0.157, 0.036, 'ALL OFF', '#6b2b25'); B.button('close', 0.173, 0.374, 0.157, 0.036, 'CLOSE', '#2f5d78');
  }
  press(id) { const m = this.mods; if (id.startsWith('tab')) { m.page = +id[3]; m.note = ''; } else if (id === 'back') { m.page = m.page > 7 ? 4 : 5; m.note = ''; } else if (id === 'off') { m.reset(); if (m.owner) m.owner.haunt.become(false); } else if (id === 'close') m.open = false; else m.press(id); if (this.shown !== m.page) this.lay(); this.board.paint(); }

  /** head = your eyes, left = the left wing { pos, visible }, tip = the right wing tip, or null. size grows with long arms. */
  update(dt, head, left, tip, size, pressed) {
    size *= this.scale || 1;     const B = this.board, m = this.mods; if (!m.pages.includes(m.page)) m.page = m.tabs[0] || 0; if (this.tabs !== m.tabs.join() + m.role || this.shown !== m.page) { this.lay(); B.paint(); } if (!m.open || !m.usable) { B.mesh.visible = false; B.was[0] = B.was[1] = null; return; }
    if (left.visible) { const at = this.at.set(left.pos[0], left.pos[1] + 0.25 * size, left.pos[2]), n = this.n.set(head[0] - at.x, head[1] - at.y, head[2] - at.z); if (n.length() < 0.05) n.set(0, 0, 1); n.normalize(); this.r.crossVectors(this.up.set(0, 1, 0), n); if (this.r.length() > 0.1) { this.r.normalize(); this.up.crossVectors(n, this.r); B.place(xyz(at), xyz(this.r), xyz(this.up), xyz(n), size); } B.mesh.visible = true; }
    const now = [m.allowed, m.note, m.page, m.page > 4 ? B.buttons.map(b => (b.mod ? m.label(b.mod) : '')).join() : ''].join(); if (now !== this.last) { this.last = now; B.paint(); } B.update(dt); if (B.mesh.visible) for (const p of B.touch(this.hand ? [tip, null] : [null, tip])) { this.press(p.id); pressed(p.hand); }
  }
  /** spots = [monster, mimic] in the world, or null where there is none. */
  mark(spots, head) { this.marks.forEach((s, i) => { const p = spots[i]; s.visible = !!p; if (p) { s.position.set(...p); s.scale.setScalar(Math.max(0.16, Math.hypot(p[0] - head[0], p[1] - head[1], p[2] - head[2]) * 0.05)); } }); }
}
