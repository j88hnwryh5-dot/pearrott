// The lobby computer's brain: pages, typing and what each key does. No graphics: see board.js.
import { cleanCode } from './net.js';
import { MODES, MODE_NAMES, RULES } from './match.js';
import { VOICE } from './voice.js';
import { lean } from './lean.js';
import { FORM_NAMES } from './items.js';
import { WHICH, KIND } from './kinds.js';
import { BONUS, WEEK_BONUS } from './quests.js';
import { ITEMS } from './items.js';

export const KEYS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const PAGES = ['ROOM', 'PUBLIC', 'GAME', 'QUESTS', 'PROFILE', 'NAME', 'COLOUR', 'VOICE', 'PLAYERS', 'TURNING', 'CONTROLS', 'COMFORT', 'VIEW', 'SOUND', 'MONSTERS', 'GRAPHICS', 'MODS'], LEVELS = ['easy', 'normal', 'hard', 'nightmare'], HUNTERS = WHICH, SHOWN = { random: 'A SURPRISE', mimic: 'THE MIMIC', none: 'NOTHING', ...Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v.name])) };
/** Pages that are a list of settings. Each row: [which setting, its name, what it can be, a line of help]. A pair of numbers = from, to. */
const ROWS = {
  SOUND: [['volume', 'EVERYTHING', [0, 9], 'ALL SOUND TOGETHER'], ['music', 'MUSIC', [0, 9], 'PIANO IN THE LOBBY, CHASE MUSIC'], ['effects', 'SOUND EFFECTS', [0, 9], 'MONSTERS, STEPS, WIND AND RAIN'], ['voices', 'OTHER PLAYERS', [0, 9], 'HOW LOUD PEOPLE TALK']],
  CONTROLS: [['pace', 'PUSH POWER', [1, 9], 'HOW FAR EACH PUSH TAKES YOU. 5 IS NORMAL'], ['flap', 'FLAP POWER', [1, 9], 'HOW HIGH EACH FLAP TAKES YOU. 5 IS NORMAL'], ['lefty', 'LEFT HANDED', 0, 'SWAPS THE BUTTONS, STICK AND MENU HAND'], ['touch', 'BUZZ WHEN TOUCHING', 0, 'THE CONTROLLERS SHAKE WHEN YOU TOUCH THINGS']],
  VIEW: [['far', 'SEE', ['', 'NEAR', 'NORMAL', 'FAR'], 'NEAR IS EASIER FOR THE HEADSET'], ['bits', 'LITTLE PARTICLES', 0, 'FEATHERS, SPARKLES, BUBBLES'], ['tags', 'NAME TAGS', 0, 'NAMES ABOVE OTHER PLAYERS'], ['words', 'TIPS ON SCREEN', 0, 'GAMES STILL SHOW THEIR WORDS'], ['bigText', 'BIG WORDS', 0, 'EASIER TO READ'], ['menu', 'WING MENU SIZE', ['', 'SMALL', 'NORMAL', 'BIG'], 'THE MENU YOU HOLD ON YOUR WING']],
};
const after = (list, v) => list[(list.indexOf(v) + 1) % list.length], yes = v => (v ? 'ON' : 'OFF');

export class Computer {
  mods = null; // see mods.js
  secret = '';
  row = 0; week = false;
  modes = null; // see modes.js
  voice = null; // see voice.js
  /** changed(what) is called when something other parts of the game care about has changed. */
  constructor(save, net, changed = () => {}) { this.save = save; this.net = net; this.changed = changed; this.page = 0; this.code = ''; this.name = save.data.name; this.pick = 0; this.channel = 0; this.note = ''; }
  get title() { return PAGES[this.page]; }

