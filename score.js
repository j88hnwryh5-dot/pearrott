// Music and the sound of each place. The music is played note by note on recordings of a real piano, from tunes written for
// this game. The place sounds are long recordings, fetched the first time you go there and let go again when you leave,
// so that nine maps do not fill the headset's memory.
import { clamp, makeRandom } from './math.js';
import { fetchOne, OCULUS, CC0, FREE, PIANO } from './sound.js';

const o = n => OCULUS + n + '.ogg', c = n => CC0 + n + '.mp3', f = n => FREE + n + '.mp3';
/** bed = [file, loudness, speed] that never stops. now and then: [files, seconds between, loudness, speed]. tune = which music, if any. */
export const PLACES = {
  hub: { bed: [[c('campfire-1'), 0.12, 1]], tune: 'cosy' },
  mansion: { bed: [[o('AMBHome_RoomTone_LOOP_01'), 0.5, 0.85], [c('clock_tick-2'), 0.1, 1]], extras: [[[o('DOORWood_OfficeDoorClose_OS_01')], [35, 90], 0.5, 0.75], [[c('bell-1')], [70, 150], 0.35, 0.6]], tune: 'lonely' },
  caves: { bed: [[o('AMBInd_RoomToneMachineRoom_LOOP_01'), 0.55, 0.5]], extras: [[[f('drip-1'), f('drip-2'), f('drip-3'), f('drip-4')], [0.8, 4], 0.5, 0.9]] },
  forest: { bed: [[o('WINDVege_LightWindTreesBirds_LOOP_01'), 0.3, 0.65]], extras: [[[f('owl-1'), f('owl-2'), f('owl-3')], [12, 32], 0.5, 0.95], [[f('wolf_howl-1'), f('wolf_howl-2')], [50, 120], 0.35, 0.9]] },
  pizzeria: { bed: [[o('MACHHvac_HVAC_LOOP_01'), 0.2, 0.8]], extras: [[[f('drip-1'), f('drip-3')], [3, 9], 0.35, 1], [[o('FOODTware_SpoonDrop_OS_01'), o('METLImpt_CanDrop_OS_01')], [25, 70], 0.5, 0.9]], tune: 'party' },
  carnival: { bed: [[o('MUSCChim_WindChimes_LOOP_01'), 0.6, 0.7], [o('CRWDConv_Restaurant_LOOP_01'), 0.2, 0.62]], extras: [[[o('ANMLHors_HorseNeighAmbient_OS_01')], [40, 100], 0.4, 0.7]], tune: 'waltz' },
  orchard: { bed: [[o('AMBForst_Forest_LOOP_01'), 1, 0.75]], extras: [[[f('owl-1'), f('owl-3')], [18, 45], 0.45, 0.9]] },
  circus: { bed: [[o('CRWDConv_Restaurant_LOOP_01'), 0.32, 0.55]], extras: [[[o('MUSCKeyd_PipeOrganCreepy_OS_01')], [55, 120], 0.35, 1], [[o('MUSCStngr_MarchingSnare_OS_01')], [45, 110], 0.25, 0.6]], tune: 'waltz' },
  hospital: { bed: [[o('MACHHvac_HVAC_LOOP_01'), 0.15, 0.6], [o('AMBHome_RoomTone_LOOP_02'), 0.3, 1]], extras: [[[f('drip-2'), f('drip-4')], [4, 12], 0.4, 1], [[o('DOORMetl_HatchClose_OS_01'), o('METLImpt_BucketDrop_OS_01')], [30, 80], 0.4, 0.8]] },
  harbour: { bed: [[o('WATRLap_WaterLapping_LOOP_01'), 1.2, 0.9]], extras: [[[c('seagull-1'), c('seagull-3')], [20, 60], 0.3, 0.6], [[c('bell-3')], [14, 34], 0.35, 0.55]] },
  museum: { bed: [[o('AMBHome_RoomTone_LOOP_02'), 0.35, 0.8], [c('clock_tick-3'), 0.07, 0.8]], extras: [[[o('DOORWood_FrontDoorClose_OS_01')], [40, 95], 0.4, 0.7], [[o('DOORHdwr_OfficeDoorKnob_OS_01')], [30, 80], 0.5, 0.8]], tune: 'lonely' },
  subway: { bed: [[o('MACHHvac_HVAC_LOOP_01'), 0.2, 0.45], [o('AMBInd_RoomToneMachineRoom_LOOP_01'), 0.25, 0.7]], extras: [[[f('drip-1'), f('drip-3')], [4, 14], 0.4, 1], [[o('DOORMetl_HatchClose_OS_01')], [35, 90], 0.45, 0.55]] },
  swamp: { bed: [[o('AMBForst_Forest_LOOP_01'), 0.8, 0.6], [o('WATRLap_WaterLapping_LOOP_01'), 0.35, 0.7]], extras: [[[f('owl-1'), f('owl-3')], [25, 70], 0.4, 0.75], [[o('WOODFric_CreaksCreepyReverb_OS_01')], [20, 60], 0.5, 0.9]] },
  peak: { bed: [[c('wind-4'), 0.5, 0.8]], extras: [[[f('wolf_howl-1'), f('wolf_howl-2')], [30, 80], 0.4, 0.95], [[o('WOODFric_CreaksCreepyReverb_OS_01')], [18, 50], 0.5, 1.1]] },
};

