// Chooses the map. Everything else asks this file about "the level" without caring which one it is.
import { noise, makeRandom } from './math.js';
import { Nav } from './nav.js';
import { reach, spotIn } from './map-more.js';
import { orchard } from './map-orchard.js';
import { addDens } from './map-dens.js';
import { dress } from './map-dress.js';
import { pizzeria, mansion } from './map-indoor.js';
import { circus, carnival } from './map-fair.js';
import { forest, caves } from './map-wild.js';
import { hospital } from './map-hospital.js';
import { harbour } from './map-harbour.js';
import { museum } from './map-museum.js';
import { peak } from './map-peak.js';
import { subway } from './map-subway.js';
import { swamp } from './map-swamp.js';

export const MAPS = { orchard, circus, pizzeria, mansion, forest, carnival, caves, hospital, harbour, museum, peak, subway, swamp };
export const MAP_NAMES = { orchard: 'Orchard', circus: 'Circus', pizzeria: 'Pizzeria', mansion: 'Mansion', forest: 'Forest', carnival: 'Carnival', caves: 'Caves', hospital: 'Hospital', harbour: 'Harbour', museum: 'Museum', peak: 'Peak', subway: 'Subway', swamp: 'Swamp' };
export const MOON = (() => { const v = [0.5, 0.74, 0.45], l = Math.hypot(...v); return v.map(n => n / l); })();
export const LANTERN_COLOR = [1.0, 0.52, 0.17];
export let MAP = null;

/** Builds one map's shapes, without making it the current one. */
export function makeMap(id) {
  const m = (MAPS[id] || orchard)(), k = m.kit;
  if (k) {
    const box = m.box, edge = m.radius ? (x, y, z) => m.radius - reach(x, z, m.long) : (x, y, z) => Math.min(x - box[0][0], box[1][0] - x, y - box[0][1], box[1][1] - y, z - box[0][2], box[1][2] - z);
    Object.assign(m, { ground: k.ground || (() => 0), distance: (x, y, z) => k.distance(x, y, z), solid: (x, y, z) => Math.min(k.distance(x, y, z), edge(x, y, z)), lanterns: k.lanterns, pears: k.pears, hides: k.hides });
    if (m.grass) m.grassSpots = () => { const rnd = makeRandom(11), out = []; for (let t = 0; out.length < m.grass.count && t < m.grass.count * 8; t++) { const [x, z] = spotIn(rnd, m.grass.radius, m.long || 0), y = m.ground(x, z); if (z > m.gate[1] - 1 && Math.abs(x - m.gate[0]) < 1.4) continue; if (noise(x * 0.6, y, z * 0.6) + rnd() * 0.35 < 0.52 || k.distance(x, y + 0.2, z) < 0.13) continue; let roof = y + 0.3; while (roof < y + 3.2 && k.distance(x, roof, z) > 0.1) roof += 0.25; if (roof < y + 3.2) continue; // nothing grows indoors
      if ((m.grass.skip || []).some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) continue; out.push([x, y - 0.02, z, 0.13 + Math.pow(rnd(), 2) * 0.3, rnd() * 6.283, rnd()]); } return out; };
  }
  addDens(m); dress(m);
  m.getNav = () => m.nav.nodes ? m.nav : (m.nav = new Nav(m.navRadius ? (x, y, z) => Math.min(m.solid(x, y, z), m.navRadius + 0.4 - reach(x, z, m.long)) : m.solid, m.nav));
  return m;
}
/** Used while building scenery and in tests, which deal with one map at a time. */
export const useMap = m => (MAP = m), loadMap = id => (MAP = makeMap(id));
export const groundHeight = (x, z) => MAP.ground(x, z);
export const worldDistance = (x, y, z) => MAP.distance(x, y, z);
export const solidDistance = (x, y, z) => MAP.solid(x, y, z);
loadMap('orchard');
