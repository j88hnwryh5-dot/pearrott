// Your save: name, colour, coins, cosmetics, settings and records. It is kept by the browser on
// this headset, so it is still there next time you play.
import { clamp } from './math.js';
import { keyRole } from './grip.js';
import { ITEMS, FORMS, SLOTS, inSeason, byId as clothes } from './items.js';
import { cleanQuests, cleanWeekly, count, countWeek, listOf, weekOf, BONUS, WEEK_BONUS } from './quests.js';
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
const fresh = () => ({ name: 'PEAR' + (1000 + Math.floor(Math.random() * 9000)), colour: [4, 6, 2], coins: 200, owned: ['leaf'], worn: { head: 'leaf' }, form: 'hunter', day: 0, quests: null, weekly: null, mods: false, key: '', device: madeUp(), bans: [], settings: { turn: 'snap', turnAmount: 4, volume: 8, jumpscare: true, narrow: true, level: 'normal', which: 'random', graphics: 'high', fitted: 0, voice: 0, gore: true, music: 6, headLamp: false, effects: 8, voices: 8, pace: 5, flap: 5, lefty: false, far: 2, bits: true, cuts: true, menu: 2, words: true, bigText: false, tags: true, touch: true, mode: 0 }, stats: { escapes: 0, caught: 0, hits: 0, metres: 0, rounds: 0, wins: 0, minutes: 0, quests: 0, rides: 0 } });

export class Save {
  constructor(store = globalThis.localStorage) { this.store = store; this.working = true; this.data = this.load(); this.write(); this.dirty = false; this.wait = 0; this.news = []; this.fresh = []; this.finished = []; this.daily(); }
  load() { let raw = null; try { raw = JSON.parse(this.store.getItem(KEY)); } catch (e) { /* unreadable: start fresh */ } return this.parse(raw); }
  parse(raw) {
    const d = fresh(); try { if (!raw) return d; // every field is checked, so a damaged save can never break the game
      d.name = cleanName(raw.name) || d.name; d.colour = cleanColour(raw.colour); d.coins = raw.coins === undefined ? d.coins : clamp(Math.floor(+raw.coins) || 0, 0, 1e7); d.owned = ['leaf', ...new Set((raw.owned || []).filter(i => byId[i] && i !== 'leaf'))]; const w = cleanWear(raw.worn); d.worn = {}; for (const s in w) if (d.owned.includes(w[s])) d.worn[s] = w[s]; if (!d.worn.head) d.worn.head = 'leaf'; d.day = +raw.day || 0; d.quests = raw.quests && typeof raw.quests === 'object' ? raw.quests : null; d.weekly = raw.weekly && typeof raw.weekly === 'object' ? raw.weekly : null; d.key = keyRole(raw.key) ? raw.key : ''; d.mods = raw.mods === true && !!d.key; /* an old code no longer counts */ if (/^[a-z0-9]{16}$/.test(raw.device)) d.device = raw.device; d.bans = (Array.isArray(raw.bans) ? raw.bans : []).filter(b => b && /^[a-z0-9]{16}$/.test(b.d)).slice(0, 60).map(b => ({ d: b.d, n: cleanName(b.n) || 'PEAR' })); d.form = cleanForm(raw.form); if (d.form !== 'hunter' && !d.owned.includes(d.form)) d.form = 'hunter';
      for (const k in d.settings) if (raw.settings && typeof raw.settings[k] === typeof d.settings[k]) d.settings[k] = raw.settings[k]; for (const k in d.stats) d.stats[k] = Math.max(0, +(raw.stats || {})[k] || 0); if (!['low', 'medium', 'high', 'ultra'].includes(d.settings.graphics)) d.settings.graphics = 'high'; d.settings.which = cleanWhich(d.settings.which); for (const [k, lo, hi] of [['volume', 0, 9], ['music', 0, 9], ['effects', 0, 9], ['voices', 0, 9], ['pace', 1, 9], ['flap', 1, 9], ['far', 1, 3], ['menu', 1, 3], ['mode', 0, 9]]) d.settings[k] = clamp(Math.round(d.settings[k]), lo, hi); d.settings.voice = clamp(d.settings.voice | 0, 0, 2); d.settings.turnAmount = clamp(d.settings.turnAmount, 1, 9); } catch (e) { /* no save yet, or unreadable: start fresh */ } return d;
  }
  write() { try { this.store.setItem(KEY, JSON.stringify(this.data)); this.working = true; } catch (e) { this.working = false; } this.dirty = false; this.wait = 0; }
  /** Saves small changes every few seconds; important ones are written at once. */
  update(dt) { if (this.dirty && (this.wait += dt) > 5) this.write(); }

  earn(n, why) { this.data.coins = Math.min(this.data.coins + n, 1e7); this.news.push({ n, why }); this.fresh.push({ n, why }); this.dirty = true; }
  /** A present the first time you play each day. */
  daily(now = Date.now()) { const today = Math.floor(now / DAY), week = Math.floor((today + 3) / 7); this.settle(today, week); this.data.quests = cleanQuests(this.data.quests, today); this.data.weekly = cleanWeekly(this.data.weekly, week); if (today > this.data.day) { this.data.day = today; this.earn(100, 'DAILY GIFT'); this.write(); return true; } return false; }
  /** Anything finished but not collected before the day or week ran out is paid, so nothing is ever lost. */
  settle(today, week) { for (const [q, now, list] of [[this.data.quests, today, listOf], [this.data.weekly, week, weekOf]]) if (q && Number.isInteger(q.day) && q.day < now) { let n = 0; try { for (const x of list(q)) if (x.done && !x.got) n += x.pay; } catch (e) { /* an older save */ } if (n) this.earn(n, 'QUESTS'); } }
  /** Today's and this week's quests: see quests.js. */
  get quests() { return listOf(this.data.quests); }
  get weekly() { return weekOf(this.data.weekly); }
  /** Something a quest might be counting has happened. Finished quests are listed in this.finished and wait to be collected. */
  quest(on, n = 1, what = '') {
    const done = [...count(this.data.quests, on, n, what), ...countWeek(this.data.weekly, on, n, what)]; this.dirty = true; if (!done.length) return; for (const d of done) { this.data.stats.quests++; this.finished.push(d); if (!d.week) for (const w of countWeek(this.data.weekly, 'daily')) this.finished.push(w); } this.write();
  }
  /** Collects a finished quest. week = from the weekly list. Returns what it paid, or 0. Each one pays once. */
  claim(i, week = false) { const q = week ? this.data.weekly : this.data.quests, list = week ? this.weekly : this.quests, x = list[i]; if (!x || !x.done || x.got) return 0; q.got[i] = 1; let pay = x.pay; this.earn(x.pay, 'QUEST'); if (q.got.filter(Boolean).length === list.length) { const more = week ? WEEK_BONUS : BONUS; this.earn(more, 'ALL DONE'); pay += more; } this.write(); return pay; }
  get waiting() { return [...this.quests, ...this.weekly].filter(x => x.done && !x.got).length; }
  owns(id) { return id === 'hunter' || this.data.owned.includes(id); }
  buy(id) { const i = byId[id]; if (!i || this.owns(id)) return 'owned'; if (!inSeason(i)) return 'season'; if (this.data.coins < i.price) return 'poor'; this.data.coins -= i.price; this.data.owned.push(id); if (i.slot === 'form') this.data.form = id; else this.data.worn[i.slot] = id; this.write(); return 'bought'; }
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
