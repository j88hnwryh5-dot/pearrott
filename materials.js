// Materials. Both start from standard Three.js shaders, so fog, shadows and VR all
// keep working, then add PEARROT's baked light, surface grain and lantern glow.
import { grainPixels } from './scenery.js';
import { LANTERN_COLOR, LANTERNS } from './level.js';

export function toGeometry(mesh) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mesh.nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(mesh.col, 3));
  if (mesh.bake) g.setAttribute('bake', new THREE.BufferAttribute(mesh.bake, 4));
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
    s.vertexShader = inject(s.vertexShader, 'common', 'attribute vec4 bake; varying vec4 vBake; varying vec3 vSpot; varying vec3 vFace;');
    s.vertexShader = inject(s.vertexShader, 'begin_vertex', 'vBake = bake; vSpot = position; vFace = normal;');
    s.fragmentShader = inject(s.fragmentShader, 'common', 'varying vec4 vBake; varying vec3 vSpot; varying vec3 vFace; uniform sampler2D grainMap; uniform float lanternLight;');
    if (grain) s.fragmentShader = inject(s.fragmentShader, 'color_fragment', `
      vec3 gw = pow(abs(vFace), vec3(4.0)); gw /= gw.x + gw.y + gw.z;
      float grain = texture2D(grainMap, vSpot.zy * 0.45).r * gw.x + texture2D(grainMap, vSpot.xz * 0.45).r * gw.y + texture2D(grainMap, vSpot.xy * 0.45).r * gw.z;
      diffuseColor.rgb *= 0.45 + grain * 1.1;`);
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
  constructor() { this.position = { value: new THREE.Vector3(...LANTERNS[0].p) }; this.color = { value: new THREE.Vector3() }; this.index = 0; this.level = 0; }
  update(p, dt) {
    let best = 0, bd = Infinity; LANTERNS.forEach((l, i) => { const d = Math.hypot(l.p[0] - p[0], l.p[1] - p[1], l.p[2] - p[2]) - (i === this.index ? 0.4 : 0); if (d < bd) { bd = d; best = i; } });
    const want = best === this.index ? LANTERNS[best].power : 0; this.level += (want - this.level) * (1 - Math.exp(-9 * dt));
    if (best !== this.index && this.level < 0.1) { this.index = best; this.position.value.set(...LANTERNS[best].p); }
    this.color.value.set(...LANTERN_COLOR).multiplyScalar(this.level * lanternLight.value);
  }
}