  /** k = a letter, a number, or UP, DOWN, DEL, ENTER, OPT1, OPT2, OPT3. */
  key(k) {
    const s = this.save, d = s.data, o = d.settings, n = this.net, p = this.title, digit = /^[0-9]$/.test(k) ? +k : -1, typed = k.length === 1; this.note = '';
    if (k === 'UP' || k === 'DOWN') { this.page = (this.page + (k === 'UP' ? PAGES.length - 1 : 1)) % PAGES.length; if (this.title === 'PUBLIC') n.scan(); if (this.title === 'NAME') this.name = d.name; this.pick = 0; this.row = 0; this.secret = ''; return; }
    if (p === 'ROOM') { if (typed) this.code = cleanCode(this.code + k); if (k === 'DEL') this.code = this.code.slice(0, -1); if (k === 'ENTER') n.join(this.code); if (k === 'OPT1') { n.create(this.code); this.code = ''; } if (k === 'OPT2') n.public(); if (k === 'OPT3') n.leave(); }
    if (p === 'PUBLIC') { if (digit > 0 && digit < 9) n.public(digit); if (k === 'OPT1' || k === 'ENTER') n.public(); if (k === 'OPT2') n.scan(); if (k === 'OPT3') n.leave(); }
    if (ROWS[p]) { const list = ROWS[p], [id, , kind] = list[this.row], range = Array.isArray(kind), words = range && typeof kind[1] === 'string', lo = words ? 1 : range ? kind[0] : 0, hi = words ? kind.length - 1 : range ? kind[1] : 1; if (k === 'OPT1') this.row = (this.row + 1) % list.length; else if (k === 'OPT2' || k === 'OPT3' || digit >= 0) { s.set(id, range ? Math.min(Math.max(digit >= 0 ? digit : o[id] + (k === 'OPT2' ? -1 : 1), lo), hi) : digit >= 0 ? digit > 0 : !o[id]); this.changed(p === 'SOUND' ? 'sound' : 'view'); } }
    if (p === 'QUESTS') { if (k === 'OPT1') this.week = !this.week; const take = i => s.claim(i, this.week); let got = 0; if (digit > 0 && digit < 4) { got = take(digit - 1); if (!got) this.note = 'NOTHING TO COLLECT THERE'; } if (k === 'OPT2' || k === 'ENTER') { for (const w of [false, true]) for (let i = 0; i < 3; i++) got += s.claim(i, w); if (!got) this.note = 'NOTHING TO COLLECT YET'; } if (got) { this.note = `+${got} PEAR COINS`; this.changed('paid'); } }
    if (p === 'NAME') { if (typed && this.name.length < 12) this.name += k; if (k === 'DEL') this.name = this.name.slice(0, -1); if (k === 'ENTER') { if (s.rename(this.name)) { this.note = 'SAVED'; this.changed('look'); } else this.note = 'PLEASE PICK ANOTHER NAME'; } }
    if (p === 'COLOUR') { if (k.startsWith('OPT')) this.channel = +k[3] - 1; if (digit >= 0) { const c = [...d.colour]; c[this.channel] = digit; s.paint(c); this.channel = (this.channel + 1) % 3; this.changed('look'); } }
    if (p === 'TURNING') { if (k === 'OPT1') s.set('turn', 'snap'); if (k === 'OPT2') s.set('turn', 'smooth'); if (k === 'OPT3') s.set('turn', 'off'); if (digit > 0) s.set('turnAmount', digit); this.changed('turn'); }
    if (p === 'MONSTERS') { if (n.online && !n.host) this.note = 'ONLY THE HOST CAN CHANGE THESE'; else { if (k === 'OPT1') s.set('level', after(LEVELS, o.level)); if (k === 'OPT2') s.set('which', after(HUNTERS, o.which)); this.changed('rules'); } }
    if (p === 'COMFORT') { if (k === 'OPT1') s.set('jumpscare', !o.jumpscare); if (k === 'OPT2') s.set('narrow', !o.narrow); if (k === 'OPT3') s.set('gore', !o.gore); this.changed('comfort'); }
    if (p === 'MODS' && this.mods) { const m = this.mods; if (m.unlocked) { if (k === 'OPT1') m.toggleMenu(); if (k === 'OPT2') { m.reset(); this.note = 'ALL MODS ARE OFF'; } if (k === 'OPT3') { m.lock(); this.note = 'LOCKED AGAIN'; } } else { if (digit >= 0 && this.secret.length < 5) this.secret += k; if (k === 'DEL') this.secret = this.secret.slice(0, -1); if (k === 'ENTER') { this.note = m.unlock(this.secret) ? `UNLOCKED! YOU ARE ${m.role === 'owner' ? 'THE OWNER' : 'AN ADMIN'}` : 'WRONG CODE'; this.secret = ''; } } }
    if (p === 'GAME' && this.modes) { const g = this.modes; if (k === 'OPT1') { g.pick = (g.pick + 1) % MODES.length; s.set('mode', g.pick); } if (k === 'OPT2') g.zone = (g.zone + 1) % g.g.world.zones.length; if (k === 'OPT3' || k === 'ENTER') this.note = g.begin(); }
    if (p === 'VOICE' && this.voice) { const m = k === 'OPT1' ? 0 : k === 'OPT2' ? 1 : k === 'OPT3' ? 2 : -1; if (m >= 0) { if (m && s.data.settings.voice === m && /VR/.test(this.voice.status)) this.changed('allowMic'); s.set('voice', m); this.voice.set(m); } if (k === 'ENTER') this.note = this.voice.hushUp(); }
    if (p === 'GRAPHICS') { const pick = ['low', 'medium', 'high', 'ultra'][digit - 1]; if (pick) { s.set('graphics', pick); this.changed('graphics'); this.note = (pick === 'low') !== lean.on ? 'CLOSE THE PAGE AND OPEN IT AGAIN TO FINISH' : 'SHARPNESS CHANGES NEXT TIME YOU ENTER VR'; } }
    if (p === 'PLAYERS') { const list = [...n.players.values()]; if (digit > 0 && list[digit - 1]) { const id = list[digit - 1].id; if (n.hidden.has(id)) { n.hidden.delete(id); } else if (n.muted.has(id)) { n.muted.delete(id); n.hidden.add(id); } else n.muted.add(id); } }
  }

