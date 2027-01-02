// Draws the other real players in your room, smoothly, from the positions they send.
import { Avatar } from './avatar.js';
import { NearestLamp } from './materials.js';

const BADGE = { owner: ['OWNER', '#ffc93c', '#3a2500'], admin: ['ADMIN', '#4cc3ff', '#04263a'] };
/** A name floating above somebody's head. Owners and admins have a coloured badge above the name. */
export class NameTag {
  constructor(parent) { const c = (this.canvas = document.createElement('canvas')); c.width = 384; c.height = 136; this.texture = new THREE.CanvasTexture(c); this.texture.colorSpace = THREE.SRGBColorSpace; this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthWrite: false, fog: true })); this.sprite.scale.set(0.64, 0.2267, 1); if (this.sprite.center) this.sprite.center.set(0.5, 0.265); parent.add(this.sprite); }
  /** role = 'owner', 'admin' or ''. */
  set(text, role = '') {
    if (text === this.text && role === this.role) return; this.text = text; this.role = role; const g = this.canvas.getContext('2d'), b = BADGE[role]; g.clearRect(0, 0, 384, 136); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 44px ui-rounded, system-ui, sans-serif'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(text, 192, 102, 370); g.fillStyle = b ? b[1] : '#fff'; g.fillText(text, 192, 102, 370);
    if (b) { const [x, y, w, h, r] = [102, 8, 180, 54, 27]; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.75)'; g.stroke(); g.fillStyle = b[1]; g.fill(); g.fillStyle = b[2]; g.font = '900 36px ui-rounded, system-ui, sans-serif'; g.fillText(b[0], 192, 37, 160); }
    this.texture.needsUpdate = true;
  }
}

/** Finds the badge of the player with this name. main.js fills this in. */
NameTag.badgeOf = () => '';

/** Your own position, packed as the 24 numbers everybody else receives. */
export function packPose(pose, zone, loud) {
  const q = h => [h.quat.x, h.quat.y, h.quat.z, h.quat.w], [l, r] = pose.hands, e = pose.headQuat; return [...pose.head, e.x, e.y, e.z, e.w, ...l.pos, ...q(l), ...r.pos, ...q(r), pose.glide, (l.visible ? 1 : 0) + (l.touching ? 2 : 0) + (r.visible ? 4 : 0) + (r.touching ? 8 : 0) + (l.grip > 0.5 ? 16 : 0) + (r.grip > 0.5 ? 32 : 0) + (pose.torch ? 64 : 0) + (pose.headTorch ? 128 : 0), zone + 1 + Math.min(Math.max(loud, 0), 0.99) * 0.9];
}

export class RemotePlayer {
  constructor(scene, lanterns) { this.group = new THREE.Group(); scene.add(this.group); this.scene = scene; this.lamp = new NearestLamp(lanterns); this.avatar = new Avatar(this.group, this.lamp, { other: true }); this.tag = new NameTag(this.group); this.group.visible = false; this.seen = false; this.look3 = new THREE.Vector3(); this.target = new THREE.Quaternion();
    this.pose = { head: [0, 0, 0], headQuat: new THREE.Quaternion(), velocity: [0, 0, 0], glide: 0, hands: [0, 1].map(() => ({ pos: [0, 0, 0], quat: new THREE.Quaternion(), grip: 0, visible: true, touching: false, normal: [0, 1, 0] })) }; this.zone = -1; this.loud = 0; }
  dress(look, role = '') { this.avatar.dress(look); this.tag.set(look.n, role); }

  /** player = from Net. hidden = you chose not to see them. */
  update(dt, player, hidden, me, talking = false, mouth = 0) {
    const s = player.state; if (!s) return; const p = this.pose; p.mouth = mouth; const jump = !this.seen || Math.hypot(s[0] - p.head[0], s[1] - p.head[1], s[2] - p.head[2]) > 4, k = jump ? 1 : 1 - Math.exp(-13 * dt), to = (a, i) => { for (let n = 0; n < 3; n++) a[n] += (s[i + n] - a[n]) * k; }, turn = (q, i) => { const t = this.target.set(s[i], s[i + 1], s[i + 2], s[i + 3]), l = Math.hypot(t.x, t.y, t.z, t.w); if (l > 0.5) q.slerp(t.set(t.x / l, t.y / l, t.z / l, t.w / l), k); };
    if (player.fresh) { player.fresh = false; const gap = Math.max(this.since || 0.07, 0.03); if (this.last && !jump) for (let n = 0; n < 3; n++) p.velocity[n] += ((s[n] - this.last[n]) / gap - p.velocity[n]) * 0.5; this.last = s.slice(0, 3); this.since = 0; } this.since = (this.since || 0) + dt; this.seen = true;
    to(p.head, 0); turn(p.headQuat, 3); to(p.hands[0].pos, 7); turn(p.hands[0].quat, 10); to(p.hands[1].pos, 14); turn(p.hands[1].quat, 17); p.glide = s[21]; const f = s[22] | 0; this.torch = !!(f & 64); this.onHead = !!(f & 128); p.hands[0].visible = !!(f & 1); p.hands[0].touching = !!(f & 2); p.hands[1].visible = !!(f & 4); p.hands[1].touching = !!(f & 8); p.hands[0].grip = f & 16 ? 1 : 0; p.hands[1].grip = f & 32 ? 1 : 0; if (this.tug) this.tug.forEach((t, i) => { if (t) p.hands[i].pos = [...t]; }); this.zone = Math.floor(s[23]) - 1; this.loud = (s[23] % 1) / 0.9;
    this.group.visible = !hidden && Math.hypot(p.head[0] - me[0], p.head[2] - me[2]) < 45; if (!this.group.visible) return; this.lamp.update(p.head, dt); this.avatar.update(dt, p); if (talking !== this.talk) { this.talk = talking; this.tag.sprite.material.color.set && this.tag.sprite.material.color.set(talking ? 0x9dff7a : 0xffffff); } this.tag.sprite.visible = this.tagged !== false; this.tag.sprite.position.set(p.head[0], p.head[1] + 0.47, p.head[2]);
  }
  get look() { const v = this.look3.set(0, 0, -1).applyQuaternion(this.pose.headQuat); return [v.x, v.y, v.z]; }
  remove() { this.scene.remove(this.group); for (const g of Object.values(this.avatar.geo)) g.dispose && g.dispose(); this.tag.texture.dispose && this.tag.texture.dispose(); }
}
