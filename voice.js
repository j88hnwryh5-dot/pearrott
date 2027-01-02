// Voice chat. Your speech travels the same way as your movements (see net.js), so if you can see somebody move, you can hear them.
// The microphone is never opened until you turn voice on, and turning it off closes it again. Nothing is ever recorded.
import { RATE, pack, unpack, prepare, cleanTalk } from './chatter.js';

export const VOICE = ['OFF', 'NEARBY', 'WHOLE ROOM'], FAR = 20;
export const cleanMic = m => ({ m: [0, 1, 2].includes(m.m) ? m.m : 0 });

export class Voice {
  /** net = the room; media = something with getUserMedia (tests pass a stand-in). */
  constructor(net, media = globalThis.navigator && navigator.mediaDevices) { this.net = net; this.media = media; this.mode = 0; this.stream = null; this.calls = new Map(); this.sound = null; this.status = 'OFF'; this.level = 0; this.quick = 0; this.floor = 0.004; this.hush = 0; this.sent = 0; this.got = 0; this.index = 0; this.near = []; this.told = ''; this.hushed = false; }
  /** Mutes or unmutes you. The microphone stays open, but nothing leaves the headset. */
  hushUp() { if (!this.mode) return 'VOICE CHAT IS OFF'; this.hushed = !this.hushed; return this.hushed ? 'YOU ARE MUTED' : 'PEOPLE CAN HEAR YOU AGAIN'; }

