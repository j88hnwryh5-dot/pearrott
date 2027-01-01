// Materials. Both start from standard Three.js shaders, so fog, shadows and VR all
// keep working, then add PEARROT's baked light, surface grain and lantern glow.
import { grainPixels } from './scenery.js';
import { LANTERN_COLOR } from './level.js';
import { blankPhotos } from './photos.js';

export function toGeometry(mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mesh.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(mesh.col, 3));
  if (mesh.bake) g.setAttribute('bake', new THREE.BufferAttribute(mesh.bake, 4));
  if (mesh.kind) g.setAttribute('kind', new THREE.BufferAttribute(mesh.kind, 1));
  if (mesh.skin) g.setAttribute('skin', new THREE.BufferAttribute(mesh.skin, 1));
  g.setIndex(new THREE.BufferAttribute(mesh.pos.length / 3 < 65536 ? new Uint16Array(mesh.idx) : mesh.idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Splices code after a shader include, and complains loudly if Three.js ever renames it. */
export function inject(source, include, code) {
  const tag = `#include <${include}>`;
  if (!source.includes(tag)) throw new Error('Shader chunk missing: ' + include);
  return source.replace(tag, tag + '\n' + code);
}

/** Tiles, planks, bricks, canvas folds, wallpaper and metal plates, drawn from world position so they cost no textures. */
const PATTERNS = `
float seam(float v, float w) { float f = fwidth(v), d = abs(fract(v - 0.5) - 0.5); return mix(1.0, smoothstep(w - f, w + f, d), clamp(0.5 / (f * 6.0 + 0.001), 0.0, 1.0)); }
float pattern(vec3 p, vec3 n, float kind, float g) {
  if (kind < 0.5 || kind > 6.5) return 1.0; bool floorish = n.y > 0.6; vec2 q = floorish ? p.xz : vec2(n.x > n.z ? p.z : p.x, p.y);
  if (kind < 1.5) { vec2 t = q * 2.2; vec2 c = floor(t); return mix(0.4, 1.0, seam(t.x, 0.025) * seam(t.y, 0.025)) * (mod(c.x + c.y, 2.0) < 0.5 ? 0.5 : 1.0); }
  if (kind < 2.5) { float a = floorish ? q.x : q.y; float row = floor(a * 5.5); float tone = fract(sin(row * 12.9) * 43758.5); return mix(0.4, 1.0, seam(a * 5.5, 0.04)) * (0.72 + tone * 0.45) * mix(0.75, 1.0, seam((floorish ? q.y : q.x) * 0.45 + tone, 0.008)); }
  if (kind < 3.5) { float row = floor(q.y * 9.0); return mix(0.5, 1.0, seam(q.y * 9.0, 0.06) * seam(q.x * 3.6 + mod(row, 2.0) * 0.5, 0.03)) * (0.8 + 0.35 * fract(sin(row * 7.1 + floor(q.x * 3.6 + mod(row, 2.0) * 0.5) * 3.7) * 9731.0)); }
  if (kind < 4.5) return 0.82 + 0.2 * sin(q.x * 11.0 + g * 3.0);
  if (kind < 5.5) { if (p.y - floor(p.y / 3.4) * 3.4 < 0.95) return 0.55 * mix(0.5, 1.0, seam(q.x * 1.6, 0.03)); float s = fract(q.x * 3.2); float motif = smoothstep(0.24, 0.16, length(vec2(s - 0.5, fract(q.y * 2.4 + floor(q.x * 3.2) * 0.5) - 0.5))); return (s < 0.5 ? 0.92 : 1.06) + motif * 0.55; }
  vec2 m = q * 1.1; vec2 r = abs(fract(m) - 0.5); return mix(0.45, 1.0, seam(m.x, 0.012) * seam(m.y, 0.012)) * (1.0 + 0.35 * smoothstep(0.02, 0.01, length(r - 0.44)));
}`;

/** Brightness of every lantern in the orchard, 0..1. They dim when the hunter is near. */
export const lanternLight = { value: 1 };
/** Shared by every world material: seconds for the wind, and 1 or 0 for surface relief and shine. */
export const worldTime = { value: 0 }, fineDetail = { value: 1 }, photoMap = { value: null }, photoOn = { value: 0 };
/** Called once the photographed surfaces have arrived. */
let photosReady = false, photosWanted = true;
export const usePhotos = t => { photoMap.value = t; photosReady = true; photoOn.value = photosWanted ? 1 : 0; };
/** Slow headsets go without them. */
export const wantPhotos = on => { photosWanted = on; photoOn.value = on && photosReady ? 1 : 0; };
/** A film-like curve: deeper shadows, and bright things roll off softly instead of turning flat. */
const FILM = `vec3 film(vec3 x) { x *= 1.5; vec3 y = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14); float g = dot(y, vec3(0.3, 0.55, 0.15)); y = mix(vec3(g), y, 0.8); return mix(y, y * vec3(0.94, 1.0, 1.08), 0.5 * (1.0 - smoothstep(0.0, 0.25, dot(y, vec3(0.333))))); }`;
/** How many metres one picture covers, for each layer of photos.js. */
const PHOTO = `
float photoSize(float l) { return l < 1.5 ? 0.62 : l < 2.5 ? 0.6 : l < 3.5 ? 0.9 : l < 4.5 ? 0.38 : l < 5.5 ? 0.75 : l < 6.5 ? 0.5 : l < 7.5 ? 0.6 : l < 8.5 ? 0.55 : l < 9.5 ? 1.6 : l < 10.5 ? 2.2 : l < 11.5 ? 0.6 : 0.42; }
vec4 photo(vec3 p, vec3 w, float layer) { float s = photoSize(layer); vec4 c = vec4(0.0); vec3 q = p * s, qx = dFdx(q), qy = dFdy(q); float sum = 0.0;
  if (w.x > 0.06) { c += w.x * textureGrad(photoMap, vec3(q.z, -q.y, layer), vec2(qx.z, -qx.y), vec2(qy.z, -qy.y)); sum += w.x; } if (w.y > 0.06) { c += w.y * textureGrad(photoMap, vec3(q.xz, layer), qx.xz, qy.xz); sum += w.y; } if (w.z > 0.06) { c += w.z * textureGrad(photoMap, vec3(q.x, -q.y, layer), vec2(qx.x, -qx.y), vec2(qy.x, -qy.y)); sum += w.z; } return c / sum; }`;

/** Relief and shine. Lantern light is baked per corner together with the way it came from, so bumps can catch it. */
export const SURFACE = `
vec3 grainWeights(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
/* Tilts the surface by the grain picture (green and blue hold its slope) and by the edges of tiles, planks and bricks. */
vec3 reliefNormal(vec3 p, vec3 n, vec3 w, vec3 gx, vec3 gy, vec3 gz, vec3 close, float tone, float near, float rough) {
  vec3 slope = vec3(0.0, gx.z, gx.y) * w.x + vec3(gy.y, 0.0, gy.z) * w.y + vec3(gz.y, gz.z, 0.0) * w.z;
  slope += (w.y > 0.5 ? vec3(close.y, 0.0, close.z) : w.x > w.z ? vec3(0.0, close.z, close.y) : vec3(close.y, close.z, 0.0)) * near;
  vec3 px = dFdx(p), py = dFdy(p), rx = cross(py, n), ry = cross(n, px); float det = dot(px, rx);
  vec3 edge = (dFdx(tone) * rx + dFdy(tone) * ry) * sign(det) / max(abs(det), 1e-9) * 0.0045; float el = length(edge); edge *= min(1.0, 0.8 / max(el, 1e-4)) * near;
  slope = slope * rough + edge; return normalize(n - (slope - n * dot(slope, n)));
}
/* warm = baked lantern light, from = where it comes from (longer = more certain), v = towards your eye. */
vec3 lanternShade(vec3 albedo, vec3 warm, vec3 from, vec3 n, vec3 b, vec3 v, float gloss, float metal) {
  float sure = length(from); if (sure < 0.02) return albedo * warm; vec3 l = from / sure;
  float flatLight = max(dot(n, l), 0.0) * 0.85 + 0.25, bent = max(dot(b, l), 0.0) * 0.85 + 0.25; vec3 body = albedo * warm * mix(1.0, clamp(bent / flatLight, 0.3, 1.9), sure);
  vec3 h = normalize(l + v); float tight = exp2(2.0 + gloss * 5.0), glint = pow(max(dot(b, h), 0.0), tight) * (tight + 8.0) * 0.06, fres = 0.05 + 0.95 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  return body + warm * sure * glint * gloss * mix(vec3(fres * 3.0 + 0.16), albedo * 4.0 + 0.14, metal);
}`;

export function worldMaterial({ grain = true, doubleSided = false, light = lanternLight, lamp = null } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide });
  let tex = null;
  if (grain) {
    tex = new THREE.DataTexture(grainPixels(256), 256, 256); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  }
  m.onBeforeCompile = s => {
    s.uniforms.grainMap = { value: tex }; s.uniforms.lanternLight = light; s.uniforms.worldTime = worldTime; s.uniforms.fineDetail = fineDetail; if (!photoMap.value) photoMap.value = blankPhotos(); s.uniforms.photoMap = photoMap; s.uniforms.photoOn = photoOn; if (lamp) { s.uniforms.lampPos = lamp.position; s.uniforms.lampColor = lamp.color; }
    s.vertexShader = inject(s.vertexShader, 'common', 'attribute vec4 bake; attribute vec3 lit; attribute float kind; attribute float skin; varying float vSkin; varying vec4 vBake; varying vec3 vLit; varying vec3 vEye; varying vec3 vSpot; varying vec3 vFace; varying float vKind; uniform float worldTime;');
    s.vertexShader = inject(s.vertexShader, 'begin_vertex', `vBake = bake; vLit = lit; vSpot = position; vFace = normal; vKind = kind; vSkin = skin; vEye = -(transpose(mat3(modelViewMatrix)) * modelViewMatrix[3].xyz) - position;` + (grain ? '' : `
      float gust = sin(worldTime * 1.3 + position.x * 0.7 + position.z * 0.5) * 0.6 + sin(worldTime * 2.9 + position.x * 2.1 - position.z * 1.7) * 0.25; transformed.xz += vec2(0.05, 0.03) * gust * kind * kind;`));
    s.fragmentShader = inject(s.fragmentShader, 'common', FILM + 'varying float vSkin; uniform float photoOn; uniform highp sampler2DArray photoMap; varying vec4 vBake; varying vec3 vLit; varying vec3 vEye; varying vec3 vSpot; varying vec3 vFace; varying float vKind; uniform sampler2D grainMap; uniform float lanternLight; uniform float fineDetail;' + (grain ? ' uniform mat4 modelViewMatrix; uniform vec3 lampPos; uniform vec3 lampColor;' + PATTERNS + SURFACE + PHOTO : ''));
    if (grain) {
      s.fragmentShader = inject(s.fragmentShader, 'color_fragment', `
      vec3 faceN = normalize(vFace), gw = grainWeights(faceN); float sort = floor(vKind + 0.02), gloss = clamp((vKind - sort) / 0.45, 0.0, 1.0), eyeDist = length(vEye);
      vec3 gx = texture2D(grainMap, vSpot.zy * 0.45).rgb, gy = texture2D(grainMap, vSpot.xz * 0.45).rgb, gz = texture2D(grainMap, vSpot.xy * 0.45).rgb; float grain = gx.r * gw.x + gy.r * gw.y + gz.r * gw.z, tone = 1.0; vec3 bumped = faceN; float layer = floor(vSkin + 0.5), puddle = 0.0; bool real = photoOn > 0.5 && layer > 0.5;
      if (!real || (sort > 0.5 && sort < 1.5) || (sort > 4.5 && sort < 5.5)) tone = pattern(vSpot, abs(faceN), sort, grain);
      if (real) { vec4 shot; if (layer > 19.5) { float green = smoothstep(1.12, 1.42, vColor.g / max(vColor.r, 0.001)); vec4 under = photo(vSpot, gw, layer > 20.5 ? 12.0 : 4.0); shot = green > 0.02 ? mix(under, photo(vSpot, gw, 6.0), green) : under; } else shot = photo(vSpot, gw, layer);
        float far = smoothstep(6.0, 18.0, eyeDist); vec3 tint = mix(shot.rgb * 2.5, vec3(1.0), far * 0.35); diffuseColor.rgb *= layer > 10.5 && layer < 11.5 ? mix(vec3(1.0), tint, 0.8) : tint; puddle = layer > 19.5 ? smoothstep(0.56, 0.68, texture2D(grainMap, vSpot.xz * 0.055 + 0.31).r + (0.5 - shot.a) * 0.16) * smoothstep(0.9, 0.97, faceN.y) * (1.0 - smoothstep(1.12, 1.42, vColor.g / max(vColor.r, 0.001))) : 0.0; /* rain standing in the low places */ tone *= 0.35 + shot.a * 1.3; gloss *= clamp(0.5 + shot.a, 0.4, 1.25); diffuseColor.rgb /= max(0.35 + shot.a * 1.3, 0.3) * 0.5 + 0.5; }
      if (fineDetail > 0.5) {
        vec3 fine = texture2D(grainMap, (gw.y > 0.5 ? vSpot.xz : gw.x > gw.z ? vSpot.zy : vSpot.xy) * 2.3).rgb; float near = 1.0 - smoothstep(2.0, 9.0, eyeDist); diffuseColor.rgb *= 1.0 + (fine.r - 0.5) * 0.45 * near;
        bumped = reliefNormal(vSpot, faceN, gw, gx - 0.5, gy - 0.5, gz - 0.5, fine - 0.5, tone * (real && (layer < 9.5 || layer > 10.5) ? 2.0 : 1.0), near, mix(0.95, 0.07, smoothstep(0.16, 0.6, gloss))); gloss *= clamp(0.45 + grain * 0.9, 0.0, 1.0) * smoothstep(0.3, 0.75, tone);
        if (puddle > 0.01) { bumped = normalize(mix(bumped, faceN, puddle * 0.96)); gloss = mix(gloss, 0.97, puddle); diffuseColor.rgb *= 1.0 - puddle * 0.62; }
      }
      if (real && layer > 1.5 && layer < 3.5) diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15)) * vec3(1.3, 0.96, 0.62), 0.55); /* aged wood is browner than it is red */ diffuseColor.rgb *= (real ? 0.88 + grain * 0.24 : 0.72 + grain * 0.56) * tone;`);
      s.fragmentShader = inject(s.fragmentShader, 'normal_fragment_maps', 'if (fineDetail > 0.5) normal = normalize((modelViewMatrix * vec4(bumped, 0.0)).xyz);');
    }
    s.fragmentShader = inject(s.fragmentShader, 'lights_fragment_end', `
      reflectedLight.directDiffuse *= vBake.a;` + (grain ? `
      if (fineDetail > 0.5 && vKind < 6.9) { vec3 toEye = vEye / max(eyeDist, 0.001); float metal = step(5.5, sort);
        reflectedLight.indirectDiffuse += lanternShade(diffuseColor.rgb, vBake.rgb * lanternLight, vLit, faceN, bumped, toEye, gloss, metal);
        /* the nearest lantern, mirrored in anything polished. Where no lantern light was baked, something is in the way. */
        vec3 toLamp = (viewMatrix * vec4(lampPos, 1.0)).xyz + vViewPosition; float lampFar = length(toLamp); vec3 away = normalize(vViewPosition); float lined = max(dot(normal, normalize(toLamp / lampFar + away)), 0.0), slant = pow(1.0 - max(dot(normal, away), 0.0), 3.0), open = smoothstep(0.015, 0.14, vBake.r);
        reflectedLight.indirectDiffuse += lampColor * (min(pow(lined, 260.0) * 1.3, 1.0) + pow(lined, 40.0) * 0.3) * gloss * gloss * (0.3 + slant * 0.9) * open * mix(vec3(1.0), diffuseColor.rgb * 5.0 + 0.1, metal) / (1.0 + lampFar * lampFar * 0.07);
        #if NUM_DIR_LIGHTS > 0
        vec3 moonHalf = normalize(directionalLights[0].direction + normalize(vViewPosition)); float moonTight = exp2(3.0 + gloss * 6.0); reflectedLight.indirectDiffuse += directionalLights[0].color * pow(max(dot(normal, moonHalf), 0.0), moonTight) * gloss * (0.04 + gloss * 0.22) * vBake.a;
        #endif
        reflectedLight.indirectDiffuse += vec3(0.02, 0.026, 0.034) * gloss * pow(1.0 - max(dot(bumped, toEye), 0.0), 4.0); // a faint sheen at low angles
      } else` : '') + ` reflectedLight.indirectDiffuse += diffuseColor.rgb * vBake.rgb * lanternLight;`);
  };
  const inner = m.onBeforeCompile; m.onBeforeCompile = s => { inner(s); s.fragmentShader = inject(s.fragmentShader, 'opaque_fragment', 'gl_FragColor.rgb = film(gl_FragColor.rgb);'); };
  m.customProgramCacheKey = () => 'pearrot-world-' + grain;
  return m;
}

