// The moment a monster gets you: it picks you up to its own face and you see it kill you, with its own weapon.
// Your view only rises slowly; it never turns or shakes. With gore off (and in public servers) only feathers fly.
import { makeBeast, BUILD } from './beasts.js';
import { worldMaterial } from './materials.js';
import { clamp, smoothstep } from './math.js';

/** hits = when each blow lands, in seconds. style = what it does with its right hand. far = how far away its eyes are while it holds you. */
const SCENES = {
  hunter: { style: 'tear', far: 0.72 }, scare: { style: 'tear', far: 0.74 }, blind: { style: 'tear', far: 0.74 }, rotten: { style: 'tear', far: 1.02 }, mummy: { style: 'tear', far: 0.76 }, doll: { style: 'tear', far: 0.74 }, yeti: { style: 'tear', far: 0.9 }, spider: { style: 'tear', far: 0.78 }, mimic: { style: 'bite', far: 0.9 },
  reaper: { style: 'sweep', hits: [1.25, 1.95, 2.55] }, matron: { style: 'stab', hits: [1.15, 1.6, 2.0, 2.45] }, drowned: { style: 'hook', hits: [1.25, 2.3] },
  gunner: { style: 'shoot', hits: [1.55, 2.4] }, cook: { style: 'smash', hits: [1.15, 1.75, 2.35] }, plumber: { style: 'plunge', hits: [1.2, 2.3] }, joiner: { style: 'smash', hits: [1.3, 2.35] },
  logger: { style: 'sweep', hits: [1.1, 1.5, 1.9, 2.3, 2.6] }, stoker: { style: 'shoot', hits: [1.5, 1.9, 2.3] }, keeper: { style: 'smash', hits: [1.2, 1.8, 2.4] },
};
export const LENGTH = 2.95;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), NOISE = { stab: ['squish', 1.6], sweep: ['scratch', 1.3], hook: ['cloth', 0.6], shoot: ['gunshot', 1], smash: ['slam', 1.1], plunge: ['pop', 0.6], tear: ['cloth', 0.5], bite: ['bones', 0.9] };