  /** mode: 0 off, 1 only people near you hear you, 2 the whole room does. Returns false if the microphone was refused. */
  async set(mode) {
    this.want = mode; this.hushed = false; if (!mode) { this.mode = 0; this.close(); this.status = 'OFF'; this.tell(true); return true; }
    if (!this.stream) {
      if (!this.media || !this.media.getUserMedia) { this.status = 'THIS BROWSER HAS NO MICROPHONE ACCESS'; return false; } this.status = 'ASKING FOR THE MICROPHONE...';
      try { const s = await this.media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!this.want) { s.getTracks().forEach(t => t.stop()); return true; } this.stream = s; } catch (e) { this.status = e && e.name === 'NotFoundError' ? 'NO MICROPHONE WAS FOUND' : 'TAKE THE GAME OUT OF VR, PULL THE TRIGGER AND CHOOSE ALLOW'; this.mode = 0; this.want = 0; return false; }
    }
    this.mode = this.want; this.status = 'ON'; this.tell(true); return true;
  }
  close() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; for (const n of this.chain || []) try { n.disconnect(); } catch (e) { /* fine */ } this.chain = null; this.level = this.quick = 0; }
  drop(id) { const c = this.calls.get(id); if (!c) return; this.calls.delete(id); for (const n of [c.beak, c.ear, c.gain, c.pan]) if (n) try { n.disconnect(); } catch (e) { /* fine */ } }
  /** Tells the others whether your microphone is on. */
  tell(force) { const n = this.net, key = `${n.me}/${this.mode}`; if (!n.online || (!force && key === this.told)) return; this.told = key; n.send({ t: 'mic', m: this.mode }); }

  /** Connects the microphone to the part that cuts it into packets. */
  async listen() {
    const x = this.sound && this.sound.context; if (!x || this.chain || this.starting || !this.stream) return; this.starting = true; const ok = await prepare(x), s = this.stream; this.starting = false; if (!ok) { this.status = 'THIS BROWSER CANNOT SEND SOUND'; return; } if (!s || this.chain) return;
    const src = x.createMediaStreamSource(s), cut = [0, 1].map(() => { const f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = RATE * 0.42; return f; }), rumble = x.createBiquadFilter(), ear = new AudioWorkletNode(x, 'pearrot-ear', { numberOfOutputs: 1 }), silent = x.createGain(); rumble.type = 'highpass'; rumble.frequency.value = 90; silent.gain.value = 0;
    src.connect(rumble); rumble.connect(cut[0]); cut[0].connect(cut[1]); cut[1].connect(ear); ear.connect(silent); silent.connect(x.destination); /* a node that leads nowhere is never run */ ear.port.onmessage = ({ data }) => this.spoke(data); this.chain = [src, rumble, ...cut, ear, silent];
  }
  /** A tenth of a second from your own microphone. */
  spoke(samples) {
    if (this.hushed) { this.level = 0; this.hush = 0; this.index = 0; this.held = null; return; } let s = 0; for (const v of samples) s += v * v; const l = Math.sqrt(s / samples.length); this.level = l; this.fresh = 0.16; this.floor += (l - this.floor) * (l < this.floor ? 0.3 : 0.008); // floor = how loud your room is when you say nothing
    const talking = l > Math.max(this.floor * 2.2, 0.008); this.hush = talking ? 5 : this.hush - 1; if (this.hush <= 0 || !this.mode || !this.net.online) { this.index = 0; this.held = samples; return; }
    const to = this.mode === 2 ? [0] : this.near; if (!to.length) return; for (const q of this.held ? [this.held, samples] : [samples]) { const p = pack(q, this.index); this.index = p.index; this.net.send({ t: 'v', d: p.text, to }); this.sent++; } this.held = null; // held = the moment just before you began, so the start of a word is never lost
  }

  /** Speech has arrived from player id. */
  hear(id, text) {
    const d = cleanTalk(text); if (!d || !this.net.players.has(id) || this.net.hidden.has(id) || this.net.muted.has(id)) return; this.got++; let c = this.calls.get(id); if (!c) this.calls.set(id, (c = { level: 0, quick: 0, early: [] })); const s = unpack(d); c.ago = 0; if (c.beak) c.beak.port.postMessage(s, [s.buffer]); else if (c.early.length < 5) c.early.push(s); this.wire(c);
  }
  /** Plays somebody's voice from where they are standing. */
  async wire(c) {
    const x = this.sound && this.sound.context; if (!x || c.beak || c.wiring) return; c.wiring = true; if (!(await prepare(x)) || ![...this.calls.values()].includes(c)) return;
    c.beak = new AudioWorkletNode(x, 'pearrot-beak', { numberOfInputs: 0, outputChannelCount: [1] }); c.gain = x.createGain(); c.gain.gain.value = 0; c.pan = x.createPanner(); c.pan.panningModel = 'HRTF'; c.pan.distanceModel = 'inverse'; c.pan.refDistance = 1.3; c.pan.rolloffFactor = 1.1; c.ear = x.createAnalyser(); c.ear.fftSize = 256; c.beak.connect(c.ear); c.beak.connect(c.gain); c.gain.connect(c.pan); c.pan.connect(this.sound.voices || this.sound.master || x.destination); for (const s of c.early.splice(0)) c.beak.port.postMessage(s, [s.buffer]);
  }
  loud(a) { const b = this.buf || (this.buf = new Uint8Array(256)); a.getByteTimeDomainData(b); let s = 0; for (let i = 0; i < 256; i += 2) { const v = (b[i] - 128) / 128; s += v * v; } return Math.sqrt(s / 128); }
  /** With your own voice off you still hear friends in a private room, but never strangers in a public one. */
  get hears() { return this.mode > 0 || !(this.net.room && this.net.room.open); }

  /**
   * Every frame. me = your head; where(id) -> head or null; rule(id, mode) -> 'near', 'all' or 'none'.
   */
  update(dt, me, where, rule) {
    const n = this.net; this.tell(); this.listen(); this.fresh = (this.fresh || 0) - dt; const now = this.stream && this.fresh > 0 && this.hush > 0 ? this.level : 0; this.quick += (now - this.quick) * (1 - Math.exp(-(now > this.quick ? 30 : 12) * dt));
    this.near = []; for (const id of n.players.keys()) { const at = where(id), d = at ? Math.hypot(...at.map((v, i) => v - me[i])) : 999; if (d < FAR + 3 || rule(id, 1) === 'all') this.near.push(id); } const x = this.sound && this.sound.context;
    for (const [id, c] of this.calls) {
      const p = n.players.get(id); if (!p || n.hidden.has(id) || n.muted.has(id) || (c.ago += dt) > 30) { this.drop(id); continue; } if (!c.beak) continue; const at = where(id), r = at ? rule(id, p.mic ? p.mic.m : 1) : 'none', d = at ? Math.hypot(...at.map((v, i) => v - me[i])) : 99, full = r === 'all', gain = r === 'none' ? 0 : full ? 1.3 : d > FAR ? 0 : 2 * Math.min(1, (FAR - d) / 6); c.hearing = gain; c.gain.gain.setTargetAtTime(this.hears ? gain : 0, x.currentTime, 0.08); { const l = this.loud(c.ear); c.level = c.level * 0.85 + l * 0.15; c.quick += (l - c.quick) * 0.45; }
      const q = full ? me.map((v, i) => v + (at[i] - v) / Math.max(d, 0.5)) : at || me; if (c.pan.positionX) { c.pan.positionX.value = q[0]; c.pan.positionY.value = q[1]; c.pan.positionZ.value = q[2]; } else c.pan.setPosition(...q);
    }
  }
  /** How far open somebody's mouth should be, 0 to 1, from how loud they are right now. */
  mouthOf(level) { return Math.min(Math.max((level - 0.014) * 10, 0), 1); }
  mouth(id) { const c = this.calls.get(id); return c && c.hearing > 0 ? this.mouthOf(c.quick || 0) : 0; }
  get own() { return this.stream ? this.mouthOf(this.quick || 0) : 0; }
  talking(id) { const c = this.calls.get(id); return !!c && c.level > 0.03 && c.hearing > 0; }
}
