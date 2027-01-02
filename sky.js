// Night sky, moon, lights, drifting motes and the mirror's glass.
import { MOON } from './level.js';
import { inject } from './materials.js';
import { makeRandom, noise, smoothstep } from './math.js';

/** Mist in linear light: blue outdoors to match the horizon, near black indoors. */
const MIST = [[0.011, 0.012, 0.014], [0.03, 0.062, 0.082]];
/** What the lobby uses instead: warm haze, and soft light from above and below. */
export const COSY = { mist: [0.3, 0.2, 0.115], above: [0.35, 0.31, 0.25], below: [0.3, 0.24, 0.17] }, NIGHT = { above: [0.15, 0.235, 0.34], below: [0.065, 0.075, 0.075] };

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

/** Thin torn clouds, silver near the moon, drifting slowly round. */
function makeClouds() {
  const W = 512, H = 128, px = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = (i / W) * 6.28319, up = (j / H) * 1.45 + 0.04, x = Math.cos(a) * Math.cos(up), y = Math.sin(up), z = Math.sin(a) * Math.cos(up), q = 1 / (y + 0.35), n = (f, o) => noise(x * q * f + 20 + o, 3 + o, z * q * f + 20), v = n(1.1, 0) * 0.5 + n(2.6, 5) * 0.28 + n(6, 9) * 0.15 + n(13, 2) * 0.07, d = smoothstep(0.47, 0.72, v) * smoothstep(0.03, 0.22, y) * (1 - smoothstep(0.93, 1, y)), k = (j * W + i) * 4;
    const thin = 1 - d * 0.55; px[k] = 70 * thin + 14; px[k + 1] = 96 * thin + 18; px[k + 2] = 120 * thin + 24; px[k + 3] = d * 190; }
  const t = new THREE.DataTexture(px, W, H); t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const pos = [], uv = [], idx = [], N = 40, M = 10; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319, up = (j / M) * 1.45 + 0.04; pos.push(Math.cos(a) * Math.cos(up) * 45.5, Math.sin(up) * 45.5, Math.sin(a) * Math.cos(up) * 45.5); uv.push(i / N, j / M); if (i < N && j < M) { const q = j * (N + 1) + i; idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; return m;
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
  const clouds = makeClouds(); clouds.renderOrder = -7.5;
  group.add(dome, stars, moon, clouds); scene.add(group);
  scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(...MIST[0]), 0.03);

  // Three.js divides diffuse light by pi, so intensities are multiplied back up.
  const light = new THREE.DirectionalLight(new THREE.Color().setRGB(0.54, 0.7, 1), 1.15 * Math.PI), target = new THREE.Object3D();
  light.castShadow = true; light.shadow.mapSize.setScalar(2048); light.shadow.bias = -0.0012; light.shadow.normalBias = 0.015;
  let r = 6.5, pixels = 2048; const cam = light.shadow.camera; cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 22; light.target = target;
  const ambient = new THREE.HemisphereLight(new THREE.Color().setRGB(...NIGHT.above), new THREE.Color().setRGB(...NIGHT.below), Math.PI);
  scene.add(light, target, ambient);

  const motes = makePoints(70, () => [(rnd() - 0.5) * 22, 0.2 + rnd() * 3, (rnd() - 0.5) * 22], 0.045, dot, 0xffd28a, 0.55), home = motes.geometry.attributes.position.array.slice(); scene.add(motes);

  return {
    /** Shadow sharpness and reach. */
    setShadows(size, range) { if (!size) { pixels = 0; r = range; light.castShadow = false; if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; } return; } if (size === pixels && range === r) return; pixels = size; r = range; light.shadow.mapSize.setScalar(size); if (light.shadow.map) { light.shadow.map.dispose(); light.shadow.map = null; } cam.left = cam.bottom = -r; cam.right = cam.top = r; if (cam.updateProjectionMatrix) cam.updateProjectionMatrix(); },
    /** air = from World.air(). open = can you see outdoors from here? */
    setAir(air, open) {
      const o = air.outside, warm = air.warm || 0, blend = (a, b) => a.map((v, i) => v + (b[i] - v) * warm), mix = blend(MIST[0].map((v, i) => v + (MIST[1][i] - v) * o), COSY.mist); ambient.color.setRGB(...blend(NIGHT.above, COSY.above)); ambient.groundColor.setRGB(...blend(NIGHT.below, COSY.below)); if (air.low) mix.forEach((v, i) => { mix[i] = v * 0.3; }); if (air.water) mix.splice(0, 3, 0.008, 0.032, 0.034); scene.fog.color.setRGB(...mix); scene.fog.density = air.fog; renderer.setClearColor(scene.fog.color, 1); group.visible = open && !air.water;
      light.intensity = (0.22 * (1 - warm) + 0.93 * o) * Math.PI; light.castShadow = pixels > 0 && o > 0.3; ambient.intensity = air.ambient * Math.PI;
    },
    update(time, head) {
      group.position.set(head[0], 0, head[2]); clouds.rotation.set(0, time * 0.0035, 0);
      const snap = (2 * r) / (pixels || 1024) * 8, x = Math.round(head[0] / snap) * snap, z = Math.round(head[2] / snap) * snap; // stops shadow edges shimmering
      target.position.set(x, head[1] - 0.5, z); light.position.set(x + MOON[0] * 11, head[1] - 0.5 + MOON[1] * 11, z + MOON[2] * 11); motes.position.set(Math.round(head[0] / 22) * 22, 0, Math.round(head[2] / 22) * 22);
      const a = motes.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, home[i * 3] + Math.sin(time * 0.23 + i) * 0.6, home[i * 3 + 1] + Math.sin(time * 0.4 + i * 2.1) * 0.22, home[i * 3 + 2] + Math.cos(time * 0.19 + i * 1.3) * 0.6); a.needsUpdate = true;
    },
  };
}

