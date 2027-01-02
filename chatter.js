// Squeezes speech small enough to send like any other message, and plays it back smoothly at the other end.
// IMA ADPCM: four bits for each sample. Every packet stands alone, so a lost one is only a tiny gap.
export const RATE = 12000, CHUNK = 1200; // samples a second, and samples in each packet (a tenth of a second)
const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], TURN = [-1, -1, -1, -1, 2, 4, 6, 8], within = (v, a, b) => (v < a ? a : v > b ? b : v);

/** One step of the decoder, shared by both ends so they never drift apart. s = { value, index }. */
function step(s, code) { const size = STEPS[s.index]; let d = size >> 3; if (code & 1) d += size >> 2; if (code & 2) d += size >> 1; if (code & 4) d += size; s.value = within(s.value + (code & 8 ? -d : d), -32768, 32767); s.index = within(s.index + TURN[code & 7], 0, 88); return s.value; }

/** samples = numbers from -1 to 1. index = where the last packet left off. Returns { text, index }. */
export function pack(samples, index = 0) {
  const n = samples.length & ~1, out = new Uint8Array(3 + n / 2), s = { value: Math.round(within(samples[0], -1, 1) * 32767), index }; out[0] = s.value & 255; out[1] = (s.value >> 8) & 255; out[2] = index;
  for (let i = 0; i < n; i++) { const want = within(samples[i], -1, 1) * 32767, size = STEPS[s.index]; let d = want - s.value, code = 0; if (d < 0) { code = 8; d = -d; } if (d >= size) { code |= 4; d -= size; } if (d >= size >> 1) { code |= 2; d -= size >> 1; } if (d >= size >> 2) code |= 1; step(s, code); out[3 + (i >> 1)] |= i & 1 ? code << 4 : code; }
  let t = ''; for (let i = 0; i < out.length; i++) t += String.fromCharCode(out[i]); return { text: btoa(t), index: s.index };
}
export function unpack(text) {
  const t = atob(text), out = new Float32Array((t.length - 3) * 2), v = t.charCodeAt(0) | (t.charCodeAt(1) << 8), s = { value: v > 32767 ? v - 65536 : v, index: within(t.charCodeAt(2), 0, 88) };
  for (let i = 0; i < out.length; i++) { const b = t.charCodeAt(3 + (i >> 1)); out[i] = step(s, i & 1 ? b >> 4 : b & 15) / 32768; } return out;
}
/** Only ever accepts something that could be one packet of speech. */
export const cleanTalk = d => (typeof d === 'string' && d.length >= 16 && d.length <= 1100 && /^[A-Za-z0-9+/]+=*$/.test(d) ? d : '');

// These two small programs run on the browser's audio thread, so speech never stutters when a frame is slow.
const PROGRAMS = `
registerProcessor('pearrot-ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Float32Array(${CHUNK}); this.n = 0; this.sum = 0; this.many = 0; this.at = 0; }
  process(inputs) { const a = inputs[0][0]; if (!a) return true; const pace = ${RATE} / sampleRate; for (let i = 0; i < a.length; i++) { this.sum += a[i]; this.many++; this.at += pace; if (this.at >= 1) { this.at -= 1; this.out[this.n++] = this.sum / this.many; this.sum = this.many = 0; if (this.n === ${CHUNK}) { this.port.postMessage(this.out); this.out = new Float32Array(${CHUNK}); this.n = 0; } } } return true; }
});
registerProcessor('pearrot-beak', class extends AudioWorkletProcessor {
  constructor() { super(); this.queue = []; this.have = 0; this.at = 0; this.going = false; this.last = 0; this.loud = 0; this.port.onmessage = ({ data }) => { this.queue.push(data); this.have += data.length; while (this.have > ${RATE} * 0.7) this.have -= this.queue.shift().length; }; }
  process(_, outputs) { const o = outputs[0][0], pace = ${RATE} / sampleRate; if (!this.going && this.have > ${RATE} * 0.17) this.going = true;
    for (let i = 0; i < o.length; i++) { let v = 0; if (this.going && this.queue.length) { const q = this.queue[0], k = Math.floor(this.at), a = q[k], b = k + 1 < q.length ? q[k + 1] : this.queue[1] ? this.queue[1][0] : a; v = a + (b - a) * (this.at - k); this.at += pace; if (this.at >= q.length) { this.at -= q.length; this.have -= q.length; this.queue.shift(); if (!this.queue.length) { this.going = false; this.have = 0; } } this.loud = Math.min(this.loud + 0.004, 1); } else { v = this.last; this.loud = Math.max(this.loud - 0.004, 0); } this.last = v; o[i] = v * this.loud; } return true; }
});`;
const ready = new WeakMap();
/** Loads those programs into an AudioContext, once. */
export function prepare(context) { if (!ready.has(context)) ready.set(context, context.audioWorklet ? context.audioWorklet.addModule(URL.createObjectURL(new Blob([PROGRAMS], { type: 'text/javascript' }))).then(() => true, e => { console.warn('Voice chat cannot start:', e.message); return false; }) : Promise.resolve(false)); return ready.get(context); }
