// The lobby computer's brain: pages, typing and what each key does. No graphics: see board.js.
import { cleanCode } from './net.js';
import { MODES, MODE_NAMES, RULES } from './match.js';
import { VOICE } from './voice.js';
import { lean } from './lean.js';
import { FORM_NAMES } from './items.js';
import { WHICH, KIND } from './kinds.js';
import { BONUS } from './quests.js';

export const KEYS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const PAGES = ['ROOM', 'PUBLIC', 'GAME', 'QUESTS', 'VOICE', 'NAME', 'COLOUR', 'TURNING', 'MONSTERS', 'SOUND', 'COMFORT', 'GRAPHICS', 'PLAYERS', 'MODS'], LEVELS = ['easy', 'normal', 'hard', 'nightmare'], HUNTERS = WHICH, SHOWN = { random: 'A SURPRISE', mimic: 'THE MIMIC', none: 'NOTHING', ...Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v.name])) };
const after = (list, v) => list[(list.indexOf(v) + 1) % list.length], yes = v => (v ? 'ON' : 'OFF');

export class Computer {
  mods = null; // see mods.js
  secret = '';
  modes = null; // see modes.js
  voice = null; // see voice.js
  /** changed(what) is called when something other parts of the game care about has changed. */
  constructor(save, net, changed = () => {}) { this.save = save; this.net = net; this.changed = changed; this.page = 0; this.code = ''; this.name = save.data.name; this.pick = 0; this.channel = 0; this.note = ''; }
  get title() { return PAGES[this.page]; }

  /** k = a letter, a number, or UP, DOWN, DEL, ENTER, OPT1, OPT2, OPT3. */
  key(k) {
    const s = this.save, d = s.data, o = d.settings, n = this.net, p = this.title, digit = /^[0-9]$/.test(k) ? +k : -1, typed = k.length === 1; this.note = '';
    if (k === 'UP' || k === 'DOWN') { this.page = (this.page + (k === 'UP' ? PAGES.length - 1 : 1)) % PAGES.length; if (this.title === 'PUBLIC') n.scan(); if (this.title === 'NAME') this.name = d.name; this.pick = 0; this.secret = ''; return; }
    if (p === 'ROOM') { if (typed) this.code = cleanCode(this.code + k); if (k === 'DEL') this.code = this.code.slice(0, -1); if (k === 'ENTER') n.join(this.code); if (k === 'OPT1') { n.create(this.code); this.code = ''; } if (k === 'OPT2') n.public(); if (k === 'OPT3') n.leave(); }
    if (p === 'PUBLIC') { if (digit > 0 && digit < 9) n.public(digit); if (k === 'OPT1' || k === 'ENTER') n.public(); if (k === 'OPT2') n.scan(); if (k === 'OPT3') n.leave(); }
    if (p === 'NAME') { if (typed && this.name.length < 12) this.name += k; if (k === 'DEL') this.name = this.name.slice(0, -1); if (k === 'ENTER') { if (s.rename(this.name)) { this.note = 'SAVED'; this.changed('look'); } else this.note = 'PLEASE PICK ANOTHER NAME'; } }
    if (p === 'COLOUR') { if (k.startsWith('OPT')) this.channel = +k[3] - 1; if (digit >= 0) { const c = [...d.colour]; c[this.channel] = digit; s.paint(c); this.channel = (this.channel + 1) % 3; this.changed('look'); } }
    if (p === 'TURNING') { if (k === 'OPT1') s.set('turn', 'snap'); if (k === 'OPT2') s.set('turn', 'smooth'); if (k === 'OPT3') s.set('turn', 'off'); if (digit > 0) s.set('turnAmount', digit); this.changed('turn'); }
    if (p === 'MONSTERS') { if (n.online && !n.host) this.note = 'ONLY THE HOST CAN CHANGE THESE'; else { if (k === 'OPT1') s.set('level', after(LEVELS, o.level)); if (k === 'OPT2') s.set('which', after(HUNTERS, o.which)); this.changed('rules'); } }
    if (p === 'SOUND' && digit >= 0) { s.set('volume', digit); this.changed('sound'); }
    if (p === 'COMFORT') { if (k === 'OPT1') s.set('jumpscare', !o.jumpscare); if (k === 'OPT2') s.set('narrow', !o.narrow); if (k === 'OPT3') s.set('gore', !o.gore); this.changed('comfort'); }
    if (p === 'MODS' && this.mods) { const m = this.mods; if (m.unlocked) { if (k === 'OPT1') m.toggleMenu(); if (k === 'OPT2') { m.reset(); this.note = 'ALL MODS ARE OFF'; } if (k === 'OPT3') { m.lock(); this.note = 'LOCKED AGAIN'; } } else { if (digit >= 0 && this.secret.length < 5) this.secret += k; if (k === 'DEL') this.secret = this.secret.slice(0, -1); if (k === 'ENTER') { this.note = m.unlock(this.secret) ? 'MOD MENU UNLOCKED!' : 'WRONG CODE'; this.secret = ''; } } }
    if (p === 'GAME' && this.modes) { const g = this.modes; if (k === 'OPT1') g.pick = (g.pick + 1) % MODES.length; if (k === 'OPT2') g.zone = (g.zone + 1) % g.g.world.zones.length; if (k === 'OPT3' || k === 'ENTER') this.note = g.begin(); }
    if (p === 'VOICE' && this.voice) { const m = k === 'OPT1' ? 0 : k === 'OPT2' ? 1 : k === 'OPT3' ? 2 : -1; if (m >= 0) { if (m && s.data.settings.voice === m && /VR/.test(this.voice.status)) this.changed('allowMic'); s.set('voice', m); this.voice.set(m); } }
    if (p === 'GRAPHICS') { const pick = ['low', 'medium', 'high', 'ultra'][digit - 1]; if (pick) { s.set('graphics', pick); this.changed('graphics'); this.note = (pick === 'low') !== lean.on ? 'CLOSE THE PAGE AND OPEN IT AGAIN TO FINISH' : 'SHARPNESS CHANGES NEXT TIME YOU ENTER VR'; } }
    if (p === 'PLAYERS') { const list = [...n.players.values()]; if (digit > 0 && list[digit - 1]) { const id = list[digit - 1].id; n.hidden.has(id) ? n.hidden.delete(id) : n.hidden.add(id); } }
  }

