// Everything the app remembers, in the phone's own database.
const NAME = 'daily-label', STORES = { entries: 'date', exercise: 'date', days: null, foods: null, meals: null, measures: 'date', photos: null, fasts: null, kv: null };
let opening;
const open = () => opening ||= new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => { for (const [s, index] of Object.entries(STORES)) { const o = r.result.createObjectStore(s, { keyPath: 'id' }); if (index) o.createIndex(index, index); } };
  r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => { opening = null; no(r.error); };
});
async function run(store, mode, work) {
  const db = await open();
  return new Promise((ok, no) => { const t = db.transaction(store, mode), q = work(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || new Error('not saved')); });
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const db = {
  get: (s, id) => run(s, 'readonly', o => o.get(id)),
  all: s => run(s, 'readonly', o => o.getAll()),
  between: (s, a, b) => run(s, 'readonly', o => o.index('date').getAll(IDBKeyRange.bound(a, b))),
  on: (s, date) => run(s, 'readonly', o => o.index('date').getAll(date)),
  put: (s, v) => run(s, 'readwrite', o => o.put(v)),
  putAll: (s, list) => run(s, 'readwrite', o => { for (const v of list) o.put(v); }),
  del: (s, id) => run(s, 'readwrite', o => o.delete(id)),
  kv: async (k, or) => (await db.get('kv', k))?.v ?? or,
  setKv: (k, v) => db.put('kv', { id: k, v }),
  stores: Object.keys(STORES),
  /** Replaces everything in one step: if anything fails, the old data stays. */
  async replace(data) {
    const d = await open();
    return new Promise((ok, no) => { const t = d.transaction(db.stores, 'readwrite'); for (const s of db.stores) { const o = t.objectStore(s); o.clear(); for (const v of data[s] || []) o.put(v); } t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error || new Error('not restored')); });
  }
};