/** Soft glow round every lantern and fire, always facing you. One draw for a whole area. */
export function makeGlows(lamps) {
  const pos = [], uv = [], corner = [], idx = []; for (const l of lamps) { const b = pos.length / 3, r = l.flame ? 1.5 : l.hidden ? 0.8 : 1.05; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(l.p[0], l.p[1] - (l.flame ? 0.2 : 0.04), l.p[2]); uv.push(x * 0.5 + 0.5, y * 0.5 + 0.5); corner.push(x * r, y * r); } idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array(corner), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere();
  if (!glowSkin) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, a] of [[0, 1], [0.07, 0.7], [0.18, 0.34], [0.38, 0.13], [0.65, 0.035], [0.85, 0.008], [1, 0]]) r.addColorStop(at, `rgba(255,176,92,${a})`); q.fillStyle = r; q.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; glowSkin = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.5 });
    glowSkin.onBeforeCompile = s => { s.vertexShader = inject(s.vertexShader, 'common', 'attribute vec2 corner;'); s.vertexShader = inject(s.vertexShader, 'project_vertex', 'mvPosition.xy += corner * smoothstep(0.15, 0.9, -mvPosition.z); mvPosition.z += 0.09; gl_Position = projectionMatrix * mvPosition;'); }; glowSkin.customProgramCacheKey = () => 'pearrot-glow';
  }
  const m = new THREE.Mesh(g, glowSkin); m.renderOrder = 3; m.matrixAutoUpdate = false; return m;
}
let glowSkin = null;
export const setGlow = (level, on) => { if (glowSkin) { glowSkin.opacity = 0.5 * level; glowSkin.visible = on; } };

