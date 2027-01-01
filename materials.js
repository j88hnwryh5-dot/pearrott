// Materials. Both start from standard Three.js shaders, so fog, shadows and VR all
// keep working, then add PEARROT's baked light, surface grain and lantern glow.
import { grainPixels } from './scenery.js';
import { LANTERN_COLOR } from './level.js';

export function toGeometry(mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mesh.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(mesh.col, 3));
  if (mesh.bake) g.setAttribute('bake', new THREE.BufferAttribute(mesh.bake, 4));
  if (mesh.kind) g.setAttribute('kind', new THREE.BufferAttribute(mesh.kind, 1));
  g.setIndex(new THREE.BufferAttribute(mesh.pos.length / 3 < 65536 ? new Uint16Array(mesh.idx) : mesh.idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Splices code after a shader include, and complains loudly if Three.js ever renames it. */
function inject(source, include, code) {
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

export function worldMaterial({ grain = true, doubleSided = false, light = lanternLight } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide });
  let tex = null;
  if (grain) {
    tex = new THREE.DataTexture(grainPixels(256), 256, 256); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true;
  }
  m.onBeforeCompile = s => {
    s.uniforms.grainMap = { value: tex }; s.uniforms.lanternLight = light;
    s.vertexShader = inject(s.vertexShader, 'common', 'attribute vec4 bake; attribute float kind; varying vec4 vBake; varying vec3 vSpot; varying vec3 vFace; varying float vKind;');
    s.vertexShader = inject(s.vertexShader, 'begin_vertex', 'vBake = bake; vSpot = position; vFace = normal; vKind = kind;');
    s.fragmentShader = inject(s.fragmentShader, 'common', 'varying vec4 vBake; varying vec3 vSpot; varying vec3 vFace; varying float vKind; uniform sampler2D grainMap; uniform float lanternLight;' + (grain ? PATTERNS : ''));
    if (grain) s.fragmentShader = inject(s.fragmentShader, 'color_fragment', `
      vec3 gw = pow(abs(vFace), vec3(4.0)); gw /= gw.x + gw.y + gw.z;
      float grain = texture2D(grainMap, vSpot.zy * 0.45).r * gw.x + texture2D(grainMap, vSpot.xz * 0.45).r * gw.y + texture2D(grainMap, vSpot.xy * 0.45).r * gw.z;
      diffuseColor.rgb *= (0.72 + grain * 0.56) * pattern(vSpot, abs(vFace), vKind, grain);`);
    s.fragmentShader = inject(s.fragmentShader, 'lights_fragment_end', `
      reflectedLight.directDiffuse *= vBake.a;
      reflectedLight.indirectDiffuse += diffuseColor.rgb * vBake.rgb * lanternLight;`);
  };
  m.customProgramCacheKey = () => 'pearrot-world-' + grain;
  return m;
}

/** For things that move: the player and pears. Lit by whichever lantern is closest. */
export function actorMaterial(lamp, options = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, ...options });
  m.onBeforeCompile = s => {
    s.uniforms.lampPos = lamp.position; s.uniforms.lampColor = lamp.color;
    s.fragmentShader = inject(s.fragmentShader, 'common', 'uniform vec3 lampPos; uniform vec3 lampColor;');
    s.fragmentShader = inject(s.fragmentShader, 'lights_fragment_end', `
      vec3 toLamp = (viewMatrix * vec4(lampPos, 1.0)).xyz + vViewPosition; float lampDist = length(toLamp);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * lampColor * max(dot(normal, toLamp / lampDist) * 0.85 + 0.15, 0.0) / (0.25 + lampDist * lampDist * 0.5);`);
  };
  m.customProgramCacheKey = () => 'pearrot-actor';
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
    this.color.value.set(...LANTERN_COLOR).multiplyScalar(this.level * lanternLight.value);
  }
}
