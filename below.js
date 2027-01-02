// The lower floor: the same lobby and the same maps, gone to rot. Nothing is built twice. One switch makes every surface
// mossy and bloody and kills nearly all of the lamps, so a slow headset can manage it too.
import { rotten, torchAt, torchTo } from './materials.js';
import { clamp } from './math.js';

/** Added to an area's number when it is the lower one, for everything that travels between headsets. */
export const LOW = 20;
export const isLow = code => code >= LOW - 1;
export const lowAir = air => ({ ...air, outside: 0, ambient: 0.05, fog: Math.max(air.fog * 1.15, 0.05), warm: 0, low: 1 });

/** The lower lobby's own things, over the top of the old ones. All of it hangs high, lies flat or hugs the walls, so nobody trips. */
export function dressLower(k, { HUB, from, turns }) {
  const at = (deg, r, y, side = 0) => { const [x, z] = from(deg, r, side); return [x, y, z]; }, G = { ghost: true };
  for (const [deg, r, low, kind] of [[20, 2.4, 2.35, 1], [140, 3.2, 2.5, 1], [255, 2.9, 2.25, 1], [75, 4.6, 2.6, 0], [200, 4.9, 2.4, 0], [310, 4.7, 2.5, 0]]) {
    const [x, , z] = at(deg, r, 0); for (let y = low + 0.9; y < 4.6; y += 0.14) k.ball([x, y, z], [0.022, 0.055, 0.022], { mat: 'steel', ...G }); if (!kind) { k.sweep([[x, low + 0.9, z], [x, low + 0.45, z], [x + 0.13, low + 0.3, z], [x + 0.2, low + 0.48, z]], [0.022, 0.02, 0.006], { mat: 'steel', ...G }); continue; }
    for (const y of [low, low + 0.42, low + 0.8]) k.disc([x, y, z], y > low + 0.7 ? 0.2 : 0.34, 0.03, { mat: 'steel', ...G }); for (let i = 0; i < 12; i++) { const a = i * 0.5236, c = Math.cos(a), s = Math.sin(a); k.sweep([[x + c * 0.33, low, z + s * 0.33], [x + c * 0.35, low + 0.45, z + s * 0.35], [x + c * 0.19, low + 0.8, z + s * 0.19]], [0.012, 0.012, 0.012], { mat: 'steel', per: 4, ...G }); }
    k.ball([x + 0.06, low + 0.14, z], [0.1, 0.11, 0.12], { mat: 'bone', ...G }); for (let i = 0; i < 6; i++) { const a = i * 2.4, c = Math.cos(a) * 0.17, s = Math.sin(a) * 0.17; k.bar([x + c, low + 0.05, z + s], [x - s, low + 0.07, z + c], 0.02, 0.016, { mat: 'bone', ...G }); }
  }
  turns.forEach((deg, i) => { for (const [s, y, tilt] of [[-1, 2.28, 0.16], [1, 2.1, -0.22]]) { const a = at(deg, HUB - 0.22, y - tilt, -0.95), b = at(deg, HUB - 0.22, y + tilt, 0.95); k.bar(a, b, 0.05, 0.045, { mat: i % 2 ? 'darkwood' : 'wood', ...G }); } }); // the doorways were boarded up once. Somebody pulled the low boards down
  for (let i = 0; i < 16; i++) { const d = i * 22.5 + 7, q = Math.sin(i * 7.3) * 0.5; if (turns.some(t => Math.abs(((d - t + 540) % 360) - 180) < 13) || Math.abs(((d - 80 + 540) % 360) - 180) < 16) continue; const p = []; for (let j = 0; j < 6; j++) p.push(at(d + Math.sin(j * 1.9 + i) * 3, HUB - 0.19, j * 0.72)); k.sweep(p, [0.085, 0.07, 0.055, 0.045, 0.03, 0.01], { mat: 'bark', ...G }); k.sweep([p[2], at(d + 5 + q * 4, HUB - 0.19, 2.0), at(d + 9 + q * 5, HUB - 0.19, 2.5)], [0.05, 0.03, 0.006], { mat: 'bark', ...G }); } // roots that came through the wall
  for (let i = 0; i < 46; i++) { const a = i * 137.5, r = 1.9 + ((i * 0.618) % 1) * 4.6, [x, , z] = at(a, r, 0), b = i * 1.7; k.bar([x, 0.018, z], [x + Math.cos(b) * 0.13, 0.02, z + Math.sin(b) * 0.13], 0.014, 0.011, { mat: 'bone', ...G }); }
  return k;
}

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export class Below {
  /** g = the game component in main.js. Everything already in the lobby group belongs to the upper floor, apart from its walls. */
  constructor(g, keep) { this.g = g; this.on = false; this.keep = keep; this.time = 0; this.next = 6; this.hum = 0; }
  get hubCode() { return this.on ? LOW - 1 : -1; }
  /** An area's number on the floor you are on. */
  code(index) { return index + (this.on ? LOW : 0); }
  /** Is this player on your floor? */
  same(o) { return !o || isLow(o.zone) === this.on; }
  set(on) {
    const g = this.g; on = !!on; if (on === this.on) return; this.on = g.world.low = on; rotten.value = on ? 1 : 0; g.zone = undefined; g.chasedBy = false; g.sky.setRot && g.sky.setRot(on);
    for (const o of g.hubGroup.children) if (!this.keep.has(o)) { if (on) { this.hid = this.hid || new Map(); this.hid.set(o, o.visible); o.visible = false; } else if (this.hid && this.hid.has(o)) o.visible = this.hid.get(o); } if (!on) this.hid = null;
    if (g.signBoards) for (const b of g.signBoards) { b.mesh.visible = true; b.mesh.material.color.set(on ? 0x3a3a3a : 0xffffff); } if (this.extra) this.extra.visible = on; if (g.beam && g.beam.mesh) g.beam.mesh.visible = !on;
    if (on) { g.torch.charge = Math.max(g.torch.charge, 0.6); if (!g.torch.on && g.torch.may) g.torch.toggle(true); if (!g.modes.playing) g.modes.hud.say(`LOWER LOBBY\n${g.save.data.settings.lefty ? 'A' : 'X'}: FLASHLIGHT. THE LIFT GOES BACK UP`, 5, '#c9866a'); this.next = 5; } else if (g.torch.on) g.torch.toggle(true);
  }
  /** Things you hear down here. They are only on your headset. */
  update(dt) {
    if (!this.on) return; const g = this.g, s = g.sound, h = g.body.head; this.time += dt; rotten.value = g.modes.gory ? 1 : 0.8; /* moss either way, but no blood for anyone with gore off, or in a public server */
    if (g.modes.gory && (this.wet = (this.wet || 0) - dt) < 0) { this.wet = 1.5 + Math.random() * 3; const a = Math.random() * 6.283, r = 1 + Math.random() * 4.5; g.modes.gore.leak([h[0] + Math.cos(a) * r, h[1], h[2] + Math.sin(a) * r]); }
    if ((this.next -= dt) > 0 || !s) return; this.next = 7 + Math.random() * 13; const a = Math.random() * 6.283, r = 3 + Math.random() * 5, at = [h[0] + Math.cos(a) * r, h[1] + Math.random() * 1.5, h[2] + Math.sin(a) * r], pick = Math.floor(Math.random() * 6);
    s.play(['creak', 'whisper', 'scratch', 'bones', 'groan', 'squish'][pick], { at, level: [0.9, 0.7, 0.8, 0.6, 0.45, 0.9][pick], rate: 0.6 + Math.random() * 0.3 });
  }
}
