// Keeps finished areas on the headset, so only the first visit has to build them.
// Runs inside worker.js. Every problem here is harmless: the area is simply built again.
const NAME = 'pearrot-areas', BOX = 'areas';
const finish = request => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = e => { e.preventDefault(); no(request.error); }; });

export class Store {
  /** `version` changes whenever any game file changes, and areas saved by another version are thrown away. */
  static async open(version) {
    if (!version || !globalThis.indexedDB) return null;
    try {
      const request = indexedDB.open(NAME, 1); request.onupgradeneeded = () => request.result.createObjectStore(BOX);
      const db = await Promise.race([finish(request), new Promise((_, no) => setTimeout(() => no(new Error('Storage is busy')), 1500))]), store = new Store(db, version); await store.tidy(); return store;
    } catch (e) { console.warn('Areas will not be kept:', e.message); return null; }
  }
  constructor(db, version) { this.db = db; this.version = version; this.saving = []; }
  /** Resolves once everything handed to put() is safely written, or has failed. */
  settled() { return Promise.all(this.saving); }
  box(mode) { return this.db.transaction(BOX, mode).objectStore(BOX); }
  async tidy() { const old = (await finish(this.box('readonly').getAllKeys())).filter(k => !k.startsWith(this.version + '/')); if (old.length) { const box = this.box('readwrite'); await Promise.all(old.map(k => finish(box.delete(k)))); } }
  async get(id) { try { return await finish(this.box('readonly').get(`${this.version}/${id}`)); } catch (e) { return undefined; } }
  /** The data is copied before this returns, so the caller may hand the original away straight after. */
  put(id, area) { try { const box = this.box('readwrite'), all = box.transaction; this.saving.push(new Promise(ok => { all.oncomplete = all.onabort = ok; })); finish(box.put(area, `${this.version}/${id}`)).catch(e => console.warn('Area not kept:', e && e.message)); } catch (e) { console.warn('Area not kept:', e.message); } }
}
