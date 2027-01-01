// Photographed surfaces from Poly Haven (polyhaven.com), all CC0: free for any use. They are downloaded once and then
// kept by the browser. If they cannot be loaded, the game simply keeps its own drawn surfaces.
const SIZE = 512, FROM = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/', d = n => `${FROM}${n}/${n}_diff_1k.jpg`;
/** Layer number -> picture. Layer 0 is plain. */
export const PHOTOS = [null, d('red_brick_03'), d('brown_planks_03'), d('wood_table_001'), d('rock_face'), d('bark_brown_02'), d('brown_mud_leaves_01'), d('rusty_metal_02'), d('plastered_wall'), d('rough_linen'), `${FROM}brown_leather/brown_leather_albedo_1k.jpg`, d('concrete_floor_worn_001'), d('leafy_grass')];
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));

/** Turns a picture into colour relative to its own average (so each map keeps its palette) plus a height guess. */
export function pack(px, out, at, own = 0.3) { // own = how much of its own colour the picture keeps
  const n = SIZE * SIZE, mean = [0, 0, 0]; for (let i = 0; i < n * 4; i += 4) for (let a = 0; a < 3; a++) mean[a] += LINEAR[px[i + a]]; for (let a = 0; a < 3; a++) mean[a] = Math.max(mean[a] / n, 0.004); const grey = (mean[0] + mean[1] + mean[2]) / 3;
  for (let i = 0; i < n * 4; i += 4) { let l = 0; for (let a = 0; a < 3; a++) { const v = LINEAR[px[i + a]], r = (v / mean[a]) * (1 - own) + (v / grey) * own; l += v; out[at + i + a] = Math.min(r * 0.4, 1) * 255; } out[at + i + 3] = Math.min(Math.sqrt(l / 3 / grey) * 0.5, 1) * 255; }
}
export const blankPhotos = () => { const t = new THREE.DataArrayTexture(new Uint8Array(PHOTOS.length * 4).fill(102), 1, 1, PHOTOS.length); t.needsUpdate = true; return t; };

/** Loads every picture. Resolves to one layered texture, or null if any is missing. */
export async function loadPhotos() {
  const data = new Uint8Array(SIZE * SIZE * 4 * PHOTOS.length).fill(102), c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d', { willReadFrequently: true }); let box = null; try { box = await caches.open('pearrot-photos-1'); } catch (e) { /* no long-term storage: the normal browser cache still helps */ }
  for (let i = 1; i < PHOTOS.length; i++) {
    let r = box && await box.match(PHOTOS[i]).catch(() => null); if (!r) { r = await fetch(PHOTOS[i], { mode: 'cors' }); if (!r.ok) throw new Error('picture ' + i); if (box) await box.put(PHOTOS[i], r.clone()).catch(() => {}); }
    const pic = await createImageBitmap(await r.blob()), cut = i === 9 ? 0.012 : 0; g.drawImage(pic, pic.width * cut, pic.height * cut, pic.width * (1 - cut * 2), pic.height * (1 - cut * 2), 0, 0, SIZE, SIZE); if (pic.close) pic.close(); pack(g.getImageData(0, 0, SIZE, SIZE).data, data, i * SIZE * SIZE * 4, i === 7 ? 0.95 : i === 9 || i === 10 ? 0 : i === 4 || i === 6 ? 0.12 : 0.3); await new Promise(q => setTimeout(q, 30)); // one at a time, so the game never stalls
  }
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, PHOTOS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
