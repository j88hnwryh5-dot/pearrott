// The game podiums in the lobby: carved stumps with a wooden figure turning under a glass bell, and a PLAY button on each.
// The stumps themselves are part of the lobby: see lobby.js. The figures come from shapes-new.js.
import { Board } from './board.js';
import { from } from './world.js';
import { PODIUMS, PODIUM } from './lobby.js';
import { worldMaterial, toGeometry, inject } from './materials.js';
import { RULES } from './match.js';
import { lathe } from './sculpt.js';

const F = 'ui-rounded, system-ui, sans-serif', rad = d => (d * Math.PI) / 180, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const TEXT = {
  free: { name: 'REGULAR', about: 'A DIFFERENT MONSTER IN EVERY MAP' }, hunt: { name: 'BE THE MONSTER', about: 'ONE HUNTS, EVERYBODY ELSE HIDES' },
  imposter: { name: 'IMPOSTER', about: 'ONE OF YOU IS A SHAPESHIFTER' }, sandbox: { name: 'SANDBOX', about: 'BUILD, FLY AND MESS ABOUT' },
  infect: { name: 'INFECTION', about: 'CAUGHT BIRDS BECOME MONSTERS' }, hot: { name: 'HOT PEAR', about: 'PASS IT ON BEFORE IT BLOWS' }, dark: { name: 'LIGHTS OUT', about: 'PITCH DARK. ONLY YOUR FLASHLIGHT' }, freeze: { name: 'FREEZE TAG', about: 'THAW YOUR FROZEN FRIENDS' }, rush: { name: 'PEAR RUSH', about: 'GRAB GOLD PEARS. SOMETHING HUNTS YOU' },
};

/** A plain shape spun round an upright line. */
export function spun(profile, sides) { const m = lathe(profile, sides), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(m.idx), 1)); g.computeBoundingSphere(); return g; }