/** Recordings of single piano keys: [file, which key]. 57 = the A below middle C. Every other key is one of these played faster or slower. */
const KEYS = [['INSPiano_Vel01_A2_01', 45], ['INSPiano_Vel01_E3_01', 52], ['INSPiano_Vel01_A3_01', 57], ['INSPiano_Vel01_D4_01', 62], ['INSPiano_Vel01_A4_01', 69], ['INSPiano_Vel01_E5_01', 76]], DEEP = ['INSPiano_Vel04_A1_01', 33];

/**
 * The tunes, all written for PEARROT. beat = seconds. chords = bars of [low key, the keys above it]. lead = what the right hand may play.
 * sour = how far out of tune the piano is, rest = how often a bar is left empty.
 */
export const TUNES = {
  cosy: { beat: 0.62, per: 8, loud: 1.1, sour: 0, rest: 0.1, chords: [[41, [57, 60, 64]], [48, [55, 59, 64]], [45, [57, 60, 67]], [43, [55, 59, 62]], [41, [57, 60, 65]], [40, [55, 59, 64]], [38, [57, 60, 65]], [43, [57, 60, 62]]], roll: [0, 1, 2, 1, 3, 2, 1, 2], lead: [67, 69, 72, 74, 76, 79], often: 0.34 },
  lonely: { beat: 1.1, per: 6, loud: 0.28, sour: 0.02, rest: 0.45, chords: [[45, [57, 60, 64]], [41, [57, 60, 65]], [40, [56, 59, 64]], [45, [57, 60, 63]]], roll: [0, 2, 1, 3, 1, 2], lead: [69, 71, 72, 76], often: 0.2 },
  party: { beat: 0.42, per: 4, loud: 0.22, sour: 0.06, rest: 0.3, chords: [[48, [60, 64, 67]], [43, [59, 62, 67]], [48, [60, 63, 67]], [44, [60, 63, 68]]], roll: [0, 2, 1, 2], lead: [72, 75, 76, 79, 80], often: 0.5 },
  waltz: { beat: 0.5, per: 3, loud: 0.25, sour: 0.045, rest: 0.2, chords: [[45, [57, 60, 64]], [45, [57, 60, 64]], [50, [57, 62, 65]], [50, [57, 62, 65]], [40, [56, 59, 62]], [40, [56, 59, 64]], [45, [57, 60, 64]], [45, [57, 61, 64]]], roll: [0, 9, 9], lead: [69, 71, 72, 74, 76, 77], often: 0.45 },
};
/** One bar of a tune: [{ at (seconds), key, loud, long }]. The same bar number always gives the same notes, so a tune can be recognised. */
export function bar(name, n) {
  const t = TUNES[name], out = [], round = Math.floor(n / t.chords.length), [low, over] = t.chords[n % t.chords.length], rnd = makeRandom((n % t.chords.length) * 131 + (round % 4) * 977 + name.length * 53); for (let i = 0; i < 6; i++) rnd(); const quiet = rnd() < t.rest && n % t.chords.length !== 0;
  if (!quiet) for (let i = 0; i < t.per; i++) { const r = t.roll[i], soft = 0.75 + rnd() * 0.25; if (r === 9) for (const k of over) out.push({ at: i * t.beat + rnd() * 0.015, key: k, loud: 0.34 * soft, long: t.beat * 1.1 }); else out.push({ at: i * t.beat + rnd() * 0.02, key: r ? over[r - 1] : low, loud: (r ? 0.5 : 0.8) * soft, long: r ? 2.4 : 4 }); }
  let step = Math.floor(rnd() * t.lead.length); for (let i = 0; i < t.per; i++) { if (rnd() > t.often) continue; step = clamp(step + Math.floor(rnd() * 3) - 1, 0, t.lead.length - 1); out.push({ at: i * t.beat + 0.01 + rnd() * 0.02, key: t.lead[step], loud: 0.55 + rnd() * 0.25, long: 3 }); } return out;
}

