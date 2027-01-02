// The mod menu's brain: what every mod is, and what it does to the numbers. No graphics here: see modmenu.js.
import { ITEMS, FORMS } from './items.js';
import { BUILD } from './build.js';
import { SHAPES } from './blocks.js';
import { ownerKey, keyRole } from './grip.js';
import { BOARD } from './tricks.js';

const KEYHOLES = [52339961, 1619097789]; // the owner's code and the admins' code, scrambled. This is a toy lock, not real security: anyone who can read this file can work it out.
const scramble = s => { let a = 2166136261; for (const c of 'pearrot:' + s) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619) >>> 0; } return a; };
export const rightCode = s => /^[0-9]{5}$/.test(s) && KEYHOLES.includes(scramble(s));
/** What an admin does not get: banning, and being a monster outside a match. */
export const OWNERS_ONLY = ['own-form', 'own-ban', 'own-banned', 'own-pardon'];

/** values = what you step through with each press; the first one is normal. Actions have no values. */
export const MODS = [
  { id: 'speed', page: 0, name: 'SPEED', values: [1, 1.5, 2, 2.5] },
  { id: 'jump', page: 0, name: 'SUPER JUMP', values: [1, 1.5, 2, 3] },
  { id: 'gravity', page: 0, name: 'GRAVITY', values: ['NORMAL', 'LOW', 'MOON'] },
  { id: 'arms', page: 0, name: 'LONG ARMS', values: [1, 1.5, 2] },
  { id: 'fly', page: 0, name: 'FREE FLY', values: [false, true], tip: 'SQUEEZE TO FLY WHERE YOU POINT' },
  { id: 'ghost', page: 0, name: 'GO THROUGH WALLS', values: [false, true], tip: 'SQUEEZE TO FLY WHERE YOU POINT' },
  { id: 'safe', page: 1, name: "CAN'T BE CAUGHT", values: [false, true] },
  { id: 'unseen', page: 1, name: 'INVISIBLE TO THEM', values: [false, true], monsters: true },
  { id: 'freeze', page: 1, name: 'FREEZE THEM', values: [false, true], monsters: true },
  { id: 'markers', page: 1, name: 'SEE THEM THROUGH WALLS', values: [false, true], tip: 'RED = MONSTER, PURPLE = MIMIC' },
  { id: 'callMonster', page: 1, name: 'CALL THE MONSTER', monsters: true },
  { id: 'callMimic', page: 1, name: 'CALL THE MIMIC', monsters: true },
  { id: 'banish', page: 1, name: 'SEND BOTH AWAY', monsters: true },
  ...['hub:LOBBY', 'low:LOWER LOBBY', 'orchard:ORCHARD', 'circus:CIRCUS', 'pizzeria:PIZZERIA', 'mansion:MANSION', 'forest:FOREST', 'carnival:CARNIVAL', 'caves:CAVES', 'hospital:HOSPITAL', 'harbour:HARBOUR', 'museum:MUSEUM', 'peak:PEAK', 'subway:SUBWAY', 'swamp:SWAMP'].map(s => ({ id: 'go-' + s.split(':')[0], page: 2, name: s.split(':')[1], place: s.split(':')[0] })),
  { id: 'bright', page: 3, name: 'LIGHTS ON', values: [false, true] },
  { id: 'coins', page: 3, name: 'GET 1000 COINS' },
  { id: 'wardrobe', page: 3, name: 'UNLOCK ALL COSMETICS' },
  { id: 'monsters', page: 3, name: 'UNLOCK ALL MONSTERS' },
  ...Object.entries(SHAPES).map(([k, s]) => ({ id: 'build-' + k, page: s.home || 4, name: s.name })),
  { id: 'open-8', page: 4, name: 'FURNITURE ▶' }, { id: 'open-9', page: 4, name: 'WORLD, MONSTERS ▶' }, { id: 'build-clear', page: 4, name: 'CLEAR ALL' },
  ...['light', 'fog', 'gravity', 'kind', 'add', 'clear'].map(k => ({ id: 'world-' + k, page: 9, name: '', sand: true })), // named by sandbox.js
  ...['pick', 'form', 'kick', 'ban', 'banned', 'pardon', 'sounds', 'haunt', 'doll'].map(k => ({ id: 'own-' + k, page: 5, name: '', owner: true })), // named by owner.js
  ...['who', 'where', ...Object.keys(BOARD)].map(k => ({ id: 'snd-' + k, page: 6, name: '', owner: true })), // named by haunt.js
  ...['who', 'ghost', 'goto', 'words', 'steps', 'tap', 'flicker', 'dark', 'pears', 'figure'].map(k => ({ id: 'gst-' + k, page: 7, name: '', owner: true })),
];
export const PAGES = ['MOVE', 'MONSTERS', 'GO TO', 'EXTRAS', 'BUILD', 'OWNER', 'SOUNDBOARD', 'GHOST', 'FURNITURE', 'WORLD'];
const byId = Object.fromEntries(MODS.map(m => [m.id, m]));