/** For things that move: the player and pears. Lit by whichever lantern is closest. */
/** Small overlapping feathers, drawn in rows round the body: x = how light, y and z = how the surface tilts. */
const DOWN = `varying vec3 vDown; vec3 downy(vec3 p) { float a = atan(p.x, -p.z - 0.02), v = p.y * 40.0 + sin(a * 3.0 + p.y * 9.0) * 0.22, left = 1.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < 2; i++) { float row = floor(v) + 1.0 - float(i), turn = a * 10.5 + mod(row, 2.0) * 0.5 + sin(row * 12.9) * 0.2, c = floor(turn), odd = fract(sin(c * 41.3 + row * 17.7) * 4375.5); vec2 q = vec2(turn - c - 0.5 + (odd - 0.5) * 0.12, v - row); float reach = 0.62 + odd * 0.33, d = length(vec2(q.x * 1.86, min(q.y, 0.0) / reach)), on = i == 1 ? left : left * (1.0 - smoothstep(0.84, 1.0, d)); float shaft = smoothstep(0.07, 0.0, abs(q.x)), barb = sin(abs(q.x) * 46.0 - q.y * 15.0);
    sum += on * vec3((0.9 + (odd - 0.5) * 0.13) * (1.0 - 0.17 * smoothstep(0.55, 1.0, d)) + 0.06 * shaft + 0.035 * barb, q.x * 1.3, 0.25 - smoothstep(0.5, 1.0, d) * 0.7); left -= on; } return sum; }`;