export class Score {
  constructor(sound) { this.s = sound; this.x = sound.context; this.keys = []; this.place = ''; this.beds = []; this.cache = new Map(); this.time = 0; this.extras = []; this.n = 0; this.next = 0; this.chase = 0; this.chaseNext = 0; this.chaseN = 0; this.quiet = this.x.createGain(); this.quiet.gain.value = 1; this.quiet.connect(sound.music); this.load(); }
  async get(path, seconds = 0) { const data = await fetchOne(path); if (!data) return null; try { return this.slim(await this.x.decodeAudioData(data), seconds); } catch (e) { console.warn('Could not decode', path); return null; } }
  /** One channel, and no longer than needed: a minute of stereo takes 23 MB, half a minute of this takes 6. */
  slim(b, seconds) { const n = seconds ? Math.min(b.length, Math.floor(seconds * b.sampleRate)) : b.length, out = this.x.createBuffer(1, n, b.sampleRate), to = out.getChannelData(0); for (let ch = 0; ch < b.numberOfChannels; ch++) { const from = b.getChannelData(ch); for (let i = 0; i < n; i++) to[i] += from[i] / b.numberOfChannels; } return out; }
  async load() { for (const [n, k] of KEYS) { const b = await this.get(PIANO + n + '.ogg', 5); if (b) this.keys.push([b, k]); } const d = await this.get(PIANO + DEEP[0] + '.ogg', 3); if (d) this.deep = d; }