  /** The words on the screen: { pages, page, lines, foot }. */
  screen() {
    const d = this.save.data, o = d.settings, n = this.net, p = this.title, L = [], r = this.rules || o, where = n.online ? `IN ROOM: ${n.room.name}` : 'NOT IN A ROOM';
    if (p === 'ROOM') L.push(where, n.online ? `PLAYERS: ${n.count} OF 8${n.host ? '   YOU ARE HOST' : ''}` : n.status, n.online ? `${n.count < 2 ? 'NOBODY ELSE YET.  ' : ''}${n.relayed ? 'USING THE SERVER' : 'DIRECT CONNECTION'}` : '', `CODE: ${this.code}_`, '', 'ENTER   JOIN THIS CODE', 'OPTION 1  MAKE PRIVATE ROOM', 'OPTION 2  JOIN A PUBLIC ROOM', 'OPTION 3  LEAVE ROOM');
    if (p === 'PUBLIC') { L.push(n.online ? where : n.status); const c = n.counts || [], about = n.about || []; for (let i = 0; i < 8; i++) { const v = c[i], q = about[i]; L.push(`${i + 1}  ${v == null ? (n.scanning ? 'ASKING...' : '-') : v ? `${v}/8  ${q ? (MODE_NAMES[MODES[q.m - 1]] || 'REGULAR') + (q.z >= 0 && this.modes ? ', ' + this.modes.g.world.zones[q.z].name.toUpperCase() : '') : ''}` : 'EMPTY'}`); } L.push('NUMBER: JOIN   OPT 1: FIRST WITH SPACE   OPT 2: CHECK AGAIN'); }
    if (p === 'QUESTS') { const q = this.week ? this.save.weekly : this.save.quests; L.push(this.week ? 'THIS WEEK' : 'TODAY'); q.forEach((x, i) => L.push(`${i + 1} ${x.text}`, x.got ? '    COLLECTED' : x.done ? `    DONE! PRESS ${i + 1} TO COLLECT ${x.pay}` : `    ${x.now} OF ${x.n}   PAYS ${x.pay}`)); L.push(q.every(x => x.got) ? `ALL DONE! NEW ONES ${this.week ? 'NEXT WEEK' : 'TOMORROW'}` : `ALL THREE PAY ${this.week ? WEEK_BONUS : BONUS} MORE`, `OPTION 1  SHOW ${this.week ? 'TODAY' : 'THIS WEEK'}`, 'OPTION 2  COLLECT EVERYTHING'); }
    if (p === 'PROFILE') { const t = d.stats, h = Math.floor(t.minutes / 60), have = ITEMS.filter(i => this.save.owns(i.id)).length; L.push(d.name, `PEAR COINS: ${d.coins}   CLOTHES: ${have} OF ${ITEMS.length}`, `TIME PLAYED: ${h ? h + ' H ' : ''}${Math.floor(t.minutes % 60)} MIN`, `ROUNDS: ${t.rounds}   WON: ${t.wins}`, `CHASES ESCAPED: ${t.escapes}   CAUGHT: ${t.caught}`, `PEARS THAT HIT: ${t.hits}   QUESTS: ${t.quests}`, `COASTER RIDES: ${t.rides}`, `MONSTER: ${FORM_NAMES[d.form]}`, 'SAVED ON THIS HEADSET'); }
    if (ROWS[p]) { ROWS[p].forEach(([id, name, kind], i) => { const v = o[id]; L.push(`${i === this.row ? '>' : ' '} ${name.padEnd(19)}${Array.isArray(kind) ? (typeof kind[1] === 'string' ? kind[v] : p === 'SOUND' ? '#'.repeat(v) + '-'.repeat(9 - v) : v) : yes(v)}`); }); L.push(ROWS[p][this.row][3], '', 'OPTION 1  NEXT LINE', `OPTION 2  ${Array.isArray(ROWS[p][this.row][2]) ? 'LESS      OPTION 3  MORE' : 'ON OR OFF'}`); if (Array.isArray(ROWS[p][this.row][2])) L.push('OR PRESS A NUMBER'); }
    if (p === 'NAME') L.push('YOUR NAME', '', `${this.name}_`, '', 'TYPE, THEN PRESS ENTER', 'OTHER PLAYERS SEE THIS.', "DON'T USE YOUR REAL NAME.");
    if (p === 'COLOUR') L.push('YOUR COLOUR', '', ...['RED', 'GREEN', 'BLUE'].map((c, i) => `${this.channel === i ? '>' : ' '} ${c.padEnd(6)} ${d.colour[i]}`), '', 'PRESS A NUMBER, 0 TO 9', 'OPTIONS 1-3 PICK THE ROW');
    if (p === 'TURNING') L.push(`TURNING: ${o.turn.toUpperCase()}`, `AMOUNT: ${o.turnAmount}`, '', 'OPTION 1  SNAP', 'OPTION 2  SMOOTH', 'OPTION 3  OFF', 'NUMBER    AMOUNT, 1 TO 9');
    if (p === 'MONSTERS') L.push(`DIFFICULTY: ${r.level.toUpperCase()}`, `IN THE MAPS: ${SHOWN[r.which] || SHOWN.random}`, '', 'OPTION 1  CHANGE DIFFICULTY', 'OPTION 2  CHANGE WHAT HUNTS YOU', r.which === 'random' ? 'EVERY MAP GETS A DIFFERENT ONE' : '', n.online && !n.host ? 'THE HOST CHOOSES THESE' : n.online ? 'YOU CHOOSE FOR THE ROOM' : '');
    if (p === 'COMFORT') L.push(`JUMPSCARES: ${yes(o.jumpscare)}`, `NARROW VIEW WHEN SAFE: ${yes(o.narrow)}`, `GORE: ${yes(o.gore)}`, '', 'OPTION 1  JUMPSCARES', 'OPTION 2  NARROW VIEW', 'OPTION 3  GORE', '', 'PUBLIC SERVERS NEVER SHOW GORE,', 'ONLY FEATHERS');
    if (p === 'GAME' && this.modes) { const g = this.modes, m = MODES[g.pick], on = g.v.p !== 'idle'; L.push(on ? `NOW PLAYING: ${g.title}` : 'PLAYING REGULAR', '', `GAME: ${MODE_NAMES[m]}`, m === 'sandbox' ? 'BUILD, FLY AND MESS ABOUT' : `MAP: ${g.g.world.zones[g.zone].name.toUpperCase()}`, `NEEDS ${RULES.needed[m]}+ PLAYERS. HERE NOW: ${n.count}`, `YOUR MONSTER: ${FORM_NAMES[d.form]}`, '', g.boss ? 'OPTION 1  CHANGE GAME' : 'THE HOST STARTS THE GAMES', g.boss ? 'OPTION 2  CHANGE MAP' : '', g.boss ? `OPTION 3  ${on ? 'BACK TO REGULAR' : 'START'}` : ''); }
    if (p === 'VOICE' && this.voice) { const v = this.voice; L.push(`VOICE CHAT: ${VOICE[v.mode]}`, v.hushed ? 'YOU ARE MUTED' : v.status === 'ON' ? 'MIC: ' + '#'.repeat(Math.min(Math.round(v.quick * 90), 20)) : /VR/.test(v.status) ? 'THE HEADSET HAS TO ASK YOU FIRST.\nPRESS THE SAME OPTION AGAIN: THE GAME\nLEAVES VR. PULL THE TRIGGER, CHOOSE ALLOW' : v.status, this.net.online ? `OTHERS WITH VOICE ON: ${[...this.net.players.values()].filter(p => p.mic && p.mic.m > 0).length}` : '', 'OPTION 1  OFF', 'OPTION 2  PEOPLE NEAR YOU', 'OPTION 3  WHOLE ROOM', `ENTER     ${v.hushed ? 'TURN YOUR MIC BACK ON' : 'MUTE YOURSELF'} (OR CLICK A STICK)`, 'MUTE OTHERS ON THE PLAYERS PAGE.', 'NEVER SHARE YOUR REAL NAME', 'OR WHERE YOU LIVE.'); }
    if (p === 'GRAPHICS') L.push(`GRAPHICS: ${o.graphics.toUpperCase()}`, this.slowed ? 'SOME DETAIL IS OFF TO STAY SMOOTH' : '', '1  LOW     BEST FOR QUEST 2', '2  MEDIUM', '3  HIGH', '4  ULTRA   MAY STUTTER', '', 'IF IT STUTTERS OR MAKES YOU', 'FEEL SICK, PICK A LOWER ONE');
    if (p === 'PLAYERS') { L.push(where, `1ST: YOU, ${d.name}${this.mods && this.mods.role ? ` (${this.mods.role.toUpperCase()})` : ''}`); [...n.players.values()].forEach((q, i) => L.push(`${i + 1}: ${q.look.n}${q.id === n.hostId ? ' (HOST)' : ''}${n.roleOf && n.roleOf(q.id) ? ` (${n.roleOf(q.id).toUpperCase()})` : ''}${n.hidden.has(q.id) ? '  HIDDEN' : n.muted.has(q.id) ? '  MUTED' : ''}`)); L.push(n.players.size ? 'NUMBER: MUTE, THEN HIDE, THEN NORMAL' : 'NOBODY ELSE IS HERE'); }
    if (p === 'MODS' && this.mods) { const m = this.mods; if (!m.unlocked) L.push('LOCKED', '', `CODE: ${this.secret.padEnd(5, '_')}`, '', 'TYPE THE SECRET CODE,', 'THEN PRESS ENTER'); else L.push(m.allowed ? `${m.role.toUpperCase()}. MODS ON: ${m.active}` : `${m.role.toUpperCase()}. MODS ARE OFF IN PUBLIC`, `MENU: ${m.open ? o.lefty ? 'OPEN, ON YOUR RIGHT WING' : 'OPEN, ON YOUR LEFT WING' : 'CLOSED'}`, '', o.lefty ? 'B BUTTON  OPEN OR CLOSE IT' : 'Y BUTTON  OPEN OR CLOSE IT', 'OPTION 1  OPEN OR CLOSE IT', 'OPTION 2  ALL MODS OFF', 'OPTION 3  LOCK IT AGAIN', '', 'PRESS IT WITH YOUR OTHER WING'); }
    return { pages: PAGES, page: this.page, lines: L, foot: this.note || (this.save.working ? '' : 'THIS BROWSER IS NOT SAVING. LEAVE PRIVATE MODE.'), coins: d.coins };
  }
}
