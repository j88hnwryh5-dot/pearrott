// Voice chat. Each pair of players who have BOTH turned voice on talk directly to each other (WebRTC, through PeerJS).
// The microphone is never opened until you turn voice on, and turning it off closes it again.
export const VOICE = ['OFF', 'NEARBY', 'WHOLE ROOM'], FAR = 20;
export const cleanMic = m => ({ p: typeof m.p === 'string' && /^[\w-]{1,64}$/.test(m.p) ? m.p : '', m: [0, 1, 2].includes(m.m) ? m.m : 0 });

export class Voice {
  /** net = the room; media = something with getUserMedia (tests pass a stand-in). */
  constructor(net, media = globalThis.navigator && navigator.mediaDevices) { this.net = net; this.media = media; this.mode = 0; this.stream = null; this.calls = new Map(); this.sound = null; this.peer = null; this.status = 'OFF'; this.level = 0; this.told = ''; }

  /** mode: 0 off, 1 only people near you hear you, 2 the whole room does. Returns false if the microphone was refused. */
  async set(mode) {
    this.want = mode; if (!mode) { this.mode = 0; this.close(); this.status = 'OFF'; this.tell(true); return true; }
    if (!this.stream) {
      if (!this.media || !this.media.getUserMedia) { this.status = 'THIS BROWSER HAS NO MICROPHONE ACCESS'; return false; } this.status = 'ASKING FOR THE MICROPHONE...';
      try { const s = await this.media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (!this.want) { s.getTracks().forEach(t => t.stop()); return true; } this.stream = s; } catch (e) { this.status = 'LEAVE VR, THEN PULL THE TRIGGER TO ALLOW IT'; this.mode = 0; this.want = 0; return false; }
    }
    this.mode = this.want; this.status = 'ON'; this.tell(true); return true;
  }
  close() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; for (const id of [...this.calls.keys()]) this.drop(id); this.level = 0; this.meter = null; }
  drop(id) { const c = this.calls.get(id); if (!c) return; this.calls.delete(id); try { c.call.close(); } catch (e) { /* already closed */ } for (const n of [c.gain, c.pan, c.src]) if (n) try { n.disconnect(); } catch (e) { /* fine */ } if (c.tag) { c.tag.srcObject = null; } }
  /** Lets the others know how to reach your microphone. */
  tell(force) { const n = this.net, p = this.peer && this.peer.id, key = `${p}/${this.mode}`; if (!n.online || !p || (!force && key === this.told)) return; this.told = key; n.send({ t: 'mic', p, m: this.mode }); }

  /** Answers a call, but only from somebody in the room, and only while your own voice chat is on. */
  incoming(call) { const p = [...this.net.players.values()].find(q => q.mic && q.mic.p === call.peer); if (!this.stream || !p || this.net.hidden.has(p.id)) { try { call.close(); } catch (e) { /* fine */ } return; } this.hold(p.id, call); call.answer(this.stream); }
  hold(id, call) { this.drop(id); const c = { call, near: 0, level: 0 }; this.calls.set(id, c); const gone = () => { if (this.calls.get(id) === c) this.drop(id); }; call.on('stream', s => { if (!c.stream) { c.stream = s; this.wire(c); } }); call.on('close', gone); call.on('error', gone); }
  /** Plays somebody's voice from where they are standing. */
  wire(c) {
    const x = this.sound && this.sound.context; if (!x || c.src || !c.stream) return; if (globalThis.Audio) { c.tag = new Audio(); c.tag.muted = true; c.tag.srcObject = c.stream; const p = c.tag.play(); if (p && p.catch) p.catch(() => {}); } // Chrome only feeds Web Audio if the stream is also attached to an element
    c.src = x.createMediaStreamSource(c.stream); c.gain = x.createGain(); c.gain.gain.value = 0; c.pan = x.createPanner(); c.pan.panningModel = 'HRTF'; c.pan.distanceModel = 'inverse'; c.pan.refDistance = 1.3; c.pan.rolloffFactor = 1.5; c.ear = x.createAnalyser(); c.ear.fftSize = 256; c.src.connect(c.ear); c.src.connect(c.gain); c.gain.connect(c.pan); c.pan.connect(this.sound.master || x.destination);
  }
  loud(a) { const b = this.buf || (this.buf = new Uint8Array(256)); a.getByteTimeDomainData(b); let s = 0; for (let i = 0; i < 256; i += 2) { const v = (b[i] - 128) / 128; s += v * v; } return Math.sqrt(s / 128); }

  /**
   * Every frame. me = your head; where(id) -> head or null; rule(id, mode) -> 'near', 'all' or 'none'.
   */
  update(dt, me, where, rule) {
    const n = this.net, wire = n.peer && n.peer.line ? (this.want ? n.peer.line() : null) : n.peer; if (wire !== this.peer) { for (const id of [...this.calls.keys()]) this.drop(id); this.peer = wire; this.told = ''; const p = wire; if (p && p.on) p.on('call', c => this.incoming(c)); } this.tell(); if (!this.stream) return;
    const x = this.sound && this.sound.context; if (x && !this.meter) { const s = x.createMediaStreamSource(this.stream); this.meter = x.createAnalyser(); this.meter.fftSize = 256; s.connect(this.meter); } if (this.meter) { const l = this.loud(this.meter); this.quick = (this.quick || 0) + (l - (this.quick || 0)) * 0.45; this.level += (l - this.level) * (l > this.level ? 0.5 : 0.08); }
    this.wait = (this.wait || 0) - dt; const ring = this.wait <= 0; if (ring) this.wait = 2;
    for (const p of n.players.values()) { const on = p.mic && p.mic.p && p.mic.m > 0 && !n.hidden.has(p.id), c = this.calls.get(p.id); if (!on) { if (c) this.drop(p.id); continue; } if (!c && ring && n.me < p.id && this.peer && this.peer.call) { const call = this.peer.call(p.mic.p, this.stream); if (call) this.hold(p.id, call); } } // the longer-standing player rings
    for (const [id, c] of this.calls) {
      const p = n.players.get(id); if (!p) { this.drop(id); continue; } if (!c.src) this.wire(c); if (!c.src) continue; const at = where(id), r = at ? rule(id, p.mic ? p.mic.m : 0) : 'none', d = at ? Math.hypot(...at.map((v, i) => v - me[i])) : 99, full = r === 'all', gain = r === 'none' ? 0 : full ? 1.1 : d > FAR ? 0 : 1.5 * Math.min(1, (FAR - d) / 6), t = x.currentTime; c.gain.gain.setTargetAtTime(gain, t, 0.08); c.hearing = gain; { const now = this.loud(c.ear); c.level = c.level * 0.85 + now * 0.15; c.quick = (c.quick || 0) + (now - (c.quick || 0)) * 0.45; }
      const q = full ? me.map((v, i) => v + (at[i] - v) / Math.max(d, 0.5)) : at || me; if (c.pan.positionX) { c.pan.positionX.value = q[0]; c.pan.positionY.value = q[1]; c.pan.positionZ.value = q[2]; } else c.pan.setPosition(...q);
    }
  }
  /** How far open somebody's mouth should be, 0 to 1, from how loud they are right now. */
  mouthOf(level) { return Math.min(Math.max((level - 0.014) * 8.5, 0), 1); }
  mouth(id) { const c = this.calls.get(id); return c && c.hearing > 0 ? this.mouthOf(c.quick || 0) : 0; }
  get own() { return this.stream ? this.mouthOf(this.quick || 0) : 0; }
  talking(id) { const c = this.calls.get(id); return !!c && c.level > 0.03 && c.hearing > 0; }
}
