// Your save: name, colour, coins, cosmetics, settings and records. It is kept by the browser on
// this headset, so it is still there next time you play. It is not an online account.
import { clamp } from './math.js';
import { isOwnerKey } from './grip.js';
import { ITEMS, FORMS, SLOTS, byId as clothes } from './items.js';
import { cleanQuests, count, listOf, BONUS } from './quests.js';
import { cleanWhich } from './kinds.js';

const byId = { ...clothes, ...Object.fromEntries(FORMS.map(f => [f.id, f])) };
export const cleanForm = f => (FORMS.some(q => q.id === f) ? f : 'hunter');
const KEY = 'pearrot-save-1', DAY = 86400000;
const BLOCKED = ['FUCK', 'SHIT', 'CUNT', 'NIGG', 'FAGG', 'RAPE', 'NAZI', 'HITLER', 'PORN', 'PENIS', 'DICK', 'SLUT', 'WHORE', 'BITCH', 'RETARD', 'KKK'];
const plain = s => s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S').replace(/7/g, 'T');
/** Names are seen by strangers in public rooms: capital letters and numbers only, nothing nasty. */
export function cleanName(raw) { const n = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12), p = plain(n); return !n || BLOCKED.some(w => p.includes(w)) ? null : n; }
export const cleanColour = c => (Array.isArray(c) && c.length === 3 ? c.map(v => clamp(Math.round(+v) || 0, 0, 9)) : [4, 6, 2]);
export function cleanWear(w) { const out = {}; for (const s of SLOTS) { const i = w && byId[w[s]]; if (i && i.slot === s) out[s] = i.id; } if (!out.head) out.head = 'leaf'; return out; }
export const PRICES_OK = ITEMS.every(i => i.price >= 0);

