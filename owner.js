// The OWNER page of the mod menu: throwing people out, banning them, and becoming a monster outside a match.
// Admins get the same page without banning and without the monsters: see OWNERS_ONLY in mods.js.
import { FORMS, FORM_NAMES } from './items.js';
import { Haunt } from './haunt.js';

const SHAPES = ['', ...FORMS.map(f => f.id)];
export class Owner {
  /** g = the game component in main.js. */
  constructor(g) { this.g = g; this.haunt = new Haunt(g); this.pick = 0; this.ban = 0; this.sure = 0; }
  get list() { const n = this.g.net; return n.online ? [...n.players.values()] : []; }
  /** Who the KICK and BAN buttons are aimed at. It sticks to the same person when others come and go. */
  get target() { const l = this.list; return l.find(p => p.id === this.pick) || l[0] || null; }
  get banned() { const l = this.g.save.data.bans; return l[this.ban % Math.max(l.length, 1)] || null; }
  /** You are about to stop being in charge: put everything back while the others still listen to you. */
  drop() { this.haunt.become(false); if (this.shape) this.g.modes.become(''); }
  get shape() { const m = this.g.modes; return m.shapes.has(m.me) ? m.shapes.get(m.me).f : ''; }
  label(id) {
    if (!id.startsWith('own-')) return this.haunt.label(id); if (id === 'own-sounds') return 'SCARY\nSOUNDBOARD'; if (id === 'own-haunt') return 'GHOST\nMENU';
    const t = this.target, b = this.banned; if (id === 'own-pick') return t ? `PLAYER:\n${t.look.n}` : 'PLAYER:\nNOBODY HERE'; if (id === 'own-kick') return t ? `KICK ${t.look.n}` : 'KICK'; if (id === 'own-ban') return !t ? 'BAN' : this.sure === t.id ? `PRESS AGAIN\nTO BAN ${t.look.n}` : `BAN ${t.look.n}`; if (id === 'own-banned') return b ? `BANNED:\n${b.n}` : 'BANNED:\nNOBODY'; if (id === 'own-pardon') return b ? `UNBAN ${b.n}` : 'UNBAN'; if (id === 'own-form') return `BE:\n${this.shape ? FORM_NAMES[this.shape] : 'A BIRD'}`; return this.g.modes.doll ? 'PRACTICE\nBIRD: HERE' : 'PRACTICE\nBIRD';
  }
  lit(id) { return this.haunt.lit(id) || (id === 'own-form' && !!this.shape) || (id === 'own-doll' && !!this.g.modes.doll) || (id === 'own-ban' && !!this.target && this.sure === this.target.id); }
  /** Returns a message for the menu. */
  press(id) {
    if (!id.startsWith('own-')) return this.haunt.press(id); if (id === 'own-sounds' || id === 'own-haunt') { if (!this.g.mods.allowed) return this.g.modes.playing ? 'NOT DURING A MATCH' : 'OFF IN PUBLIC SERVERS'; this.g.mods.page = id === 'own-sounds' ? 6 : 7; return ''; }
    const g = this.g, n = g.net, t = this.target, sure = this.sure; this.sure = 0;
    if (id === 'own-pick') { const l = this.list; if (!l.length) return 'NOBODY ELSE IS IN THE ROOM'; this.pick = l[(l.indexOf(t) + 1) % l.length].id; return ''; }
    if (id === 'own-kick') return t ? n.admin('kick', t.id) : 'NOBODY TO KICK'; if (id === 'own-ban') { if (!t) return 'NOBODY TO BAN'; if (sure !== t.id) { this.sure = t.id; return 'THEY CANNOT JOIN ROOMS YOU ARE IN'; } return n.admin('ban', t.id); }
    if (id === 'own-banned') { const l = g.save.data.bans; this.ban = l.length ? (this.ban + 1) % l.length : 0; return l.length ? `${l.length} BANNED` : 'NOBODY IS BANNED'; } if (id === 'own-pardon') { const b = this.banned; if (!b) return 'NOBODY IS BANNED'; g.save.pardon(b.d); this.ban = 0; if (n.online) n.admin('pardon', b.d); return `${b.n} CAN JOIN AGAIN`; }
    if (!g.mods.allowed) return g.modes.playing ? 'NOT DURING A MATCH' : 'OFF IN PUBLIC SERVERS'; if (id === 'own-form') { this.haunt.become(false); g.modes.become(SHAPES[(SHAPES.indexOf(this.shape) + 1) % SHAPES.length]); return this.shape === 'blind' ? 'TOUCH THEM' : this.shape === 'reaper' ? 'SWING THE SCYTHE. A: VANISH' : this.shape ? 'GRAB, GRAB AGAIN, PULL APART' : 'A BIRD AGAIN'; } if (id === 'own-doll') return g.modes.dummy(); return '';
  }
}