export class KillScene {
  /** g = the game component in main.js. */
  constructor(g) {
    this.g = g; this.on = false; this.cast = {}; this.q = new THREE.Quaternion(); this.face = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.close = worldMaterial({ light: { value: 2.1 } }); this.close.transparent = true; this.close.fog = false;
    const c = document.createElement('canvas'); c.width = c.height = 512; const k = c.getContext('2d'); for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 120 + ((i * 53) % 150), x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, s = 4 + ((i * 37) % 30); k.fillStyle = `rgba(${90 + (i % 4) * 16},${i % 3},4,${0.75 + (i % 3) * 0.1})`; k.beginPath(); k.arc(x, y, s, 0, 7); k.fill(); k.fillRect(x - s * 0.22, y, s * 0.44, s * (1.5 + (i % 5))); k.beginPath(); k.arc(x, y + s * (1.5 + (i % 5)), s * 0.3, 0, 7); k.fill(); }
    k.globalCompositeOperation = 'destination-in'; const edge = k.createRadialGradient(256, 256, 60, 256, 256, 256); edge.addColorStop(0, 'rgba(0,0,0,.2)'); edge.addColorStop(0.45, 'rgba(0,0,0,.9)'); edge.addColorStop(0.75, 'rgba(0,0,0,1)'); edge.addColorStop(1, 'rgba(0,0,0,0)'); k.fillStyle = edge; k.fillRect(0, 0, 512, 512);
    this.mess = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.mess.position.set(0, 0, -0.55); this.mess.renderOrder = 62; this.mess.visible = false; this.mess.frustumCulled = false; g.camera.add(this.mess);
    g.fade.cover.onAfterRender = r => { if (this.on && r.clearDepth) r.clearDepth(); }; // walls behind the darkness must not hide what is happening in front of it
  }
  body(kind) { const k = kind === 'mimic' ? 'mimic' : kind; if (!this.cast[k]) { const b = k === 'mimic' ? null : makeBeast(this.g.scene, k); if (b) b.group.visible = false; this.cast[k] = b; } return this.cast[k]; }
  /** Your own body and the blood are drawn in front of the darkness too. */
  front(on) { const g = this.g, G = g.modes.gore, a = g.avatar; for (const m of [a.skin, G.skin, G.down, G.wet]) m.transparent = on; for (const p of a.parts) { p.renderOrder = on ? 57 : 0; if (p.material !== a.ghost) p.material.transparent = on; } G.drops.mesh.renderOrder = on ? 58 : 0; G.feathers.mesh.renderOrder = on ? 58 : 0; if (!on) for (const p of G.pieces) p.group.renderOrder = 0; }

  start(kind) {
    const g = this.g, f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat); if (Math.abs(f.y) > 0.85) f.set(0, -Math.sign(f.y), 0).applyQuaternion(g.pose.headQuat); this.kind = SCENES[kind] ? kind : 'hunter'; this.scene = SCENES[this.kind]; this.hits = this.scene.hits || [1.1, 1.75, 2.4]; this.yaw = Math.atan2(-f.x, -f.z); this.t = 0; this.done = 0; this.on = true; this.lost = [false, false]; this.before = new Set(g.modes.gore.pieces); const h = g.body.head, floor = g.modes.floor(h[0], h[1], h[2]); this.tall = this.kind === 'mimic' ? 0 : BUILD[this.kind].eye; this.ground = Math.max(floor, h[1] - 1.6); let up = 0; const want = this.tall ? Math.max(this.ground + this.tall - 0.06 - h[1], 0) : 0; while (up < want && g.solidAll(h[0], h[1] + up + 0.34, h[2]) > 0.06) up += 0.04; this.lift = up; this.raised = 0; this.mess.material.opacity = 0;
    const b = this.body(this.kind); if (b) { b.yaw = this.yaw + Math.PI; for (const m of b.group.children) if (m.geometry) { m.material = this.close; m.renderOrder = 57; m.castShadow = false; } b.group.position.set(0, 0, 0); b.group.rotation.set(0, 0, 0); } this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], mouth: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0.1, visible: true })) }; this.front(true);
  }
  /** A place seen from your eyes: right, up, and towards you (negative = in front). */
  at(x, y, z) { const e = this.eye, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [e[0] + x * c + z * s, e[1] + y, e[2] - x * s + z * c]; }
  turn(pitch, yaw = 0, roll = 0) { return this.q.setFromEuler(this.e.set(pitch, this.yaw + Math.PI + yaw, roll)); }

  /** One frame. Returns false once it is over. */
  update(dt) {
    const g = this.g, was = this.t, t = (this.t += dt), S = this.scene, hits = this.hits, head = g.body.head; if (!this.eye || was === 0) this.eye = [...head]; this.eye = mix(this.eye, head, 1 - Math.exp(-12 * dt)); const f = new THREE.Vector3(0, 0, -1).applyQuaternion(g.pose.headQuat); if (Math.abs(f.y) < 0.9) { const d = Math.atan2(-f.x, -f.z) - this.yaw; this.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-2.5 * dt)); } // it stays in front of you wherever you turn
    for (const h of hits) if (was < h && t >= h) this.blow(hits.indexOf(h)); const next = hits.find(h => t < h), last = [...hits].reverse().find(h => t >= h), wind = next ? smoothstep(0, 1, 1 - (next - t) / 0.5) : 0, hit = Math.max(next ? smoothstep(next - 0.09, next, t) : 0, last !== undefined ? 1 - clamp((t - last - 0.12) / 0.3, 0, 1) : 0);
    this.mess.visible = this.mess.material.opacity > 0.01; const b = this.body(this.kind); if (!b) this.mimic(t, last); else this.act(dt, t, b, S.style, wind, hit, last);
    for (const p of g.modes.gore.pieces) if (!this.before.has(p)) p.group.renderOrder = 57; return t < LENGTH;
  }
  /** How far to lift you this frame. */
  rise(dt) { if (!this.on) return 0; const want = this.lift * smoothstep(0.35, 1.05, this.t + dt), by = want - this.raised; this.raised = want; return by; }
  act(dt, t, b, style, wind, hit, last) {
    const p = this.pose, far = this.scene.far || 0.84, rush = 1 - Math.pow(1 - clamp(t / 0.32, 0, 1), 3), lift = 0, face = this.ground + this.tall - this.eye[1], final = smoothstep(this.hits[this.hits.length - 1] - 0.14, this.hits[this.hits.length - 1], t), bite = style === 'tear' ? final : 0, j = k => Math.sin(t * k) * 0.006, lean = hit * 0.14;
    p.head = this.at(j(61) + 0.06 * Math.sin(t * 2.1), Math.min(face, 0.75) + j(83) - bite * face * 0.9, -(far + 1.5 * (1 - rush) - lean - bite * (far - 0.4))); p.headQuat.copy(this.turn(-Math.atan2(Math.min(face, 0.75), far) * 0.8 + bite * 0.1, 0, 0.16 * Math.sin(t * 1.7))); p.mouth = clamp(Math.max(0.35 + 0.3 * Math.sin(t * 9), hit, bite), 0, 1);
    // Its left hand closes on you and never lets go
    const grab = smoothstep(0.28, 0.5, t), L = p.hands[0], R = p.hands[1]; L.pos = this.at(...mix([0.62, -0.25, -far + 0.1], [0.14, -0.3, -0.3], grab)); L.quat.copy(this.turn(0.25, 0.25, 0)); L.grip = 0.1 + grab * 0.7; R.grip = 0.1;
    const put = (a, q) => { R.pos = this.at(...a); R.quat.copy(q); }, wait = [-0.42, -0.35, -far + 0.05];
    if (style === 'stab') put(mix(mix(wait, [-0.34, 0.02, -far - 0.22], wind), [-0.1, -0.24, -0.84], hit), this.turn(0.05 - hit * 0.1, -0.2 + hit * 0.08));
    if (style === 'shoot') { const kick = last !== undefined ? Math.exp(-(t - last) * 9) : 0, aim = smoothstep(0.7, 1.1, t); put(mix(wait, [-0.1, -0.1 + kick * 0.12, -0.86 - kick * 0.12], aim), this.turn(0.08 + kick * 0.5 - (1 - aim) * 0.6, -0.1)); }
    if (style === 'smash') put(mix(mix(wait, [-0.3, 0.42, -far + 0.02], wind), [-0.1, 0.06, -0.8], hit), this.turn(mix([-0.4], [1.35], wind)[0] * (1 - hit) - 0.42 * hit, -0.08));
    if (style === 'plunge') put(mix(mix(wait, [-0.3, -0.05, -far - 0.2], wind), [-0.03, -0.06, -0.86], Math.max(hit, t > this.hits[0] && t < this.hits[1] ? 1 - 0.04 * Math.abs(Math.sin(t * 17)) : 0) * (t > this.hits[1] ? 0 : 1)), this.turn(0, -0.02));
    if (style === 'hook') { const up = t > this.hits[0] ? 1 : 0, yank = smoothstep(this.hits[1] - 0.5, this.hits[1], t); put(mix(mix(wait, [-0.3, -0.85, -0.75], wind * (1 - up)), [-0.08, -0.42 + yank * 0.45, -0.66 - yank * 0.12], up ? 1 : hit), this.turn(0.55 + yank * 0.35, -0.05)); }
    if (style === 'sweep') { const s = hit; put(mix(mix(wait, [-0.85, 0.05, -far + 0.12], wind), [0.42, -0.12, -0.88], s), this.turn(0.05, 1.15 * wind * (1 - s) - 1.0 * s, 0.9)); }
    if (style === 'tear') { const k = this.hits, one = smoothstep(k[0] - 0.3, k[0], t), two = smoothstep(k[1] - 0.3, k[1], t), back = smoothstep(k[1] + 0.1, k[1] + 0.5, t), pull = (side, n) => mix([side * 0.27, -0.36, -0.32], [side * 0.85, -0.05, -0.62], n); R.pos = this.at(...mix(mix(wait, pull(-1, one), grab), [-0.3, -0.15, -0.4], back)); L.pos = this.at(...mix(mix([0.5, -0.3, -far], pull(1, two), grab), [0.3, -0.15, -0.4], back)); R.quat.copy(this.turn(0.1, -0.4)); L.quat.copy(this.turn(0.1, 0.4)); R.grip = L.grip = 0.75; }
    const Y = this.yaw + Math.PI; b.yaw = b.body ? Y : Y; b.update(Math.max(dt, 0.001), p, { fade: 1, ground: () => this.ground }); b.group.visible = true;
  }
  /** The Mimic has its own face: it bites, again and again. */
  mimic(t, last) { const m = this.g.mimicBody, since = last === undefined ? 9 : t - last, back = clamp(since / 0.5, 0, 1); this.face.setFromEuler(this.e.set(0, this.yaw, 0)); m.group.position.set(0, 0, 0); m.group.rotation.set(0, 0, 0); m.lunge(t < this.hits[0] ? clamp(t / this.hits[0], 0, 1) * 0.35 : 0.35 + 0.3 * (1 - Math.abs(back * 2 - 1)), new THREE.Vector3(...this.eye), this.face); }

  /** Something lands. */
  blow(i) {
    const g = this.g, M = g.modes, G = M.gore, last = i === this.hits.length - 1, chest = this.at(0, -0.3, -0.2), style = this.scene.style, s = g.sound, play = (n, o) => s && s.play(n, o), [name, rate] = NOISE[style]; g.xr.pulse(0, 1, last ? 600 : 220); g.xr.pulse(1, 1, last ? 600 : 220); play(name, { level: 1.3, rate }); play('hurt', { level: 0.9, rate: 1.3 + i * 0.12 }); G.plume(chest, 10, g.avatar.geo); if (last) g.fade.to(1, 0.4);
    if (!M.gory) return; G.smear(0.2); play('squish', { level: 1.5, rate: 0.9 - i * 0.1 }); play('bones', { level: 1.2, rate: 1 - i * 0.12, delay: 0.05 }); const out = [Math.sin(this.yaw) * -1, 0.25, Math.cos(this.yaw) * -1]; G.spray(chest, out, 90, 2.6, 0.8); G.spray(this.at(0, -0.16, -0.42), [0, 0.5, 0], 60, 1.9, 0.9); G.spray(chest, [0, 1, 0], 40, 2, 0.6); this.mess.material.opacity = Math.min(this.mess.material.opacity + (last ? 0.6 : 0.4), 0.95); G.pump(() => (this.on ? [this.at(0, -0.34, -0.22), [out[0] * 0.6, 0.3, out[2] * 0.6]] : null), 1.5, 1);
    const d = M.hurtOf(M.me); if (d && style === 'tear' && !last) { const k = i; if (!d.lost[k]) { G.arm(g.avatar, [...this.eye], this.yaw, k, true, () => { const h = this.on && this.pose.hands[k ? 0 : 1]; return h ? { pos: h.pos, quat: h.quat } : null; }); d.lost[k] = this.lost[k] = true; } this.front(true); } else if (d) d.open('torso', this.at((i % 2 ? 0.1 : -0.1), -0.33, -0.3));
  }
  end() { if (!this.on) return; this.on = false; this.mess.visible = false; this.mess.material.opacity = 0; this.front(false); const b = this.cast[this.kind]; if (b) b.group.visible = false; else if (this.kind === 'mimic') this.g.mimicBody.endLunge(); this.g.modes.mend(); }
}