  /** One note. when = on the sound clock. */
  note(key, when, loud, long, sour = 0, out = this.quiet) {
    let best = null; for (const q of this.keys) if (!best || Math.abs(q[1] - key) < Math.abs(best[1] - key)) best = q; if (!best) return; const x = this.x, s = x.createBufferSource(), g = x.createGain(); s.buffer = best[0]; s.playbackRate.value = Math.pow(2, (key - best[1] + (sour ? Math.sin(key * 7.7) * sour * 9 : 0)) / 12); g.gain.setValueAtTime(loud * 1.7, when); g.gain.setTargetAtTime(0, when + long * 0.75, long * 0.25); s.connect(g); g.connect(out); s.start(when); s.stop(when + long * 2);
  }
  /** Somewhere else: the old sounds fade out while the new ones come in. */
  async go(id) {
    if (id === this.place) return; this.place = id; const P = PLACES[id] || {}, old = this.beds, x = this.x; this.beds = []; for (const b of old) { b.g.gain.setTargetAtTime(0, x.currentTime, 0.7); b.s.stop(x.currentTime + 4); } this.extras = (P.extras || []).map(e => ({ e, t: e[1][0] + Math.random() * (e[1][1] - e[1][0]), list: [] })); this.n = 0; this.next = 0;
    const keep = new Set([...(P.bed || []).map(b => b[0]), ...(P.extras || []).flatMap(e => e[0])]); for (const k of [...this.cache.keys()]) if (!keep.has(k)) this.cache.delete(k); const take = (path, long) => { if (!this.cache.has(path)) this.cache.set(path, this.get(path, long)); return this.cache.get(path); };
    for (const [path, loud, rate] of P.bed || []) take(path, 32).then(b => { if (!b || this.place !== id) return; const s = x.createBufferSource(), g = x.createGain(); s.buffer = b.duration > 8 ? this.s.seamless(b, 2) : b; s.loop = true; s.playbackRate.value = rate; g.gain.value = 0; g.gain.setTargetAtTime(loud, x.currentTime, 1.2); s.connect(g); g.connect(this.s.effects); s.start(); this.beds.push({ s, g }); });
    for (const q of this.extras) for (const path of q.e[0]) take(path, 12).then(b => { if (b && this.place === id) q.list.push(b); });
  }
  /** where = the area's id or 'hub'. hunted = 0 to 1, how close you are to being caught. still = no music, for games and scares. */
  update(dt, where, hunted, still = false) {
    const x = this.x, now = x.currentTime; if (x.state !== 'running') return; this.go(where); const P = PLACES[where] || {}; this.chase += ((hunted > 0 ? 1 : 0) - this.chase) * (1 - Math.exp(-(hunted > 0 ? 3 : 0.8) * dt)); this.quiet.gain.setTargetAtTime(still || hunted > 0 ? 0 : 1, now, hunted > 0 ? 0.15 : 1.5);
    for (const q of this.extras) { if ((q.t -= dt) > 0) continue; q.t = q.e[1][0] + Math.random() * (q.e[1][1] - q.e[1][0]); const b = q.list[Math.floor(Math.random() * q.list.length)]; if (!b) continue; const a = Math.random() * 6.283, s = x.createBufferSource(), g = x.createGain(), p = x.createStereoPanner(); s.buffer = b; s.playbackRate.value = q.e[3] * (0.94 + Math.random() * 0.12); g.gain.value = q.e[2] * (0.5 + Math.random() * 0.5); p.pan.value = Math.sin(a) * 0.9; s.connect(g); g.connect(p); p.connect(this.s.effects); s.start(); }
    if (P.tune && this.keys.length > 3) { const t = TUNES[P.tune]; if (!this.next) this.next = now + 1.5; if (this.next < now - 1) this.next = now + 0.2; while (this.next < now + 0.6) { for (const n of bar(P.tune, this.n)) this.note(n.key, this.next + n.at, n.loud * t.loud, n.long, t.sour); this.n++; this.next += t.beat * t.per; } }
    // Running for your life: low, hard notes that come faster the closer it gets.
    if (this.chase > 0.05 && this.deep) { if (this.chaseNext < now - 0.5) this.chaseNext = now + 0.05; while (this.chaseNext < now + 0.25) { const i = this.chaseN++, key = [33, 33, 34, 33, 36, 33, 34, 32][i % 8], s = x.createBufferSource(), g = x.createGain(); s.buffer = this.deep; s.playbackRate.value = Math.pow(2, (key - DEEP[1]) / 12); g.gain.setValueAtTime(this.chase * (i % 4 ? 0.42 : 0.75), this.chaseNext); g.gain.setTargetAtTime(0, this.chaseNext + 0.16, 0.12); s.connect(g); g.connect(this.s.music); s.start(this.chaseNext); s.stop(this.chaseNext + 1); if (i % 16 === 8) this.note(75 + (i % 32 ? 1 : 0), this.chaseNext, this.chase * 0.4, 1.5, 0.03, this.s.music); this.chaseNext += 0.3 - clamp(hunted, 0, 1) * 0.1; } }
  }
}