/** down = true: covered in small soft feathers (the birds' heads and bodies). */
export function actorMaterial(lamp, { down = false, ...options } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: down ? 0.85 : 0.62, metalness: 0, ...options });
  m.onBeforeCompile = s => {
    s.uniforms.lampPos = lamp.position; s.uniforms.lampColor = lamp.color;
    if (down) { s.vertexShader = inject(s.vertexShader, 'common', 'varying vec3 vDown;'); s.vertexShader = inject(s.vertexShader, 'begin_vertex', 'vDown = position;'); s.uniforms.fineDetail = fineDetail;
      s.fragmentShader = inject(s.fragmentShader, 'color_fragment', 'float downNear = fineDetail * (1.0 - smoothstep(1.4, 4.0, length(vViewPosition))); vec3 plume = downNear > 0.01 ? downy(vDown) : vec3(1.0, 0.0, 0.0); diffuseColor.rgb *= mix(1.0, plume.x, downNear);');
      s.fragmentShader = inject(s.fragmentShader, 'normal_fragment_maps', 'if (downNear > 0.01) { vec3 acrossV = normalize(cross(vec3(0.0, 1.0, 0.0), normal) + vec3(0.0001)); normal = normalize(normal + (acrossV * plume.y + cross(normal, acrossV) * -plume.z) * 0.26 * downNear); }'); }
    s.fragmentShader = inject(s.fragmentShader, 'common', FILM + (down ? DOWN + 'uniform float fineDetail;' : '') + 'uniform vec3 lampPos; uniform vec3 lampColor;'); s.fragmentShader = inject(s.fragmentShader, 'opaque_fragment', 'gl_FragColor.rgb = film(gl_FragColor.rgb);');
    s.fragmentShader = inject(s.fragmentShader, 'lights_fragment_end', `
      vec3 toLamp = (viewMatrix * vec4(lampPos, 1.0)).xyz + vViewPosition; float lampDist = length(toLamp);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * lampColor * max(dot(normal, toLamp / lampDist) * 0.85 + 0.15, 0.0) / (0.25 + lampDist * lampDist * 0.5);
      vec3 toMe = normalize(vViewPosition), lampHalf = normalize(toLamp / lampDist + toMe); float edgeOn = 1.0 - max(dot(normal, toMe), 0.0);
      reflectedLight.indirectDiffuse += lampColor * pow(max(dot(normal, lampHalf), 0.0), 38.0) * 0.16 / (0.25 + lampDist * lampDist * 0.5) + (diffuseColor.rgb * 0.5 + 0.02) * vec3(0.2, 0.32, 0.46) * edgeOn * edgeOn * edgeOn; // a glint from the lantern, and a cool edge that lifts it off the dark`);
  };
  m.customProgramCacheKey = () => 'pearrot-actor' + (down ? '-down' : '');
  return m;
}

/** Smoothly hands the player over from one lantern to the next. */
export class NearestLamp {
  /** lanterns = every lantern in the world: [{ p, power }]. */
  constructor(lanterns) { this.list = lanterns; this.position = { value: new THREE.Vector3(...lanterns[0].p) }; this.color = { value: new THREE.Vector3() }; this.index = 0; this.level = 0; }
  update(p, dt) {
    let best = 0, bd = Infinity; this.list.forEach((l, i) => { const d = Math.hypot(l.p[0] - p[0], l.p[1] - p[1], l.p[2] - p[2]) - (i === this.index ? 0.4 : 0); if (d < bd) { bd = d; best = i; } });
    const want = best === this.index ? this.list[best].power : 0; this.level += (want - this.level) * (1 - Math.exp(-9 * dt));
    if (best !== this.index && this.level < 0.1) { this.index = best; this.position.value.set(...this.list[best].p); }
    this.color.value.set(...(this.list[this.index].color || LANTERN_COLOR)).multiplyScalar(this.level * lanternLight.value);
  }
}