export class Podiums {
  constructor(g, group) {
    this.g = g; this.time = 0; this.glass = this.makeGlass();
    this.list = PODIUMS.map(p => {
      const sign = new Board(group, { deg: p.deg, r: p.r + 0.3, y: 1.3, w: 1.0, h: 0.2, px: 420 }); sign.draw = (c, k) => { c.fillStyle = '#f0e2bf'; c.fillRect(0, 0, 999, 999); c.fillStyle = '#5b3a1e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${0.115 * k}px ${F}`; c.fillText(TEXT[p.mode].name, 0.5 * k, 0.105 * k, 0.94 * k); }; sign.paint();
      const desk = new Board(group, { deg: p.deg, r: p.r - PODIUM.desk, y: PODIUM.low, w: 0.56, h: 0.34, tilt: 0.85, px: 900 }), zoned = p.mode !== 'free' && p.mode !== 'sandbox'; desk.button('play', 0.05, zoned ? 0.19 : 0.13, 0.46, zoned ? 0.13 : 0.17, 'PLAY', '#3f7a2c'); if (zoned) desk.button('map', 0.05, 0.085, 0.46, 0.085, '', '#7a5420');
      const q = { ...p, sign, desk, zoned, figure: null, shine: 0 }; desk.draw = (c, k) => this.paint(q, c, k); const jar = new THREE.Mesh(this.jar || (this.jar = this.makeJar()), this.glass), [x, z] = from(p.deg, p.r); jar.position.set(x, PODIUM.top, z); jar.renderOrder = 4; group.add(jar); q.turn = new THREE.Group(); q.turn.position.set(x, PODIUM.top + 0.035, z); group.add(q.turn); desk.paint(); return q;
    });
  }
  figures(parts) { const skin = worldMaterial({ light: { value: 1 } }); for (const p of this.list) { const m = new THREE.Mesh(toGeometry(parts[p.mode]), skin); m.castShadow = true; m.scale.setScalar(1.15); p.turn.add(m); p.figure = m; } }
  makeJar() { const o = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = Math.max(t - 0.45, 0) / 0.55 * 1.5708; o.push([0.235 * Math.cos(a) + 0.0005, t < 0.45 ? t * 0.5 : 0.225 + Math.sin(a) * 0.22]); } for (const [r, y] of [[0.018, 0.446], [0.03, 0.462], [0.034, 0.482], [0.022, 0.504], [0.001, 0.51]]) o.push([r, y]); return spun(o, 36); }
  /** Almost invisible from the front, bright at the edges, like real glass. */
  makeGlass() {
    const m = new THREE.MeshLambertMaterial({ color: 0xfff6e0, transparent: true, opacity: 1, depthWrite: false }); m.onBeforeCompile = s => { s.fragmentShader = inject(s.fragmentShader, 'opaque_fragment', 'vec3 gv = normalize(vViewPosition); float ge = 1.0 - abs(dot(normalize(normal), gv)), gs = pow(max(dot(normalize(normal), normalize(vec3(-0.35, 0.65, 0.68))), 0.0), 60.0); gl_FragColor = vec4(mix(vec3(0.75, 0.9, 0.95), vec3(1.0, 0.95, 0.82), gs), 0.035 + pow(ge, 3.0) * 0.5 + gs * 0.55);'); }; m.customProgramCacheKey = () => 'pearrot-glass'; return m;
  }
  running(mode) { const v = this.g.modes.v; return v.p === 'idle' ? mode === 'free' : v.m === mode; }
  paint(p, c, k) {
    const M = this.g.modes, B = p.desk, W = B.canvas.width, on = this.running(p.mode), n = this.g.net.count, short = (RULES.needed[p.mode] || 1) - n; c.fillStyle = '#3a2a1c'; c.fillRect(0, 0, W, B.canvas.height); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe3a6'; c.font = `700 ${0.03 * k}px ${F}`; c.fillText(this.note && this.noteAt === p.mode ? this.note : on && p.mode !== 'free' ? 'PLAYING NOW' : TEXT[p.mode].about, 0.28 * k, 0.045 * k, 0.52 * k);
    for (const b of B.buttons) { if (b.id === 'map') b.label = 'MAP: ' + this.g.world.zones[M.zone].name.toUpperCase(); else { b.label = p.mode === 'free' ? (on ? 'PLAYING NOW' : 'BACK TO REGULAR') : on ? 'STOP' : short > 0 ? `NEEDS ${short} MORE` : M.boss ? 'PLAY' : 'ASK THE HOST'; b.colour = p.mode === 'free' ? (on ? '#4a5a3a' : '#2f6f9a') : on ? '#8a2f24' : short > 0 ? '#5a5148' : '#3f8a2c'; } B.drawButton(c, k, b, b.id === 'map' ? 0.036 : b.label.length > 12 ? 0.045 : 0.062); }
  }
  /** Is one of them close enough to press? */
  near(head) { return this.list.some(p => far(head, p.desk.at) < 1.5); }
  press(p, id) { const M = this.g.modes; this.noteAt = p.mode; this.note = id === 'map' ? M.nextMap() : p.mode === 'free' ? M.regular() : this.running(p.mode) ? M.regular() : M.play(p.mode); this.noteFor = 4; for (const q of this.list) q.desk.paint(); }
  update(dt, head, tips, pressed) {
    this.time += dt; const M = this.g.modes, key = [M.v.m, M.v.p === 'idle', M.zone, this.g.net.count, M.boss].join(); if (this.noteFor > 0 && (this.noteFor -= dt) <= 0) { this.note = ''; this.key = ''; } if (key !== this.key) { this.key = key; for (const p of this.list) p.desk.paint(); }
    for (const p of this.list) { p.desk.update(dt); p.turn.rotation.y = this.time * 0.55 + p.deg; if (far(head, p.desk.at) < 1.5) for (const q of p.desk.touch(tips)) { this.press(p, q.id); pressed(q.hand); } else p.desk.was = [null, null]; }
  }
}