/** The glass of a mirror. facing = [x, z], the way it looks. */
export function addGlass(parent, { at, facing, width, height }) { const m = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.1, height + 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.1, 0.2, 0.24), transparent: true, opacity: 0.22, depthWrite: false })); m.position.set(at[0], height / 2, at[2]); m.rotation.y = Math.atan2(facing[0], facing[1]); parent.add(m); }
/** Dark lakes. Ripples bend the reflection of the nearest lanterns; the flatter you look, the brighter it gets. */
export function addWater(parent, lakes, lanterns, light) {
  const time = { value: 0 }; lakes.forEach(([x, y, z, r], n) => {
    const N = 48, pos = [x, y, z], idx = []; for (let i = 0; i <= N; i++) { const a = (i / N) * 6.28319; pos.push(x + Math.cos(a) * r, y, z + Math.sin(a) * r); if (i < N) idx.push(0, i + 2, i + 1); }
    const near = [...lanterns].sort((a, b) => Math.hypot(a.p[0] - x, a.p[2] - z) - Math.hypot(b.p[0] - x, b.p[2] - z)).slice(0, 3); while (near.length < 3) near.push({ p: [x, y + 50, z], power: 0 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere();
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.onBeforeCompile = s => {
      near.forEach((l, i) => { s.uniforms['lamp' + i] = { value: new THREE.Vector3(...l.p) }; s.uniforms['bright' + i] = { value: l.power }; }); s.uniforms.waterTime = time; s.uniforms.lanternLight = light;
      s.vertexShader = inject(s.vertexShader, 'common', 'varying vec3 vAt; varying vec3 vToEye;'); s.vertexShader = inject(s.vertexShader, 'begin_vertex', 'vAt = position; vToEye = -(transpose(mat3(modelViewMatrix)) * modelViewMatrix[3].xyz) - position;');
      s.fragmentShader = inject(s.fragmentShader, 'common', `varying vec3 vAt; varying vec3 vToEye; uniform float waterTime; uniform float lanternLight; uniform vec3 lamp0; uniform vec3 lamp1; uniform vec3 lamp2; uniform float bright0; uniform float bright1; uniform float bright2;
        vec3 lampOn(vec3 lamp, float bright, vec3 mirror) { vec3 d = lamp - vAt; float l = length(d), c = max(dot(mirror, d / l), 0.0); return vec3(1.0, 0.55, 0.2) * bright * (pow(c, 260.0) * 1.3 + pow(c, 28.0) * 0.1) / (1.0 + l * l * 0.06); }`);
      s.fragmentShader = inject(s.fragmentShader, 'opaque_fragment', `vec3 eye = normalize(vToEye); float t = waterTime; vec2 q = vAt.xz;
        vec2 slope = vec2(cos(q.x * 5.1 + t * 0.9 + sin(q.y * 3.3)), cos(q.y * 4.3 - t * 0.8 + sin(q.x * 2.9))) * 0.045 + vec2(cos(q.x * 13.0 - q.y * 7.0 + t * 1.9), cos(q.y * 12.0 + q.x * 6.0 - t * 1.7)) * 0.03; vec3 n = normalize(vec3(slope.x, 1.0, slope.y)), mirror = reflect(-eye, n); float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, eye), 0.0), 5.0);
        gl_FragColor.rgb = vec3(0.003, 0.011, 0.014) + vec3(0.03, 0.045, 0.055) * fres + (lampOn(lamp0, bright0, mirror) + lampOn(lamp1, bright1, mirror) + lampOn(lamp2, bright2, mirror)) * lanternLight * (0.25 + fres); gl_FragColor.a = mix(0.72, 0.97, fres);`);
    }; m.customProgramCacheKey = () => 'pearrot-water'; const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; parent.add(mesh); });
  return now => { time.value = now; };
}
