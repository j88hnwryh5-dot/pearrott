// Gets one area ready in the background, so you can already be playing in the lobby while the rest grows.
import { loadMap, useMap } from './level.js';
import { buildScenery } from './scenery.js';
import { World } from './world.js';
import { Store } from './store.js';
import { setLean, lean } from './lean.js';
import { rawParts } from './beasts.js';
import { rawTorn } from './gore.js';
import { rawInsides } from './wounds.js';
import { figureParts } from './shapes-new.js';
import { toolFigures } from './shapes-tools.js';

let world = null, store;
/** Hands the area over without copying it. */
function send(id, { made, nav }, saved) {
  const keep = new Set(); for (const m of [...made.tiles, ...made.grass, made.lanterns]) if (m) for (const v of Object.values(m)) if (v && v.buffer) keep.add(v.buffer);
  postMessage({ id, made, nav, saved }, [...keep]);
}
onmessage = async ({ data: { id, cell, version, done, light } }) => {
  setLean(light);
  if (done) { if (store) await store.settled(); return close(); } // never stop halfway through saving
  try {
    if (id.startsWith('body-')) { const meshes = id === 'body-figures' ? { ...figureParts(), ...toolFigures() } : id === 'body-torn' ? rawTorn() : id === 'body-insides' ? rawInsides() : rawParts(id.slice(5)), keep = []; for (const m of Object.values(meshes)) for (const v of Object.values(m)) if (v && v.buffer && !keep.includes(v.buffer)) keep.push(v.buffer); return postMessage({ id, meshes }, keep); } // monsters and carved figures: quick to make, so they are not kept
    if (store === undefined) store = await Store.open(version);
    const key = `${id}@${cell}${lean.on ? '~' : ''}`, kept = store && await store.get(key); if (kept && kept.made && kept.made.tiles) return send(id, kept, true);
    world = world || new World(); const zone = world.zones.find(z => z.id === id), map = id === 'hub' ? world.hub : id === 'lower' ? world.makeLower() : zone.map; useMap(map);
    const made = await buildScenery(cell, p => postMessage({ id, progress: p }), zone ? world.moon(zone) : undefined), area = { made, nav: zone ? { ...map.getNav() } : null };
    if (store) store.put(key, area); send(id, area, false);
  } catch (e) { postMessage({ id, error: e.message }); }
};
