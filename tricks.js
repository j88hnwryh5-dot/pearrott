// What an owner's SOUNDBOARD and GHOST pages can do, and the checks on requests that arrive from outside. No graphics: see haunt.js.
/** id -> [name on the button, recording, loudness, speed]. */
export const BOARD = {
  scream: ['SCREAM', 'scream', 0.9, 1], growl: ['GROWL', 'growl', 1.3, 0.9], howl: ['HOWL', 'howl', 1.1, 1], groan: ['GROAN', 'groan', 1.2, 0.85], whisper: ['WHISPERS', 'whisper', 1.5, 1], breath: ['BREATHING', 'breath', 1.6, 0.8], heart: ['HEARTBEAT', 'heart', 1.3, 0.9], bones: ['BONES', 'bones', 1.3, 0.9],
  steps: ['FOOTSTEPS', 'claw', 1.3, 0.8], creak: ['CREAK', 'creak', 1.4, 0.9], scratch: ['SCRATCH', 'scratch', 1.1, 0.9], rustle: ['RUSTLING', 'bushes', 1.4, 1], strings: ['VIOLINS', 'strings', 0.8, 1], boom: ['BOOM', 'boom', 0.9, 1], monster: ['HURT GIANT', 'hurt', 1.1, 0.75],
};
export const WHERE = ['behind', 'around', 'me'], TRICKS = ['ghost', 'sound', 'steps', 'tap', 'flicker', 'dark', 'pears', 'figure', 'words'];
export const WORDS = ['GET OUT', 'I SEE YOU', 'BEHIND YOU', 'YOU ARE NOT ALONE', 'DO NOT LOOK BACK', 'IT KNOWS YOUR NAME'];

/** A request that arrived from outside, checked. Returns null if it makes no sense. */
export function cleanTrick(m) { if (!m || !TRICKS.includes(m.a)) return null; return { t: 'spook', a: m.a, who: Math.min(Math.max(m.who | 0, 0), 9999), n: m.a === 'sound' ? (Object.hasOwn(BOARD, m.n) ? m.n : 'whisper') : Math.min(Math.max(m.n | 0, 0), WORDS.length - 1), w: WHERE.includes(m.w) ? m.w : 'behind' }; }

/** How bright the lamps are, t seconds into a flicker. Under two flashes a second, so it is safe for people sensitive to flashing. */
export const flickerAt = t => (t < 0 || t > 3.3 ? 1 : Math.floor(t / 0.3) % 2 ? 0.75 : 0.1);
