// Every kind of monster that can haunt a map in regular play, and how each one behaves. No graphics here.
// They all share one brain (hunter.js); these numbers and switches are what make them feel different.

/** What the MONSTERS page can be set to. 'random' picks a new one for every map, every visit. */
export const WHICH = ['random', 'hunter', 'blind', 'reaper', 'scare', 'rotten', 'matron', 'drowned', 'gunner', 'cook', 'plumber', 'joiner', 'mummy', 'doll', 'yeti', 'spider', 'logger', 'stoker', 'keeper', 'mimic', 'none'];
/** The order matters: it is how a kind is sent to other headsets. */
export const KINDS = ['hunter', 'blind', 'reaper', 'scare', 'rotten', 'matron', 'drowned', 'gunner', 'cook', 'plumber', 'joiner', 'mummy', 'doll', 'yeti', 'spider', 'logger', 'stoker', 'keeper'];
/** Older saves and older rooms used other words. */
export const cleanWhich = w => (w === 'both' ? 'random' : w === 'monster' ? 'hunter' : WHICH.includes(w) ? w : 'random');

/**
 * name and tip are shown when it arrives. times multiplies the normal numbers in settings.js, set replaces them.
 * neck = how far its head is above its middle. body = its solid parts, as [from, to, thickness] below its eyes.
 * Switches: sightless (only hears), statue ('stalk' freezes while it stalks, 'always' whenever anybody looks), veil (fades away), hop,
 * motion (only sees you move), scent (every so often it simply knows where you are), copycat (moves only while you do), rush (lowers its head and charges in a straight line), drops (comes down from above on a thread), opens (cuts hiding places open), special (what it does with its tool: see specials.js).
 */
