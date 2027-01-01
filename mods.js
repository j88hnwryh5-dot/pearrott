// The mod menu's brain: what every mod is, and what it does to the numbers. No graphics here: see modmenu.js.
import { ITEMS } from './items.js';

const KEYHOLE = 1386595587; // the secret code, scrambled. This is a toy lock, not real security: anyone who can read this file can work it out.
const scramble = s => { let a = 2166136261; for (const c of 'pearrot:' + s) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619) >>> 0; } return a; };
export const rightCode = s => /^[0-9]{5}$/.test(s) && scramble(s) === KEYHOLE;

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
  ...['hub:LOBBY', 'orchard:ORCHARD', 'circus:CIRCUS', 'pizzeria:PIZZERIA', 'mansion:MANSION', 'forest:FOREST', 'carnival:CARNIVAL', 'caves:CAVES'].map(s => ({ id: 'go-' + s.split(':')[0], page: 2, name: s.split(':')[1], place: s.split(':')[0] })),
  { id: 'bright', page: 3, name: 'LIGHTS ON', values: [false, true] },
  { id: 'coins', page: 3, name: 'GET 1000 COINS' },
  { id: 'wardrobe', page: 3, name: 'UNLOCK ALL COSMETICS' },
];
export const PAGES = ['MOVE', 'MONSTERS', 'GO TO', 'EXTRAS'];
const byId = Object.fromEntries(MODS.map(m => [m.id, m]));

export class Mods {
  /** act(id, mod) does the things only the game can do (teleport, call a monster). It returns a message. */
  constructor(save, net, act = () => '') { this.save = save; this.net = net; this.act = act; this.at = {}; this.note = ''; this.open = false; this.page = 0; this.reset(); }
  get unlocked() { return !!this.save.data.mods; }
  /** Strangers on the public servers get a fair game: mods only work alone or in private rooms. */
  get allowed() { const n = this.net; return this.unlocked && !(n.state !== 'offline' && n.room && n.room.open); }
  unlock(code) { if (!rightCode(code)) return false; this.save.data.mods = true; this.save.write(); return true; }
  lock() { this.reset(); this.open = false; this.save.data.mods = false; this.save.write(); }
  reset() { for (const m of MODS) if (m.values) this.at[m.id] = 0; this.note = 'ALL MODS ARE OFF'; }
  /** The value in force right now. */
  get(id) { const v = byId[id].values; return v[this.allowed ? this.at[id] : 0]; }
  get active() { return this.allowed ? MODS.filter(m => m.values && this.at[m.id]).length : 0; }
  toggleMenu() { if (!this.unlocked) return false; this.open = !this.open; this.note = ''; return this.open; }

  press(id) {
    const m = byId[id]; this.note = ''; if (!m || !this.unlocked) return; if (!this.allowed) { this.note = 'OFF IN PUBLIC SERVERS'; return; }
    if (m.values) { this.at[id] = (this.at[id] + 1) % m.values.length; this.note = (this.at[id] && m.tip) || ''; if (m.monsters && this.at[id]) this.note = this.act('check', m) || this.note; return; }
    if (id === 'coins') { this.save.earn(1000, 'MODS'); this.save.write(); this.note = `YOU HAVE ${this.save.data.coins}`; return; }
    if (id === 'wardrobe') { const d = this.save.data; d.owned = [...new Set([...d.owned, ...ITEMS.map(i => i.id)])]; this.save.write(); this.note = 'EVERYTHING IN THE SHOP IS YOURS'; return; }
    this.note = this.act(id, m) || '';
  }
  label(m) { if (!m.values) return m.name; const v = m.values[this.at[m.id]]; return `${m.name}: ${v === true ? 'ON' : v === false ? 'OFF' : typeof v === 'number' ? v + 'X' : v}`; }
  isOn(m) { return !!m.values && this.at[m.id] > 0; }

  /** Puts the movement mods into the player's body. base = { move, fly, speed } from settings.js. */
  tune(body, base) {
    const sp = this.get('speed'), j = this.get('jump'), g = this.get('gravity'), key = [sp, j, g, this.get('arms'), this.get('fly'), this.get('ghost')].join(); if (key === this.tuned) return; this.tuned = key;
    const s = body.s, f = body.flight.s, b = base.speed * sp; body.boost = b; s.jumpMultiplier = base.move.jumpMultiplier * j; s.maxJumpSpeed = base.move.maxJumpSpeed * j; s.gravity = base.move.gravity * (g === 'LOW' ? 0.5 : g === 'MOON' ? 0.2 : 1);
    f.glideSpeed = base.fly.glideSpeed * b; f.maxClimb = base.fly.maxClimb * b; f.flapLift = base.fly.flapLift * b; body.arms = this.get('arms'); body.ghost = this.get('ghost'); body.float = body.ghost || this.get('fly'); body.thrust = 13 * sp; body.topSpeed = 6 * sp;
  }
}
