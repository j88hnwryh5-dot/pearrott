// Builds one area in the background, so you can already be playing in the lobby while the rest grows.
import { loadMap, useMap } from './level.js';
import { buildScenery } from './scenery.js';
import { World } from './world.js';

let world = null;
onmessage = async ({ data: { id, cell } }) => {
  try {
    world = world || new World(); const zone = world.zones.find(z => z.id === id), map = id === 'hub' ? world.hub : zone.map; useMap(map);
    const made = await buildScenery(cell, p => postMessage({ id, progress: p }), zone ? world.moon(zone) : undefined), nav = zone ? { ...map.getNav() } : null, keep = new Set();
    for (const m of [...made.tiles, made.grass, made.lanterns]) if (m) for (const v of Object.values(m)) if (v && v.buffer) keep.add(v.buffer);
    postMessage({ id, made, nav }, [...keep]);
  } catch (e) { postMessage({ id, error: e.message }); }
};
