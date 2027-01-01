// Night sky, moon, lights, drifting motes and the mirror's glass.
import { MOON } from './level.js';
import { makeRandom } from './math.js';

/** Mist in linear light: blue outdoors to match the horizon, near black indoors. */
const MIST = [[0.011, 0.012, 0.014], [0.03, 0.062, 0.082]];

export function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, col]) => r.addColorStop(at, col)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

function makeDome() {
  const geo = new THREE.SphereGeometry(50, 32, 20), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const low = [0.03, 0.062, 0.082], high = [0.004, 0.009, 0.02];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(), t = Math.pow(Math.max(v.y, 0), 0.55), halo = Math.pow(Math.max(v.x * MOON[0] + v.y * MOON[1] + v.z * MOON[2], 0), 10) * 0.05;
    for (let a = 0; a < 3; a++) col[i * 3 + a] = low[a] + (high[a] - low[a]) * t + halo * [0.7, 0.95, 1.2][a];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

function makePoints(count, place, size, texture, color, opacity) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(count * 3); for (let i = 0; i < count; i++) pos.set(place(i), i * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: texture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  p.frustumCulled = false; return p;
}

export function makeSky(scene, settings, renderer) {
  const rnd = makeRandom(3), group = new THREE.Group(), dot = glowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
  const dome = makeDome(); dome.renderOrder = -10;
  const stars = makePoints(420, () => { const y = 0.16 + rnd() * 0.84, a = rnd() * 6.283, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 48, y * 48, Math.sin(a) * r * 48]; }, 0.26, dot, 0xbfd6ff, 0.85); stars.renderOrder = -9;
  const moonTex = glowTexture([[0, 'rgba(240,248,255,1)'], [0.23, 'rgba(226,240,255,1)'], [0.255, 'rgba(150,190,220,.34)'], [0.5, 'rgba(110,160,200,.1)'], [1, 'rgba(90,140,180,0)']]);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true })); moon.scale.setScalar(17); moon.position.set(...MOON).multiplyScalar(46); moon.renderOrder = -8;
  group.add(dome, stars, moon); scene.add(group);
  scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(...MIST[0]), 0.03);

  // Three.js divides diffuse light by pi, so intensities are multiplied back up.
  const light = new THREE.DirectionalLight(new THREE.Color().setRGB(0.54, 0.7, 1), 1.15 * Math.PI), target = new THREE.Object3D();
  light.castShadow = true; light.shadow.mapSize.setScalar(settings.shadowMapSize); light.shadow.bias = -0.0012; light.shadow.normalBias = 0.015;
  const cam = light.shadow.camera, r = settings.shadowRange; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 22; light.target = target;
  const ambient = new THREE.HemisphereLight(new THREE.Color().setRGB(0.15, 0.235, 0.34), new THREE.Color().setRGB(0.065, 0.075, 0.075), Math.PI);
  scene.add(light, target, ambient);

  const motes = makePoints(70, () => [(rnd() - 0.5) * 22, 0.2 + rnd() * 3, (rnd() - 0.5) * 22], 0.045, dot, 0xffd28a, 0.55), home = motes.geometry.attributes.position.array.slice(); scene.add(motes);

  return {
    /** air = from World.air(). open = can you see outdoors from here? */
    setAir(air, open) {
      const o = air.outside, mix = MIST[0].map((v, i) => v + (MIST[1][i] - v) * o); scene.fog.color.setRGB(...mix); scene.fog.density = air.fog; renderer.setClearColor(scene.fog.color, 1); group.visible = open;
      light.intensity = (0.22 + 0.93 * o) * Math.PI; light.castShadow = o > 0.3; ambient.intensity = air.ambient * Math.PI;
    },
    update(time, head) {
      group.position.set(head[0], 0, head[2]);
      const snap = (2 * r) / settings.shadowMapSize * 8, x = Math.round(head[0] / snap) * snap, z = Math.round(head[2] / snap) * snap; // stops shadow edges shimmering
      target.position.set(x, head[1] - 0.5, z); light.position.set(x + MOON[0] * 11, head[1] - 0.5 + MOON[1] * 11, z + MOON[2] * 11); motes.position.set(Math.round(head[0] / 22) * 22, 0, Math.round(head[2] / 22) * 22);
      const a = motes.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, home[i * 3] + Math.sin(time * 0.23 + i) * 0.6, home[i * 3 + 1] + Math.sin(time * 0.4 + i * 2.1) * 0.22, home[i * 3 + 2] + Math.cos(time * 0.19 + i * 1.3) * 0.6); a.needsUpdate = true;
    },
  };
}

/** The glass of a mirror. facing = [x, z], the way it looks. */
export function addGlass(parent, { at, facing, width, height }) { const m = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.1, height + 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.1, 0.2, 0.24), transparent: true, opacity: 0.22, depthWrite: false })); m.position.set(at[0], height / 2, at[2]); m.rotation.y = Math.atan2(facing[0], facing[1]); parent.add(m); }
/** Dark still lakes with slowly sliding glints. Returns a function to call each frame. */
export function addWater(parent, lakes) {
  const list = lakes.map(([x, y, z, r]) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = makeRandom(8); g.fillStyle = '#0b2329'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(120,190,200,${0.04 + R() * 0.12})`; g.beginPath(); g.ellipse(R() * 128, R() * 128, 4 + R() * 16, 1 + R() * 3, R() * 3, 0, 6.3); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.78, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); parent.add(m); return t; });
  return time => list.forEach(t => t.offset.set(Math.sin(time * 0.05) * 0.1, time * 0.012));
}
