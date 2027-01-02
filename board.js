// Screens and buttons you press with your wing tips, and the two machines made from them:
// the computer and the shop.
import { KEYS } from './computer.js';
import { ITEMS, FORMS, SLOTS as CLOTHES, inSeason } from './items.js';
import { from, HUB, SPOTS, SHOP } from './world.js';
import { STANDS, STAND } from './lobby.js';
import { shapeOf, SPINS } from './cosmetics.js';
import { toGeometry } from './materials.js';
import { lean } from './lean.js';
import { Avatar } from './avatar.js';
import { makeBeast } from './beasts.js';
import { BUILD } from './build.js';
import { BONUS, WEEK_BONUS } from './quests.js';
const SLOTS = ['mine', ...CLOTHES, 'monster'], MONTHS = ['', 'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

export const FONT = '"SF Mono", Menlo, Consolas, "Roboto Mono", monospace', RANKS = { CLASSIC: '#b9d77a', COMMON: '#d6ded0', RARE: '#78bdf0', EPIC: '#c795f2', LEGENDARY: '#ffc14d' };

/** A flat panel in the world. Sizes are metres; px = canvas pixels per metre. tilt leans it back, in radians. */
export class Board {
  /** Leave out deg for a panel that moves: call place() every frame instead. */
  constructor(parent, { deg = 0, r = 0, side = 0, y = 0, w, h, tilt = 0, px = 900, clear = false }) {
    const a = (deg * Math.PI) / 180, [x, z] = from(deg, r, side), dir = [-Math.sin(a), 0, -Math.cos(a)], ct = Math.cos(tilt), st = Math.sin(tilt); this.at = [x, y, z]; this.w = w; this.h = h; this.right = [Math.cos(a), 0, -Math.sin(a)]; this.up = [dir[0] * st, ct, dir[2] * st]; this.normal = [-dir[0] * ct, st, -dir[2] * ct];
    this.canvas = document.createElement('canvas'); this.canvas.width = Math.round(w * px); this.canvas.height = Math.round(h * px); this.px = px; this.g = this.canvas.getContext('2d'); this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.texture, fog: false, transparent: clear })); this.mesh.position.set(x, y, z); const V = v => new THREE.Vector3(...v); this.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(this.right), V(this.up), V(this.normal))); parent.add(this.mesh);
    this.buttons = []; this.was = [null, null]; this.lit = null; this.glow = 0; this.size = 1; this.depth = 0.012; // depth = how close to the surface counts as a press
  }
  place(at, right, up, normal, size = 1) { this.at = at; this.right = right; this.up = up; this.normal = normal; this.size = size; const V = v => new THREE.Vector3(...v); this.mesh.position.set(...at); this.mesh.scale.setScalar(size); this.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(right), V(up), V(normal))); }
  /** World point -> { x, y from the top left in metres, z in front of the panel }. */
  local(p) { const d = p.map((v, i) => v - this.at[i]), on = v => (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / this.size; return { x: on(this.right) + this.w / 2, y: this.h / 2 - on(this.up), z: on(this.normal) }; }
  world(x, y, z = 0) { return this.at.map((v, i) => v + (this.right[i] * (x - this.w / 2) + this.up[i] * (this.h / 2 - y) + this.normal[i] * z) * this.size); }
  /** tips = wing-tip positions. Returns [{ id, hand }] pressed this frame. A press needs to come from the front. */
  touch(tips) {
    const out = []; tips.forEach((t, i) => {
      if (!t) { this.was[i] = null; return; } const q = this.local(t), was = this.was[i]; this.was[i] = q; if (!was || was.z < this.depth || q.z > this.depth || q.z < -0.16) { if (was && was.held && q.z < 0.03) q.held = true; return; }
      const k = (was.z - this.depth) / Math.max(was.z - q.z, 1e-5), x = was.x + (q.x - was.x) * k, y = was.y + (q.y - was.y) * k, b = this.buttons.find(b => x > b.x - 0.004 && x < b.x + b.w + 0.004 && y > b.y - 0.004 && y < b.y + b.h + 0.004); if (b) { out.push({ id: b.id, hand: i }); this.lit = b.id; this.glow = 0.16; this.paint(); }
    }); return out;
  }
  update(dt) { if (this.lit && (this.glow -= dt) <= 0) { this.lit = null; this.paint(); } }
  paint() { if (this.draw) { this.draw(this.g, this.px); this.texture.needsUpdate = true; } }
  button(id, x, y, w, h, label, colour = '#29424a') { this.buttons.push({ id, x, y, w, h, label, colour }); }
  drawButton(g, k, b, size) { const lit = this.lit === b.id, r = Math.min(b.w, b.h) * 0.16 * k, drop = lit ? 0 : 0.006 * k; g.fillStyle = 'rgba(0,0,0,.55)'; this.round(g, b.x * k, b.y * k, b.w * k, b.h * k, r); g.fillStyle = lit ? '#f0a044' : b.colour; this.round(g, b.x * k, b.y * k - drop, b.w * k, b.h * k - drop, r); g.fillStyle = lit ? '#14100a' : '#f1f5e4'; g.font = `700 ${size * k}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = String(b.label).split('\n'); L.forEach((t, i) => g.fillText(t, (b.x + b.w / 2) * k, (b.y + b.h / 2 + (i - (L.length - 1) / 2) * size * 1.1) * k - drop, (b.w - 0.006) * k)); }
  round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); }
}

/** The quests on the lobby wall, and the shelf under them where you collect what you earned. */
export class QuestBoard {
  constructor(parent, save, { deg, y }, paid = () => {}) {
    this.save = save; this.week = false; this.paid = paid; const F = 'ui-rounded, system-ui, sans-serif', B = (this.board = new Board(parent, { deg, r: HUB - 0.115, y, w: 1.74, h: 0.86, px: 560 })); B.draw = (g, k) => {
      const list = this.list, W = B.canvas.width; g.fillStyle = '#f4e8c8'; g.fillRect(0, 0, W, B.canvas.height); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#5b3a1e'; g.font = `800 ${0.1 * k}px ${F}`; g.fillText(this.week ? 'WEEKLY QUESTS' : 'DAILY QUESTS', W / 2, 0.085 * k);
      list.forEach((q, i) => { const y = (0.165 + i * 0.2) * k; g.fillStyle = q.done ? '#cfe0a8' : '#fff7e2'; this.round(g, 0.05 * k, y, 1.64 * k, 0.175 * k, 0.03 * k); g.textAlign = 'left'; g.fillStyle = '#4a3220'; g.font = `700 ${0.062 * k}px ${F}`; g.fillText(q.text, 0.09 * k, y + 0.06 * k, 1.2 * k); g.textAlign = 'right'; g.fillStyle = '#b9651b'; g.fillText(q.got ? 'COLLECTED' : q.done ? 'COLLECT BELOW' : '+' + q.pay, 1.65 * k, y + 0.06 * k, 0.34 * k); g.fillStyle = '#e2d3ae'; this.round(g, 0.09 * k, y + 0.112 * k, 1.56 * k, 0.034 * k, 0.017 * k); const w = Math.max((1.56 * q.now) / q.n, q.now ? 0.04 : 0); g.fillStyle = q.done ? '#5f9a2c' : '#e08a2e'; if (w) this.round(g, 0.09 * k, y + 0.112 * k, w * k, 0.034 * k, 0.017 * k); });
      g.textAlign = 'center'; g.fillStyle = '#7a5a3a'; g.font = `700 ${0.05 * k}px ${F}`; g.fillText(list.every(q => q.got) ? `ALL DONE! COME BACK ${this.week ? 'NEXT WEEK' : 'TOMORROW'}` : `ALL THREE PAY ${this.week ? WEEK_BONUS : BONUS} MORE PEAR COINS`, W / 2, 0.8 * k, 1.6 * k); }; B.paint(); this.wait = 0;
    const P = (this.desk = new Board(parent, { deg, r: HUB - 0.5, y: 0.66, w: 1.36, h: 0.36, px: 620 })); P.button('day', 0.03, 0.03, 0.32, 0.135, 'TODAY'); P.button('week', 0.03, 0.195, 0.32, 0.135, 'THIS WEEK'); for (let i = 0; i < 3; i++) P.button('q' + i, 0.38 + i * 0.322, 0.03, 0.305, 0.3, '');
    P.draw = (g, k) => { g.fillStyle = '#5a3d22'; g.fillRect(0, 0, P.canvas.width, P.canvas.height); const list = this.list; P.buttons.forEach((b, i) => { if (b.id === 'day' || b.id === 'week') b.colour = (b.id === 'week') === this.week ? '#8a5a1d' : '#3c5560'; else { const q = list[i - 2]; b.label = q.got ? 'COLLECTED' : q.done ? `COLLECT\n+${q.pay}` : `${q.now} OF ${q.n}`; b.colour = q.got ? '#4a4238' : q.done ? '#3f8a2c' : '#6b5a48'; } P.drawButton(g, k, b, i < 2 ? 0.05 : 0.052); }); }; P.paint();
  }
  get list() { return this.week ? this.save.weekly : this.save.quests; }
  round(g, x, y, w, h, r) { this.board.round(g, x, y, w, h, Math.min(r, w / 2)); }
  paint() { this.board.paint(); this.desk.paint(); }
  press(id) { if (id === 'day' || id === 'week') this.week = id === 'week'; else { const pay = this.save.claim(+id[1], this.week); if (pay) this.paid(pay); } this.paint(); }
  near(head) { return Math.hypot(head[0] - this.desk.at[0], head[2] - this.desk.at[2]) < 1.7; }
  update(dt, tips = [null, null], pressed = () => {}) { this.desk.update(dt); for (const p of this.desk.touch(tips)) { this.press(p.id); pressed(p.hand); } if ((this.wait -= dt) > 0) return; this.wait = 0.7; const d = this.save.data, now = JSON.stringify([d.quests, d.weekly]); if (now !== this.last) { this.last = now; this.paint(); } }
}

export class ComputerDesk {
  constructor(parent, computer) {
    this.computer = computer; const deg = SPOTS.computer; this.screen = new Board(parent, { deg, r: HUB - 0.465, y: 0.99, w: 1.12, h: 0.7, px: 1000 }); const K = (this.keys = new Board(parent, { deg, r: HUB - 0.73, y: 0.475, w: 1.19, h: 0.4, tilt: 0.95, px: 900 })), u = 0.078, gap = 0.083;
    KEYS.forEach((row, j) => [...row].forEach((c, i) => K.button(c, 0.02 + i * gap + j * 0.012, 0.02 + j * 0.093, u, 0.082, c))); K.button('DEL', 0.02 + 9 * gap + 0.024, 0.206, 0.078, 0.082, 'DEL', '#6b2b25'); K.button('ENTER', 0.02 + 7 * gap + 0.036, 0.299, 0.16, 0.082, 'ENTER', '#3f6b2f');
    [1, 2, 3].forEach(i => K.button('OPT' + i, 0.945, 0.02 + (i - 1) * 0.093, 0.1, 0.082, 'OPT ' + i, '#7a5420')); [['UP', '▲'], ['DOWN', '▼']].forEach(([id, t], i) => K.button(id, 1.07, 0.02 + i * 0.093, 0.1, 0.082, t, '#2f5d78'));
    K.draw = (g, k) => { g.fillStyle = '#10181b'; g.fillRect(0, 0, K.canvas.width, K.canvas.height); for (const b of K.buttons) K.drawButton(g, k, b, b.label.length > 2 ? 0.026 : 0.036); }; K.paint();
    const S = this.screen; S.draw = (g, k) => { const s = computer.screen(), W = S.canvas.width, Q = S.canvas.height; g.fillStyle = '#06120d'; g.fillRect(0, 0, W, Q); g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `700 ${0.03 * k}px ${FONT}`; s.pages.forEach((p, i) => { const step = Math.min(0.655 / s.pages.length, 0.0478), y = (0.034 + i * step) * k; if (i === s.page) { g.fillStyle = '#9be35a'; g.fillRect(0.015 * k, y - step * 0.49 * k, 0.235 * k, step * 0.96 * k); } g.fillStyle = i === s.page ? '#06120d' : '#5f9a48'; g.fillText(p, 0.03 * k, y); }); g.fillStyle = '#24452a'; g.fillRect(0.265 * k, 0.03 * k, 0.004 * k, Q - 0.06 * k);
      g.fillStyle = '#a9f06a'; g.font = `600 ${0.037 * k}px ${FONT}`; s.lines.forEach((l, i) => g.fillText(l, 0.295 * k, (0.062 + i * 0.056) * k, 0.805 * k)); if (s.foot) { g.fillStyle = '#ffb763'; g.fillText(s.foot, 0.295 * k, 0.655 * k, 0.805 * k); } g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < Q; y += 5) g.fillRect(0, y, W, 2); }; S.paint(); this.wait = 0;
  }
  update(dt, tips, pressed) { this.keys.update(dt); for (const p of this.keys.touch(tips)) { this.computer.key(p.id); pressed(p.hand); this.wait = 0; } if ((this.wait -= dt) <= 0) { this.wait = 0.5; const now = JSON.stringify(this.computer.screen()); if (now !== this.last) { this.last = now; this.screen.paint(); } } }
}

export class Shop {
  constructor(parent, save, lamp, changed) {
    this.parent = parent; this.save = save; this.changed = changed; this.slot = 0; this.index = 0; this.note = ''; this.sure = ''; this.spin = 0; const deg = SPOTS.shop, B = (this.board = new Board(parent, { deg, r: SHOP.back - 0.31, side: 0.52, y: 0.98, w: 1.9, h: 1.06, px: 640 })); SLOTS.forEach((s, i) => B.button('tab' + i, 0.03 + i * 0.2312, 0.03, 0.222, 0.14, s.toUpperCase())); B.button('back', 0.03, 0.86, 0.3, 0.17, '◀'); B.button('next', 1.57, 0.86, 0.3, 0.17, '▶'); B.button('buy', 0.37, 0.86, 1.16, 0.17, '', '#3f6b2f');
    B.draw = (g, k) => { const it = this.item, d = save.data, owned = save.owns(it.id), worn = it.slot === 'form' ? d.form === it.id : d.worn[it.slot] === it.id, list = this.list, W = B.canvas.width; g.fillStyle = '#2b4540'; g.fillRect(0, 0, W, B.canvas.height); B.buttons.forEach((b, i) => { if (i < SLOTS.length) b.colour = i === this.slot ? '#8a5a1d' : '#29424a'; if (b.id === 'buy') { b.label = worn ? (it.slot === 'form' ? 'CHOSEN' : it.id === 'leaf' ? 'WEARING' : 'TAKE OFF') : owned ? (it.slot === 'form' ? 'CHOOSE' : 'WEAR') : !inSeason(it) ? 'NOT ON SALE NOW' : it.price > d.coins ? `NEED ${it.price - d.coins} MORE` : this.sure === it.id ? `SURE? ${it.price} COINS` : `BUY FOR ${it.price}`; b.colour = owned ? '#2f5d78' : this.sure === it.id ? '#b0641a' : it.price > d.coins || !inSeason(it) ? '#4a3030' : '#3f6b2f'; } B.drawButton(g, k, b, b.id === 'buy' ? 0.075 : b.id.startsWith('tab') ? 0.042 : 0.08); });
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = RANKS[it.rank]; g.font = `700 ${0.052 * k}px ${FONT}`; g.fillText(`${SLOTS[this.slot] === 'mine' ? it.slot === 'form' ? 'MONSTER   ' : it.slot.toUpperCase() + '   ' : ''}${it.rank}${it.when ? '   LIMITED' : ''}   ${this.index + 1} OF ${list.length}`, W / 2, 0.285 * k); g.fillStyle = '#f4f2dd'; g.font = `800 ${0.115 * k}px ${FONT}`; g.fillText(it.name, W / 2, 0.42 * k, 1.78 * k); g.font = `600 ${0.065 * k}px ${FONT}`; g.fillStyle = '#cfe0b0'; g.fillText(owned ? 'YOURS' : inSeason(it) ? it.price + ' PEAR COINS' : 'BACK IN ' + MONTHS[it.when[0]], W / 2, 0.55 * k); g.fillStyle = '#ffd070'; g.fillText('YOU HAVE ' + d.coins, W / 2, 0.67 * k); g.fillStyle = '#ffb763'; g.font = `600 ${0.05 * k}px ${FONT}`; g.fillText(this.note || it.about || 'TRY IT ON THE MODEL, LEFT', W / 2, 0.775 * k, 1.78 * k); }; B.paint();
    this.model = new Avatar(parent, lamp, { other: true }); const [x, z] = from(deg, SHOP.back - 1, -0.95); this.stand = [x, 0.2 + 0.5, z]; this.face = (deg * Math.PI) / 180 + Math.PI; this.pose = { head: [...this.stand], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], glide: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: true, touching: false, normal: [0, 1, 0] })) }; this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.furnish();
  }
  /** Real things on the stands. Touch one and the counter shows it. */
  furnish() {
    const [cx, cz] = from(SHOP.deg, SHOP.r); this.mid = [cx, cz]; this.held = [false, false]; this.stands = STANDS.map(({ id, phi, r, kind }) => {
      const a = ((SHOP.deg + phi) * Math.PI) / 180, [dx, dz] = from(SHOP.deg + phi, 1), y = kind === 'body' ? STAND.body : STAND.y, at = [cx + dx * r, y, cz + dz * r], it = ITEMS.find(i => i.id === id), all = [], put = (shape, up = 0) => { const m = new THREE.Mesh(toGeometry(shapeOf(shape)), this.model.skin); m.position.set(at[0], at[1] + up, at[2]); m.rotation.set(0, a + Math.PI, 0); m.castShadow = true; this.parent.add(m); all.push(m); return m; }; if (kind !== 'fx') put(id); const s = SPINS[id], top = s ? put(s[0], s[1][1]) : null;
      const c = new Board(this.parent, { w: 0.44, h: 0.15, px: 500 }), n = [-dx, 0, -dz], low = kind === 'body' ? 0.3 : STAND.y - 0.42; c.place([at[0] + n[0] * (kind === 'body' ? 0.27 : 0.225), low, at[2] + n[2] * (kind === 'body' ? 0.27 : 0.225)], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], n); c.draw = (g, k) => { g.fillStyle = '#f4e8c8'; g.fillRect(0, 0, 999, 999); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#5b3a1e'; g.font = `800 ${0.05 * k}px ui-rounded, system-ui, sans-serif`; g.fillText(it.name, 0.22 * k, 0.05 * k, 0.42 * k); g.fillStyle = '#b9651b'; g.fillText(this.save.owns(id) ? 'YOURS' : String(it.price), 0.22 * k, 0.11 * k, 0.42 * k); }; c.paint(); all.push(c.mesh); return { id, at, top, all, fx: kind === 'fx', reach: kind === 'body' ? 0.3 : 0.27, spin: s ? s[2] : 0, card: c, yaw: a + Math.PI };
    });
    for (const [s, text] of [[1, 'HATS'], [-1, 'FACES AND NECKS']]) { const a = ((SHOP.deg + s * 90) * Math.PI) / 180, [dx, dz] = from(SHOP.deg + s * 90, 1), b = new Board(this.parent, { w: 2.1, h: 0.38, px: 260 }); b.place([cx + dx * (SHOP.size - 0.16), 2.25, cz + dz * (SHOP.size - 0.16)], [Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [-dx, 0, -dz]); b.draw = (g, k) => { g.fillStyle = '#f0e2bf'; g.fillRect(0, 0, 999, 999); g.fillStyle = '#b5482f'; g.font = `800 ${0.22 * k}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 1.05 * k, 0.2 * k, 1.95 * k); }; b.paint(); }
  }
  /** Is somebody in the shop? */
  inside(head) { return Math.hypot(head[0] - this.mid[0], head[2] - this.mid[1]) < SHOP.size + 0.2; }
  /** Turns the counter to one thing. */
  show(id) { const it = ITEMS.find(i => i.id === id); this.slot = SLOTS.indexOf(it.slot); this.index = this.list.findIndex(i => i.id === id); this.note = this.sure = ''; this.board.paint(); }
  get list() { if (SLOTS[this.slot] === 'mine') return [...ITEMS, ...FORMS].filter(i => this.save.owns(i.id)); return SLOTS[this.slot] === 'monster' ? FORMS : ITEMS.filter(i => i.slot === SLOTS[this.slot]); }
  get item() { const l = this.list; return l[this.index] || l[0]; }
  press(id) {
    this.note = ''; const n = this.list.length; if (id !== 'buy') this.sure = ''; if (id.startsWith('tab')) { this.slot = +id[3]; this.index = 0; } if (id === 'next') this.index = (this.index + 1) % n; if (id === 'back') this.index = (this.index + n - 1) % n;
    if (id === 'buy') { const it = this.item; if (this.save.owns(it.id)) this.save.wear(it.id); else if (inSeason(it) && it.price <= this.save.data.coins && this.sure !== it.id) { this.sure = it.id; this.note = 'PRESS IT AGAIN TO BUY'; this.board.paint(); return id; } else { const r = this.save.buy(it.id); this.note = r === 'bought' ? (it.slot === 'form' ? 'BOUGHT! USED WHEN YOU ARE THE MONSTER' : 'BOUGHT! YOU ARE WEARING IT') : r === 'season' ? 'ONLY SOLD AT ITS OWN TIME OF YEAR' : 'SURVIVE TO EARN MORE COINS'; if (r === 'bought') this.bought = true; } this.sure = ''; this.changed(); }
    this.board.paint(); return id;
  }
  eye = [0, 0, 0];
  update(dt, tips, pressed, near) {
    for (const q of this.stands) { const on = Math.hypot(this.eye[0] - q.at[0], this.eye[2] - q.at[2]) < (lean.on ? 3.4 : 13); if (on !== q.on) { q.on = on; for (const m of q.all) m.visible = on; } } // too many things to draw from far away
    this.board.update(dt); for (const p of this.board.touch(tips)) { this.press(p.id); pressed(p.hand); } const d = this.save.data; if (d.coins !== this.coins) { this.coins = d.coins; this.board.paint(); for (const q of this.stands) q.card.paint(); } if (!near) return;
    for (const q of this.stands) if (q.top) q.top.rotation.y = q.yaw + this.spin * q.spin * 6.28; tips.forEach((t, i) => { const q = t && this.stands.find(q => Math.hypot(...t.map((v, a) => v - q.at[a])) < q.reach || (q.reach > 0.28 && Math.hypot(t[0] - q.at[0], t[1] - q.at[1] + 0.34, t[2] - q.at[2]) < 0.34)); if (q && !this.held[i]) { this.show(q.id); pressed(i); } this.held[i] = !!q; });
    this.spin += dt; const p = this.pose, turn = this.face + Math.sin(this.spin * 0.5) * 0.9, c = Math.cos(turn), s = Math.sin(turn); p.headQuat.setFromEuler(this.e.set(0.02, turn, Math.sin(this.spin * 0.8) * 0.05)); p.head = [this.stand[0], this.stand[1] + Math.sin(this.spin * 1.6) * 0.008, this.stand[2]]; p.hands.forEach((h, i) => { const q = i ? 1 : -1, x = q * 0.36, z = -0.16; h.pos = [p.head[0] + x * c + z * s, p.head[1] - 0.3 + Math.sin(this.spin * 1.6 + i) * 0.015, p.head[2] - x * s + z * c]; h.quat.setFromEuler(this.e.set(-0.3, turn - q * 0.5, -q * 0.5)); });
    const it = this.item; this.trying = it.slot === 'special' ? it.id : ''; const form = it.slot === 'form' ? it.id : ''; this.model.off = !!form; if (this.shown !== form) { if (this.beast) this.beast.remove(); this.shown = form; this.beast = form ? makeBeast(this.parent, form) : null; if (this.beast) { this.beast.group.position.set(this.stand[0], 0.2, this.stand[2]); this.beast.group.scale.setScalar(0.46); } }
    if (this.beast) { const P = this.small || (this.small = { head: [0, 0, 0], headQuat: p.headQuat, velocity: [0, 0, 0], hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0.15, visible: true })) }), eye = BUILD[form].eye; P.headQuat = p.headQuat; P.head = [0, eye, 0]; P.hands.forEach((h, i) => { const q = i ? 1 : -1, blade = form === 'reaper' && i, x = q * (form === 'hunter' ? 0.55 : 0.5), z = form === 'hunter' ? -0.45 : -0.35; h.pos = [x * c + z * s, form === 'hunter' ? 0.05 : (blade ? 1.05 : 0.75) + Math.sin(this.spin * 1.4 + i) * 0.03, -x * s + z * c]; h.quat.setFromEuler(this.e.set(blade ? 1.25 : -0.9, turn, 0)); }); this.beast.update(dt, P, {}); }
    this.model.dress({ c: d.colour, w: form ? d.worn : { ...d.worn, [it.slot]: it.id } }); this.model.update(dt, p);
  }
}