export const KIND = {
  hunter: { name: 'THE MONSTER', tip: 'IT FREEZES WHEN YOU STARE, BUT NOT FOR LONG', times: {}, set: { statue: 'stalk' } },
  blind: { name: 'THE BLIND ONE', tip: 'IT CANNOT SEE. DO NOT MAKE A SOUND', times: { hearingRange: 1.9, huntSpeed: 1.12, loseTime: 0.7 }, set: { statue: '', sightless: true, standHeight: 0.6, neck: 0.95, maxStretch: 0.9, body: [[0, -0.1, 0.16], [-0.35, -0.95, 0.2]] } },
  reaper: { name: 'THE REAPER', tip: 'IT CAN TURN INVISIBLE. STAY OUT OF REACH OF THE SCYTHE', times: { stalkSpeed: 1.25, huntSpeed: 0.97 }, set: { statue: '', veil: true, special: 'scythe', standHeight: 0.56, neck: 0.89, maxStretch: 6, growSpeed: 0.55, body: [[0, -0.05, 0.19], [-0.3, -1.05, 0.22]] } },
  scare: { name: 'THE SCARECROW', tip: 'IT ONLY MOVES WHEN NOBODY IS LOOKING', times: { huntSpeed: 1.75, stalkSpeed: 1.9, searchSpeed: 1.6, angerSpeed: 0.6, sightRange: 1.3, leapRest: 3 }, set: { statue: 'always', standHeight: 0.56, neck: 0.94, maxStretch: 4, growSpeed: 0.8, burrowAfter: 60, body: [[0.05, -0.1, 0.17], [-0.3, -0.85, 0.19]] } },
  rotten: { name: 'THE ROTTEN ONE', tip: 'IT HOPS. MOVE WHILE IT GATHERS ITSELF', times: { huntSpeed: 1.25, searchSpeed: 1.2, turnSpeed: 1.2, stunTime: 1.5 }, set: { statue: '', hop: 1.15, standHeight: 0.5, neck: 0.45, maxStretch: 1.5, body: [[0.15, -0.1, 0.27], [-0.3, -0.42, 0.44]] } },
  matron: { name: 'THE MATRON', tip: 'SHE ONLY SEES YOU MOVE. HER NEEDLE PUTS WINGS TO SLEEP', times: { huntSpeed: 1.3, searchSpeed: 1.15, sightRange: 1.25, loseTime: 0.35, hearingRange: 0.8, turnSpeed: 1.2 }, set: { statue: '', motion: true, special: 'needle', standHeight: 0.56, neck: 0.89, maxStretch: 4, growSpeed: 0.6, body: [[0, -0.05, 0.15], [-0.3, -1.05, 0.2]] } },
  drowned: { name: 'THE DROWNED ONE', tip: 'SLOW, BUT HE NEVER STOPS. DO NOT LET HIM THROW THE HOOK', times: { huntSpeed: 0.7, stalkSpeed: 0.95, searchSpeed: 0.85, angerSpeed: 0.35, loseTime: 7, sightRange: 1.5, hearingRange: 1.3, stunTime: 0.45, burrowAfter: 4, leapRest: 9 }, set: { statue: '', standHeight: 0.58, neck: 0.9, maxStretch: 2.5, growSpeed: 0.4, special: 'hook', body: [[0, -0.05, 0.22], [-0.35, -1.05, 0.29]] } },
  gunner: { name: 'THE GUNSLINGER', tip: 'WHEN THE RED LINE FINDS YOU, MOVE', times: { huntSpeed: 0.85, sightRange: 1.7, stalkSpeed: 1.1, leapRest: 2 }, set: { statue: '', special: 'gun', standHeight: 0.56, neck: 0.9, maxStretch: 2.5, growSpeed: 0.5, body: [[0, -0.05, 0.17], [-0.3, -1.05, 0.23]] } },
  cook: { name: 'THE FRY COOK', tip: 'HE FLIPS YOU FIRST. FLY AWAY BEFORE YOU LAND', times: { huntSpeed: 1.08, hearingRange: 1.2, leapRest: 4 }, set: { statue: '', special: 'flip', standHeight: 0.56, neck: 0.9, maxStretch: 2.5, growSpeed: 0.5, body: [[0, -0.05, 0.19], [-0.3, -1.05, 0.28]] } },
  plumber: { name: 'THE PLUMBER', tip: 'HIS PLUNGER PULLS YOU IN. FLAP TO TEAR IT OFF', times: { huntSpeed: 0.95, searchSpeed: 1.15, leapRest: 3 }, set: { statue: '', special: 'plunge', standHeight: 0.56, neck: 0.89, maxStretch: 3, growSpeed: 0.6, body: [[0, -0.05, 0.18], [-0.3, -1.05, 0.23]] } },
  joiner: { name: 'THE CARPENTER', tip: 'WHEN HE LIFTS THE HAMMER, GET OFF THE GROUND', times: { huntSpeed: 0.9, angerSpeed: 0.8, stunTime: 0.8, leapRest: 4 }, set: { statue: '', special: 'slam', standHeight: 0.58, neck: 0.92, maxStretch: 2.5, growSpeed: 0.5, body: [[0, -0.05, 0.19], [-0.3, -1.05, 0.28]] } },
  mummy: { name: 'THE MUMMY', tip: 'HE IS SLOW, BUT HE ALWAYS KNOWS WHERE YOU ARE. KEEP MOVING', times: { huntSpeed: 0.68, searchSpeed: 1.05, stalkSpeed: 0.95, angerSpeed: 0.4, loseTime: 3, stunTime: 1.3, burrowAfter: 5, leapRest: 5 }, set: { statue: '', scent: 9, standHeight: 0.56, neck: 0.89, maxStretch: 3, growSpeed: 0.35, body: [[0, -0.05, 0.16], [-0.3, -1.05, 0.2]] } },
  doll: { name: 'THE DOLL', tip: 'SHE ONLY MOVES WHEN YOU MOVE. STAND STILL, BUT NOT FOR TOO LONG', times: { huntSpeed: 1.35, stalkSpeed: 1.5, searchSpeed: 1.3, sightRange: 1.2, leapRest: 2, loseTime: 1.4 }, set: { statue: 'copycat', burrowAfter: 70, standHeight: 0.5, neck: 0.8, maxStretch: 3, growSpeed: 0.7, body: [[0, -0.05, 0.16], [-0.3, -0.9, 0.24]] } },
  spider: { name: 'THE SPIDER', tip: 'IT DROPS FROM ABOVE. IF IT WEBS YOU, SHAKE YOUR WINGS', times: { huntSpeed: 1.12, stalkSpeed: 1.35, searchSpeed: 1.3, turnSpeed: 1.4, sightRange: 1.1, loseTime: 1.3, burrowAfter: 0.6, leapRest: 2 }, set: { statue: '', drops: true, special: 'web', standHeight: 0.52, neck: 0.42, maxStretch: 3, growSpeed: 1.1, body: [[0, -0.1, 0.17], [-0.2, -0.3, 0.26]] } },
  logger: { name: 'THE LUMBERJACK', tip: 'HIS CHAINSAW CUTS HIDING PLACES OPEN. KEEP RUNNING', times: { huntSpeed: 0.98, hearingRange: 1.15, searchSpeed: 1.2, leapRest: 4, loseTime: 1.5 }, set: { statue: '', opens: true, special: 'saw', standHeight: 0.57, neck: 0.91, maxStretch: 2.5, growSpeed: 0.5, body: [[0, -0.05, 0.19], [-0.3, -1.05, 0.28]] } },
  stoker: { name: 'THE STOKER', tip: 'HE BREATHES FIRE. THE FLOOR KEEPS BURNING, SO STAY OFF IT', times: { huntSpeed: 0.8, sightRange: 1.3, searchSpeed: 0.95, stunTime: 0.8, leapRest: 5 }, set: { statue: '', special: 'flame', standHeight: 0.57, neck: 0.91, maxStretch: 2.5, growSpeed: 0.45, body: [[0, -0.05, 0.2], [-0.3, -1.05, 0.28]] } },
  keeper: { name: 'THE BEEKEEPER', tip: 'HIS BEES FOLLOW YOU. HIDE, SWIM, OR FLY UNTIL THEY TIRE', times: { huntSpeed: 0.78, sightRange: 1.45, stalkSpeed: 1.05, leapRest: 5 }, set: { statue: '', special: 'bees', standHeight: 0.57, neck: 0.91, maxStretch: 2.5, growSpeed: 0.45, body: [[0, -0.05, 0.2], [-0.3, -1.05, 0.27]] } },
  yeti: { name: 'THE YETI', tip: 'WHEN HE ROARS, HE CHARGES. STEP ASIDE AND LET HIM HIT THE WALL', times: { huntSpeed: 0.92, hearingRange: 1.25, turnSpeed: 0.8, stunTime: 0.7, leapRest: 3 }, set: { statue: '', rush: 4.5, standHeight: 0.6, neck: 0.92, maxStretch: 2.5, growSpeed: 0.45, body: [[0, -0.05, 0.22], [-0.3, -1.05, 0.38]] } },
};
/** The monster numbers for one kind. s = the numbers after the difficulty has been mixed in. */
export function shaped(s, kind) { const k = KIND[kind] || KIND.hunter, out = { ...s, kind: KIND[kind] ? kind : 'hunter', ...k.set }; for (const n in k.times) out[n] = s[n] * k.times[n]; return out; }

/** Picks what lives in a map this time. ready = kinds whose bodies have been built, last = what was there before. */
export function roll(rnd, ready = KINDS, last = '') { const list = [...KINDS.filter(k => ready.includes(k)), 'mimic'].filter(k => k !== last); return list[Math.floor(rnd() * list.length)] || 'hunter'; }
