// Plays real recordings. Nothing here is synthesised.
// Every sound except music and places: for those see score.js.
// Most are from "Oculus Audio Pack 01" by Oculus VR, LLC (CC BY 4.0, credit required: it is on
// the title screen and in README.md). The wing, heartbeat and wind recordings are CC0.
// Both addresses are pinned to one exact version, so the sounds can never change by themselves.
import { clamp } from './math.js';

const META = 'facebookincubator/Meta-open-sound@a35af6ccc89efbb119778d41d12db03ecafb3889/';
export const OCULUS = META + 'corpora/oculus-audio-pack/ogg/', PIANO = META + 'systems/instruments/meta-piano/ogg/'; // the piano is CC0
const MORE = 'ChrisWu132/game-sfx@ca369f6dedae43be72e5ae2fcf01f97a5e5b9be2/public/sounds/';
export const CC0 = MORE + 'opengameart/', FREE = MORE + 'freesound/';
const o = (name, ...takes) => takes.map(n => `${OCULUS}${name}_0${n}.ogg`), c = (...names) => names.map(n => `${CC0}${n}.mp3`);

/** Every sound in the game. Several takes are played at random so nothing repeats exactly. */
export const LIBRARY = {
  press: o('MECHSwtch_SwitchSmallOn_OS', 1, 2), coins: o('OBJCoin_CoinDrop_OS', 1), levelup: o('MUSCStngr_LevelUpMallet_OS', 1), victory: o('MUSCStngr_VictoryPiano_OS', 1), loss: o('MUSCStngr_LossPiano_OS', 1), nope: o('UIAlert_WoodError_OS', 1),
  night: o('AMBForst_Night_LOOP', 1), drone: o('DSGNDron_DroneCreepy_OS', 1), wind: c('wind-4'), feathers: o('CLOTHFlp_FlagFlapping_LOOP', 1),
  flap: c('wing_flap-2'), swoosh: o('SWSH_Swoosh_OS', 1, 2, 3), soft: o('FEETHmn_ShoeGrassWalk_OS', 1, 2, 3, 4), hard: o('FEETHmn_ShoeGrassLand_OS', 1, 2), cloth: o('CLOTHMvmt_ClothingMovement_OS', 1, 2, 3),
  gunshot: c('gunshot-1', 'gunshot-2'), reload: c('reload-1', 'reload-2'), slam: c('ground_slam-1', 'ground_slam-2', 'ground_slam-3'), clang: c('clang-1', 'clang-2'), spring: c('spring-1', 'spring-2'), pop: c('pop-1', 'pop-2'), whoosh: c('whoosh-1', 'whoosh-2'), squish: c('squish-1', 'squish-2'), tick: c('clock_tick-1'), boing: c('spring-3'), ding: c('ding-1', 'ding-2'),
  splash: c('splash-1', 'splash-2', 'splash-3'), swim: c('swim-1'), bubbles: c('bubbles-1', 'bubbles-2', 'bubbles-3'), deep: o('AMBUndwtr_Underwater_LOOP', 1),
  heart: c('heartbeat-1'), breath: o('HMNBrth_MaleBreathing_OS', 1), claw: o('FEETHmn_ShoeDirtLand_OS', 1, 2), bones: o('GOREBone_BonesBreaking_OS', 1, 2, 3),
  growl: o('CREAMnstr_CreatureCreepy_OS', 1, 2, 3), howl: o('CREAMnstr_CreatureCreepyReverb_OS', 1, 2, 3), groan: o('VOXMale_GroanCreepy_OS', 1), hurt: o('CREAHmn_GiantHurt_OS', 1, 2, 3), scream: o('CREAHmn_TrollDeathScream_OS', 1),
  boom: o('DSGNImpt_ImpactCreepyReverb_OS', 1, 2, 3), strings: o('MUSCStr_StringsCreepy_OS', 1, 2),
  creak: o('WOODFric_CreaksCreepyReverb_OS', 1, 2), bushes: o('VEGELeaf_MovementThroughBushes_OS', 1, 2), whisper: o('VOXWhsp_WhispersCreepyReverb_OS', 1), scratch: o('METLFric_ScratchCreepy_OS', 1, 2),
};
const mirrors = path => [`https://cdn.jsdelivr.net/gh/${path}`, `https://raw.githubusercontent.com/${path.replace('@', '/')}`];

/** One file, from whichever address answers. null if none do. */
export async function fetchOne(path) { for (const url of mirrors(path)) { try { const r = await fetch(url); if (r.ok) return await r.arrayBuffer(); } catch (e) { /* try the next address */ } } console.warn('Sound did not download:', path); return null; }
/** Starts downloading straight away, before VR begins. A sound that fails is simply skipped. */
export function fetchSounds() {
  return Object.fromEntries(Object.entries(LIBRARY).map(([name, paths]) => [name, paths.map(fetchOne)]));
}

export class Sound {
  constructor(context, volume, files) {
    const x = (this.context = context); this.takes = {}; this.loops = {}; this.time = 0; this.beat = 0; this.ready = [];
    const limiter = x.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 8; limiter.connect(x.destination);
    this.master = x.createGain(); this.master.gain.value = volume; this.master.connect(limiter);
    for (const bus of ['music', 'effects', 'voices']) { this[bus] = x.createGain(); this[bus].connect(this.master); }
    for (const [name, list] of Object.entries(files)) { this.takes[name] = []; for (const file of list) this.ready.push(file.then(data => data && x.decodeAudioData(data.slice(0))).then(b => { if (b) this.takes[name].push(b); }).catch(e => console.warn('Could not decode', name, e))); }
    this.ready = Promise.all(this.ready).then(() => { this.loop('night', 1.5); this.loop('drone', 0.1); this.loop('wind', 0.05, { blend: 0.8 }); this.loop('feathers', 0, { rate: 1.25 }); this.loop('breath', 0, { rate: 0.62, blend: 0.25, placed: true }); });
  }