const madeUp = () => Array.from({ length: 16 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
const fresh = () => ({ name: 'PEAR' + (1000 + Math.floor(Math.random() * 9000)), colour: [4, 6, 2], coins: 200, owned: ['leaf'], worn: { head: 'leaf' }, form: 'hunter', day: 0, quests: null, mods: false, key: '', device: madeUp(), bans: [], settings: { turn: 'snap', turnAmount: 4, volume: 8, jumpscare: true, narrow: true, level: 'normal', which: 'random', graphics: 'high', fitted: 0, voice: 0, gore: true }, stats: { escapes: 0, caught: 0, hits: 0, metres: 0 } });

export class Save {
  constructor(store = globalThis.localStorage) { this.store = store; this.working = true; this.data = this.load(); this.write(); this.dirty = false; this.wait = 0; this.news = []; this.fresh = []; this.finished = []; this.daily(); }
  load() {
    const d = fresh(); try { const raw = JSON.parse(this.store.getItem(KEY)); if (!raw) return d; // every field is checked, so a damaged save can never break the game
      d.name = cleanName(raw.name) || d.name; d.colour = cleanColour(raw.colour); d.coins = clamp(Math.floor(+raw.coins) || 0, 0, 1e7); d.owned = ['leaf', ...new Set((raw.owned || []).filter(i => byId[i] && i !== 'leaf'))]; const w = cleanWear(raw.worn); d.worn = {}; for (const s in w) if (d.owned.includes(w[s])) d.worn[s] = w[s]; if (!d.worn.head) d.worn.head = 'leaf'; d.day = +raw.day || 0; d.quests = raw.quests && typeof raw.quests === 'object' ? raw.quests : null; d.key = isOwnerKey(raw.key) ? raw.key : ''; d.mods = raw.mods === true && !!d.key; /* older saves: type the code once more */ if (/^[a-z0-9]{16}$/.test(raw.device)) d.device = raw.device; d.bans = (Array.isArray(raw.bans) ? raw.bans : []).filter(b => b && /^[a-z0-9]{16}$/.test(b.d)).slice(0, 60).map(b => ({ d: b.d, n: cleanName(b.n) || 'PEAR' })); d.form = cleanForm(raw.form); if (d.form !== 'hunter' && !d.owned.includes(d.form)) d.form = 'hunter';
      for (const k in d.settings) if (raw.settings && typeof raw.settings[k] === typeof d.settings[k]) d.settings[k] = raw.settings[k]; for (const k in d.stats) d.stats[k] = Math.max(0, +(raw.stats || {})[k] || 0); if (!['low', 'medium', 'high', 'ultra'].includes(d.settings.graphics)) d.settings.graphics = 'high'; d.settings.which = cleanWhich(d.settings.which); d.settings.volume = clamp(d.settings.volume, 0, 9); d.settings.voice = clamp(d.settings.voice | 0, 0, 2); d.settings.turnAmount = clamp(d.settings.turnAmount, 1, 9); } catch (e) { /* no save yet, or unreadable: start fresh */ } return d;
  }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.data)); this.working = true; } catch (e) { this.working = false; } this.dirty = false; this.wait = 0; }
  /** Saves small changes every few seconds; important ones are written at once. */
  update(dt) { if (this.dirty && (this.wait += dt) > 5) this.write(); }

  earn(n, why) { this.data.coins = Math.min(this.data.coins + n, 1e7); this.news.push({ n, why }); this.fresh.push({ n, why }); this.dirty = true; }
  /** A present the first time you play each day. */
  daily(now = Date.now()) { const today = Math.floor(now / DAY); this.data.quests = cleanQuests(this.data.quests, today); if (today > this.data.day) { this.data.day = today; this.earn(100, 'DAILY GIFT'); this.write(); return true; } return false; }
  /** Today's quests: see quests.js. */
  get quests() { return listOf(this.data.quests); }
  /** Something a quest might be counting has happened. Finished quests pay at once and are listed in this.finished. */
  quest(on, n = 1, what = '') { const q = this.data.quests, before = this.quests.filter(x => x.done).length, done = count(q, on, n, what); this.dirty = true; if (!done.length) return; for (const d of done) { this.earn(d.pay, 'QUEST DONE'); this.finished.push(d); } if (before + done.length === this.quests.length) { this.earn(BONUS, 'ALL QUESTS DONE'); this.finished.push({ text: 'ALL OF TODAYS QUESTS', pay: BONUS, all: true }); } this.write(); }
  owns(id) { return id === 'hunter' || this.data.owned.includes(id); }
  buy(id) { const i = byId[id]; if (!i || this.owns(id)) return 'owned'; if (this.data.coins < i.price) return 'poor'; this.data.coins -= i.price; this.data.owned.push(id); if (i.slot === 'form') this.data.form = id; else this.data.worn[i.slot] = id; this.write(); return 'bought'; }
  wear(id) { const i = byId[id]; if (!i || !this.owns(id)) return false; if (i.slot === 'form') { this.data.form = id; this.write(); return true; } if (this.data.worn[i.slot] === id) { if (i.slot === 'head' && id === 'leaf') return true; delete this.data.worn[i.slot]; if (i.slot === 'head') this.data.worn.head = 'leaf'; } else this.data.worn[i.slot] = id; this.write(); return true; }
  set(key, value) { this.data.settings[key] = value; this.write(); }
  ban(b) { const l = this.data.bans.filter(q => q.d !== b.d); l.unshift({ d: b.d, n: b.n }); this.data.bans = l.slice(0, 60); this.write(); }
  pardon(d) { this.data.bans = this.data.bans.filter(q => q.d !== d); this.write(); }
  rename(raw) { const n = cleanName(raw); if (!n) return false; this.data.name = n; this.write(); return true; }
  paint(c) { this.data.colour = cleanColour(c); this.write(); }
  /** What other players need to know to draw you. */
  get look() { return { n: this.data.name, c: [...this.data.colour], w: { ...this.data.worn }, f: this.data.form }; }
}
export const cleanLook = l => ({ n: cleanName(l && l.n) || 'PEAR', c: cleanColour(l && l.c), w: cleanWear(l && l.w), f: cleanForm(l && l.f) });