  /** The words on the screen: { pages, page, lines, foot }. */
  screen() {
    const d = this.save.data, o = d.settings, n = this.net, p = this.title, L = [], r = this.rules || o, where = n.online ? `IN ROOM: ${n.room.name}` : 'NOT IN A ROOM';
    if (p === 'ROOM') L.push(where, n.online ? `PLAYERS: ${n.count} OF 8${n.host ? '   YOU ARE HOST' : ''}` : n.status, n.online ? `${n.count < 2 ? 'NOBODY ELSE YET.  ' : ''}${n.relayed ? 'USING THE SERVER' : 'DIRECT CONNECTION'}` : '', `CODE: ${this.code}_`, '', 'ENTER   JOIN THIS CODE', 'OPTION 1  MAKE PRIVATE ROOM', 'OPTION 2  JOIN A PUBLIC ROOM', 'OPTION 3  LEAVE ROOM');
    if (p === 'PUBLIC') { L.push(where, n.online ? '' : n.status); const c = n.counts || []; for (let i = 0; i < 4; i++) L.push([0, 4].map(j => { const v = c[i + j]; return `${i + j + 1}: ${v == null ? (n.scanning ? '...' : '-  ') : v + '/8'}`.padEnd(11); }).join(' ')); L.push('NUMBER    JOIN THAT SERVER', 'OPTION 1  FIRST WITH SPACE', 'OPTION 2  CHECK AGAIN'); }
    if (p === 'QUESTS') { const q = this.save.quests; for (const x of q) L.push(x.text, x.done ? `   DONE   +${x.pay}` : `   ${x.now} OF ${x.n}   PAYS ${x.pay}`); L.push('', q.every(x => x.done) ? 'ALL DONE! NEW ONES TOMORROW' : `DO ALL THREE FOR ${BONUS} MORE`); }
    if (p === 'NAME') L.push('YOUR NAME', '', `${this.name}_`, '', 'TYPE, THEN PRESS ENTER', 'OTHER PLAYERS SEE THIS.', "DON'T USE YOUR REAL NAME.");
    if (p === 'COLOUR') L.push('YOUR COLOUR', '', ...['RED', 'GREEN', 'BLUE'].map((c, i) => `${this.channel === i ? '>' : ' '} ${c.padEnd(6)} ${d.colour[i]}`), '', 'PRESS A NUMBER, 0 TO 9', 'OPTIONS 1-3 PICK THE ROW');
    if (p === 'TURNING') L.push(`TURNING: ${o.turn.toUpperCase()}`, `AMOUNT: ${o.turnAmount}`, '', 'OPTION 1  SNAP', 'OPTION 2  SMOOTH', 'OPTION 3  OFF', 'NUMBER    AMOUNT, 1 TO 9');
    if (p === 'MONSTERS') L.push(`DIFFICULTY: ${r.level.toUpperCase()}`, `IN THE MAPS: ${SHOWN[r.which] || SHOWN.random}`, '', 'OPTION 1  CHANGE DIFFICULTY', 'OPTION 2  CHANGE WHAT HUNTS YOU', r.which === 'random' ? 'EVERY MAP GETS A DIFFERENT ONE' : '', n.online && !n.host ? 'THE HOST CHOOSES THESE' : n.online ? 'YOU CHOOSE FOR THE ROOM' : '');
    if (p === 'SOUND') L.push(`VOLUME: ${o.volume}`, '', '#'.repeat(o.volume) + '-'.repeat(9 - o.volume), '', 'PRESS A NUMBER, 0 TO 9');
    if (p === 'COMFORT') L.push(`JUMPSCARES: ${yes(o.jumpscare)}`, `NARROW VIEW WHEN SAFE: ${yes(o.narrow)}`, `GORE: ${yes(o.gore)}`, '', 'OPTION 1  JUMPSCARES', 'OPTION 2  NARROW VIEW', 'OPTION 3  GORE', '', 'PUBLIC SERVERS NEVER SHOW GORE,', 'ONLY FEATHERS');
    if (p === 'GAME' && this.modes) { const g = this.modes, m = MODES[g.pick], on = g.v.p !== 'idle'; L.push(on ? `NOW PLAYING: ${g.title}` : 'PLAYING REGULAR', '', `GAME: ${MODE_NAMES[m]}`, m === 'sandbox' ? 'BUILD, FLY AND MESS ABOUT' : `MAP: ${g.g.world.zones[g.zone].name.toUpperCase()}`, `NEEDS ${RULES.needed[m]}+ PLAYERS. HERE NOW: ${n.count}`, `YOUR MONSTER: ${FORM_NAMES[d.form]}`, '', g.boss ? 'OPTION 1  CHANGE GAME' : 'THE HOST STARTS THE GAMES', g.boss ? 'OPTION 2  CHANGE MAP' : '', g.boss ? `OPTION 3  ${on ? 'BACK TO REGULAR' : 'START'}` : ''); }
    if (p === 'VOICE' && this.voice) { const v = this.voice; L.push(`VOICE CHAT: ${VOICE[v.mode]}`, v.status === 'ON' ? 'MIC: ' + '#'.repeat(Math.min(Math.round(v.quick * 90), 20)) : /VR/.test(v.status) ? 'THE HEADSET HAS TO ASK YOU FIRST.\nPRESS THE SAME OPTION AGAIN: THE GAME\nLEAVES VR. PULL THE TRIGGER, CHOOSE ALLOW' : v.status, this.net.online ? `OTHERS WITH VOICE ON: ${[...this.net.players.values()].filter(p => p.mic && p.mic.m > 0).length}` : '', 'OPTION 1  OFF', 'OPTION 2  PEOPLE NEAR YOU', 'OPTION 3  WHOLE ROOM', '', 'HIDE SOMEONE ON THE PLAYERS PAGE', 'TO STOP HEARING THEM. NEVER SHARE', 'YOUR REAL NAME OR WHERE YOU LIVE.'); }
    if (p === 'GRAPHICS') L.push(`GRAPHICS: ${o.graphics.toUpperCase()}`, this.slowed ? 'SOME DETAIL IS OFF TO STAY SMOOTH' : '', '1  LOW     BEST FOR QUEST 2', '2  MEDIUM', '3  HIGH', '4  ULTRA   MAY STUTTER', '', 'IF IT STUTTERS OR MAKES YOU', 'FEEL SICK, PICK A LOWER ONE');
    if (p === 'PLAYERS') { L.push(where, `1ST: YOU, ${d.name}`); [...n.players.values()].forEach((q, i) => L.push(`${i + 1}: ${q.look.n}${q.id === n.hostId ? ' (HOST)' : ''}${n.isOwner && n.isOwner(q.id) ? ' (OWNER)' : ''}${n.hidden.has(q.id) ? '  HIDDEN' : ''}`)); L.push(n.players.size ? 'NUMBER  HIDE OR SHOW A PLAYER' : 'NOBODY ELSE IS HERE'); }
    if (p === 'MODS' && this.mods) { const m = this.mods; if (!m.unlocked) L.push('LOCKED', '', `CODE: ${this.secret.padEnd(5, '_')}`, '', 'TYPE THE SECRET CODE,', 'THEN PRESS ENTER'); else L.push(m.allowed ? `UNLOCKED. MODS ON: ${m.active}` : 'OFF IN PUBLIC SERVERS', `MENU: ${m.open ? 'OPEN, ON YOUR LEFT WING' : 'CLOSED'}`, '', 'Y BUTTON  OPEN OR CLOSE IT', 'OPTION 1  OPEN OR CLOSE IT', 'OPTION 2  ALL MODS OFF', 'OPTION 3  LOCK IT AGAIN', '', 'PRESS IT WITH YOUR RIGHT WING'); }
    return { pages: PAGES, page: this.page, lines: L, foot: this.note || (this.save.working ? '' : 'THIS BROWSER IS NOT SAVING. LEAVE PRIVATE MODE.'), coins: d.coins };
  }
}