  /** Recordings that were not made to loop get their end faded into their beginning. */
  seamless(b, seconds) {
    const n = Math.min(Math.floor(seconds * b.sampleRate), b.length >> 1), out = this.context.createBuffer(b.numberOfChannels, b.length - n, b.sampleRate);
    for (let ch = 0; ch < b.numberOfChannels; ch++) { const from = b.getChannelData(ch), to = out.getChannelData(ch); to.set(from.subarray(0, b.length - n)); for (let i = 0; i < n; i++) { const t = i / n; to[i] = from[i] * Math.sqrt(t) + from[b.length - n + i] * Math.sqrt(1 - t); } } return out;
  }
  loop(name, level, { rate = 1, blend = 0, placed = false } = {}) {
    const b = this.takes[name][0]; if (!b) return; const x = this.context, s = x.createBufferSource(), g = x.createGain(); s.buffer = blend ? this.seamless(b, blend) : b; s.loop = true; s.playbackRate.value = rate; g.gain.value = level; s.connect(g);
    let p = null; if (placed) { p = this.place([0, -50, 0]); g.connect(p); p.connect(this.effects); } else g.connect(this.effects); s.start(); this.loops[name] = { s, g, p };
  }

  /** at = a point in the world, or pan = -1 (left) to 1 (right). */
  play(name, { level = 1, rate = 1, at = null, pan = 0, delay = 0 } = {}) {
    const list = this.takes[name]; if (!list || !list.length) return; const x = this.context, s = x.createBufferSource(), g = x.createGain(), p = at ? this.place(at) : x.createStereoPanner();
    s.buffer = list[Math.floor(Math.random() * list.length)]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = level; if (!at) p.pan.value = pan; s.connect(g); g.connect(p); p.connect(this.effects); s.start(x.currentTime + delay);
  }
  place(at) { const p = this.context.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.8; p.rolloffFactor = 1; this.move(p, at); return p; }
  move(p, at) { if (p.positionX) { p.positionX.value = at[0]; p.positionY.value = at[1]; p.positionZ.value = at[2]; } else p.setPosition(...at); }
  listen(at, f, u) { const l = this.context.listener; this.move(l, at); if (l.forwardX) { l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  /** The SOUND page. 0 to 9 each; 8 is how it was mixed. */
  mix({ volume, music, effects, voices }, full) { this.master.gain.value = (volume / 9) * full; this.music.gain.value = music / 6; this.effects.gain.value = effects / 8; this.voices.gain.value = voices / 8; }
  ease(name, level, slow = 0.15) { const l = this.loops[name]; if (l) l.g.gain.setTargetAtTime(level, this.context.currentTime, slow); }

  touch(side, strength) { const k = clamp(strength / 4, 0.1, 1); this.play(k > 0.5 ? 'hard' : 'soft', { level: 0.2 + k * 0.6, pan: side * 0.55 }); }
  grab(side) { this.play('cloth', { level: 0.45, rate: 1.2, pan: side * 0.5 }); }
  thud(at, speed) { this.play('hard', { at, rate: 1.35, level: clamp(speed / 5, 0.3, 1.2) }); }
  step(at) { this.play('claw', { at, level: 0.85, rate: 0.8 }); if (Math.random() < 0.4) this.play('bones', { at, level: 0.45, rate: 0.9 }); }
  /** The Mimic's hands sound exactly like a player's. */
  footfalls(m) { if (!m.here) return; m.hands.forEach((h, i) => { if (h.touching && !this['m' + i] && Math.hypot(...m.vel) > 0.3) this.play('soft', { at: h.pos, level: m.reveal > 0.5 ? 1.2 : 0.6, rate: m.reveal > 0.5 ? 0.8 : 1 }); this['m' + i] = h.touching; }); }
  caught() { this.play('boom', { level: 0.9 }); this.play('scream', { level: 0.9, rate: 0.8 }); this.play('growl', { level: 0.7, rate: 0.85 }); this.play('bones', { level: 0.9, delay: 0.95 }); }

  /** Call every frame with the player's motion. */
  update(dt, { velocity, glide, flap, airborne }) {
    this.time += dt; const air = airborne ? clamp((Math.hypot(...velocity) - 0.8) / 5, 0, 1) : 0, gust = Math.max(0, Math.sin(this.time * 0.31) + Math.sin(this.time * 0.137 + 2));
    this.ease('wind', 0.05 + gust * 0.05 + air * 0.55); this.ease('feathers', air * (0.5 + glide * 0.7));
    if (flap > 0.4 && this.flapReady !== false) { this.flapReady = false; this.play('flap', { level: clamp(0.8 * flap, 0.45, 1), rate: 0.95 }); this.play('swoosh', { level: 0.22, rate: 0.7 }); }
    if (flap < 0.15) this.flapReady = true;
  }
  /** Heartbeat quickens with danger; the hunter's slow breathing follows it around. at = null while it is underground. */
  dread(dt, danger, at, holdingBreath, cosy = 0) {
    const b = this.loops.breath; if (b && at) this.move(b.p, at); this.ease('breath', at && !holdingBreath ? 1.3 : 0, holdingBreath ? 0.05 : 0.3); this.ease('drone', (0.1 + danger * 0.3) * (1 - cosy), 0.8); this.ease('night', this.inside ? 0.12 : 1.1 - cosy * 0.85, 0.8);
    if (danger > 0.12 && (this.beat -= dt) <= 0) { this.beat = 1.25 - danger * 0.6; this.play('heart', { level: 0.25 + danger * 0.75, rate: 1 + danger * 0.35 }); }
  }
}
