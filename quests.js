// Daily and weekly quests: three of each at a time, the same for everybody, and all of them can be done alone. No graphics here.
import { makeRandom } from './math.js';

/** on = what counts (see Save.quest), n = how many, set = only different ones count, where = only in this area. */
export const QUESTS = [
  { id: 'escape', text: 'ESCAPE 2 CHASES', on: 'escape', n: 2, pay: 120, sort: 'brave' },
  { id: 'hit', text: 'HIT A MONSTER WITH 3 PEARS', on: 'hit', n: 3, pay: 110, sort: 'brave' },
  { id: 'hide', text: 'HIDE FROM A MONSTER IN 2 DENS', on: 'hide', n: 2, pay: 130, sort: 'brave' },
  { id: 'meet', text: 'MEET 3 DIFFERENT MONSTERS', on: 'meet', n: 3, set: true, pay: 120, sort: 'brave' },
  { id: 'long', text: 'STAY ALIVE OUTSIDE FOR 5 MINUTES', on: 'outside', n: 300, pay: 100, sort: 'out' },
  { id: 'maps', text: 'VISIT 4 DIFFERENT MAPS', on: 'visit', n: 4, set: true, pay: 80, sort: 'out' },
  ...[['mansion', 'THE MANSION'], ['caves', 'THE CAVES'], ['forest', 'THE FOREST'], ['pizzeria', 'THE PIZZERIA'], ['carnival', 'THE CARNIVAL'], ['orchard', 'THE ORCHARD'], ['circus', 'THE CIRCUS'], ['hospital', 'THE HOSPITAL'], ['harbour', 'THE HARBOUR'], ['museum', 'THE MUSEUM'], ['peak', 'THE PEAK'], ['subway', 'THE SUBWAY'], ['swamp', 'THE SWAMP']].map(([z, name]) => ({ id: 'in-' + z, text: `LAST 2 MINUTES IN ${name}`, on: 'outside', where: z, n: 120, pay: 90, sort: 'out' })),
  { id: 'hoop', text: 'SCORE 5 PEARS IN THE LOBBY HOOP', on: 'hoop', n: 5, pay: 70, sort: 'fun' },
  { id: 'target', text: 'HIT 6 TARGETS IN THE LOBBY', on: 'target', n: 6, pay: 70, sort: 'fun' },
  { id: 'glide', text: 'GLIDE 150 METRES', on: 'glide', n: 150, pay: 80, sort: 'fun' },
  { id: 'bounce', text: 'BOUNCE 15 TIMES ON THE TRAMPOLINE', on: 'bounce', n: 15, pay: 60, sort: 'fun' },
  { id: 'punch', text: 'PUNCH THE PLUSH MONSTER 20 TIMES', on: 'punch', n: 20, pay: 60, sort: 'fun' },
];
export const BONUS = 150, WEEK_BONUS = 500;
/** One of each sort every week. */
export const WEEKLY = [
  { id: 'w-rounds', text: 'FINISH 5 ROUNDS OF ANY GAME', on: 'round', n: 5, pay: 450, sort: 'play' },
  { id: 'w-wins', text: 'WIN 3 ROUNDS', on: 'win', n: 3, pay: 500, sort: 'play' },
  { id: 'w-modes', text: 'TRY 2 DIFFERENT GAME MODES', on: 'mode', n: 2, set: true, pay: 400, sort: 'play' },
  { id: 'w-maps', text: 'EXPLORE EVERY MAP', on: 'visit', n: 13, set: true, pay: 450, sort: 'roam' },
  { id: 'w-long', text: 'STAY ALIVE OUTSIDE FOR 30 MINUTES', on: 'outside', n: 1800, pay: 500, sort: 'roam' },
  { id: 'w-ride', text: 'RIDE THE ROLLER COASTER 5 TIMES', on: 'ride', n: 5, pay: 350, sort: 'roam' },
  { id: 'w-daily', text: 'FINISH 8 DAILY QUESTS', on: 'daily', n: 8, pay: 500, sort: 'hard' },
  { id: 'w-escape', text: 'ESCAPE 12 CHASES', on: 'escape', n: 12, pay: 500, sort: 'hard' },
  { id: 'w-meet', text: 'MEET 8 DIFFERENT MONSTERS', on: 'meet', n: 8, set: true, pay: 450, sort: 'hard' },
].map(q => ({ ...q, week: true }));
const byId = Object.fromEntries([...QUESTS, ...WEEKLY].map(q => [q.id, q]));
/** One brave, one outdoors and one playful quest for each day. */
export function questsFor(day) { const rnd = makeRandom(day * 7919 + 13); for (let i = 0; i < 5; i++) rnd(); return ['brave', 'out', 'fun'].map(s => { const l = QUESTS.filter(q => q.sort === s); return l[Math.floor(rnd() * l.length)].id; }); }
export function weeklyFor(week) { const rnd = makeRandom(week * 6007 + 29); for (let i = 0; i < 5; i++) rnd(); return ['play', 'roam', 'hard'].map(s => { const l = WEEKLY.filter(q => q.sort === s); return l[Math.floor(rnd() * l.length)].id; }); }

const clean = ids => (q, day) => { const list = ids(day), ok = q && q.day === day; return { day, n: list.map((id, i) => (ok && Array.isArray(q.n) ? Math.min(Math.max(+q.n[i] || 0, 0), byId[id].n) : 0)), got: list.map((id, i) => (ok && Array.isArray(q.got) && q.got[i] ? 1 : 0)), seen: ok && Array.isArray(q.seen) ? q.seen.filter(s => typeof s === 'string').slice(0, 60) : [] }; };
const show = ids => q => ids(q.day).map((id, i) => { const d = byId[id]; return { ...d, now: Math.floor(q.n[i]), done: q.n[i] >= d.n, got: !!(q.got && q.got[i]) }; });
const tally = ids => (q, on, n = 1, what = '') => { const done = []; ids(q.day).forEach((id, i) => { const d = byId[id]; if (d.on !== on || q.n[i] >= d.n || (d.where && d.where !== what)) return; if (d.set) { const key = id + ':' + what; if (q.seen.includes(key)) return; q.seen.push(key); } q.n[i] = Math.min(q.n[i] + n, d.n); if (q.n[i] >= d.n) done.push(d); }); return done; };
/** today = { day, n: [progress of each], got: [1 once collected], seen: [things already counted] }. Damaged saves are repaired. */
export const cleanQuests = clean(questsFor), cleanWeekly = clean(weeklyFor);
/** For the boards: [{ text, now, n, pay, done, got }]. */
export const listOf = show(questsFor), weekOf = show(weeklyFor);
/** Something happened. Returns the quests it finished. what = which one exactly, for quests that want different ones or a certain place. */
export const count = tally(questsFor), countWeek = tally(weeklyFor);