export class Mods {
  /** act(id, mod) does the things only the game can do (teleport, call a monster). It returns a message. */
  constructor(save, net, act = () => '') { this.save = save; this.net = net; this.act = act; this.at = {}; this.note = ''; this.open = false; this.page = 0; this.reset(); }
  /** 'owner', 'admin' or '', depending on which code was typed. */
  get role() { return this.unlocked ? keyRole(this.save.data.key) : ''; }
  has(id) { return this.role === 'owner' || !OWNERS_ONLY.includes(id); }
  get unlocked() { return !!this.save.data.mods; }
  /** The sandbox lends everybody the menu, except for the free coins and unlocks. */
  get usable() { return this.unlocked || !!this.free; }
  /** Strangers on the public servers get a fair game: mods only work alone or in private rooms. */
  get allowed() { const n = this.net; return this.usable && !this.match && !(n.state !== 'offline' && n.room && n.room.open); }
  unlock(code) { if (!rightCode(code)) return false; this.save.data.mods = true; this.save.data.key = ownerKey(code); this.save.write(); this.net.prove && this.net.prove(); return true; }
  lock() { if (this.owner) this.owner.drop(); this.reset(); this.open = false; this.save.data.mods = false; this.save.data.key = ''; this.save.write(); this.net.prove && this.net.prove(); }
  reset() { for (const m of MODS) if (m.values) this.at[m.id] = 0; this.note = 'ALL MODS ARE OFF'; }
  /** The value in force right now. */
  get(id) { if (this.spirit && (id === 'fly' || id === 'ghost')) return true; const v = byId[id].values; return v[this.allowed ? this.at[id] : 0]; }
  get active() { return this.allowed ? MODS.filter(m => m.values && this.at[m.id]).length : 0; }
  /** Which pages you can open now. During a match that is only OWNER. */
  get tabs() { return this.match ? (this.unlocked ? [5] : []) : [0, 1, 2, 3, ...(this.free ? [4] : []), ...(this.unlocked ? [5] : [])]; }
  /** SOUNDBOARD and GHOST open from the OWNER page. */
  get pages() { return [...this.tabs, ...(this.unlocked && !this.match ? [6, 7] : []), ...(this.free && !this.match ? [8, 9] : [])]; }
  toggleMenu() { if (!this.usable || !this.tabs.length) return false; this.open = !this.open; this.note = ''; return this.open; }

  press(id) {
    const m = byId[id]; this.note = ''; if (!m || !this.usable) return; if (m.owner) { if (this.unlocked && this.owner && this.has(id)) this.note = this.owner.press(id) || ''; return; } if (!this.allowed) { this.note = 'OFF IN PUBLIC SERVERS'; return; } if (id.startsWith('open-')) { this.page = +id[5]; return; } if (m.sand) { this.note = (this.sand && this.sand.press(id)) || ''; return; } if (m.page === 3 && !m.values && !this.unlocked) { this.note = 'THAT ONE NEEDS THE SECRET CODE'; return; }
    if (m.values) { this.at[id] = (this.at[id] + 1) % m.values.length; this.note = (this.at[id] && m.tip) || ''; if (m.monsters && this.at[id]) this.note = this.act('check', m) || this.note; return; }
    if (id === 'coins') { this.save.earn(1000, 'MODS'); this.save.write(); this.note = `YOU HAVE ${this.save.data.coins}`; return; }
    if (id === 'wardrobe') { const d = this.save.data; d.owned = [...new Set([...d.owned, ...ITEMS.map(i => i.id)])]; this.save.write(); this.note = 'EVERYTHING IN THE SHOP IS YOURS'; return; }
    if (id === 'monsters') { const d = this.save.data; d.owned = [...new Set([...d.owned, ...FORMS.filter(f => f.price).map(f => f.id)])]; this.save.write(); this.note = 'PICK ONE IN THE SHOP: MONSTER TAB'; return; }
    this.note = this.act(id, m) || '';
  }
  label(m) { if (m.sand) return this.sand ? this.sand.label(m.id) : ''; if (m.owner) return this.owner ? this.owner.label(m.id) : ''; if (!m.values) return m.name; const v = m.values[this.at[m.id]]; return `${m.name}: ${v === true ? 'ON' : v === false ? 'OFF' : typeof v === 'number' ? v + 'X' : v}`; }
  isOn(m) { if (m.sand) return !!this.sand && this.sand.lit(m.id); if (m.owner) return !!this.owner && this.owner.lit(m.id); return !!m.values && this.at[m.id] > 0; }

  /** Puts the movement mods into the player's body. base = { move, fly, speed } from settings.js. */
  tune(body, base) {
    const sp = this.get('speed'), j = this.get('jump'), g = (this.free && this.sand && this.sand.gravity) || this.get('gravity'), o = this.save.data.settings, pace = 1 + (o.pace - 5) * 0.07, flap = 1 + (o.flap - 5) * 0.09, key = [pace, flap, sp, j, g, this.get('arms'), this.get('fly'), this.get('ghost'), this.form, this.match].join(); if (key === this.tuned) return; this.tuned = key;
    const s = body.s, f = body.flight.s, b = base.speed * sp * pace; body.boost = b; s.jumpMultiplier = base.move.jumpMultiplier * j; s.maxJumpSpeed = base.move.maxJumpSpeed * j; s.gravity = base.move.gravity * (g === 'LOW' ? 0.5 : g === 'MOON' ? 0.2 : 1);
    f.glideSpeed = base.fly.glideSpeed * b; f.maxClimb = base.fly.maxClimb * b; f.flapLift = base.fly.flapLift * b * flap; body.arms = this.get('arms'); body.ghost = this.get('ghost'); body.float = body.ghost || this.get('fly'); body.thrust = 13 * sp; body.topSpeed = 6 * sp;
    body.tallArms = !!this.form; if (this.form) { const q = BUILD[this.form]; body.arms = q.arms; body.boost = q.pace; s.maxJumpSpeed = base.move.maxJumpSpeed / q.pace; } // long arms already carry a monster further
  }
}
