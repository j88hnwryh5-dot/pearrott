// The lighter way of drawing, for headsets like the Quest 2. Same maps, same size, same collisions: simpler surfaces and fewer corners.
export const lean = { on: false };
export const setLean = on => { lean.on = !!on; };
/** Is this a headset that needs it? Quest 3 and 3S do not. */
export function slowHeadset(agent = (globalThis.navigator && navigator.userAgent) || '') { return /\bQuest\b/.test(agent) && !/Quest 3/.test(agent); }
/** Every other step from 0 to n, always keeping the last one. */
export function thin(n, least) { const by = n >= least * 2 ? 2 : 1, out = []; for (let i = 0; i < n; i += by) out.push(i); out.push(n); return out; }
