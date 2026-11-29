// Versioned IndexedDB wrapper. No third-party dependency.
//
// MIGRATION STRATEGY
//   DB_VERSION is bumped whenever a store/index changes. Each entry in MIGRATIONS
//   upgrades the database from (version-1) to (version) and runs inside the single
//   `onupgradeneeded` transaction, in order, so a user jumping from v1 to v4 runs
//   steps 2, 3, 4. Never edit an old migration; add a new one.
//
// BACKUP FORMAT: { app, schema, exportedAt, stores: { name: [records] } }
//   `schema` is the DB version at export time and is validated on import.

export const DB_NAME = 'weg-db';
export const DB_VERSION = 1;
export const APP_VERSION = '1.0.0';
export const STORES = ['sites', 'devices', 'links', 'cutovers', 'validations', 'support', 'assets', 'templates', 'notes', 'kv'];

const MIGRATIONS = {
  1: (db) => {
    STORES.forEach((s) => db.createObjectStore(s, { keyPath: 'id' }));
  },
  // 2: (db, tx) => { /* example: tx.objectStore('sites').createIndex('status', 'status'); */ },
};

let dbPromise;
export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('IndexedDB is not available in this browser'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = req.result;
        for (let v = e.oldVersion + 1; v <= DB_VERSION; v++) MIGRATIONS[v]?.(db, req.transaction);
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Database upgrade blocked by another open tab'));
    });
  }
  return dbPromise;
}

const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx) => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
const notify = (store) => window.dispatchEvent(new CustomEvent('weg:change', { detail: { store } }));

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export async function getAll(store) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).getAll());
}
export async function get(store, id) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).get(id));
}
export async function put(store, rec) {
  const db = await openDB();
  const r = { ...rec, id: rec.id || uid(), updatedAt: new Date().toISOString() };
  if (!r.createdAt) r.createdAt = r.updatedAt;
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(r);
  await done(tx);
  notify(store);
  return r;
}
export async function bulkPut(store, recs) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  const now = new Date().toISOString();
  const out = recs.map((rec) => ({ ...rec, id: rec.id || uid(), createdAt: rec.createdAt || now, updatedAt: now }));
  out.forEach((r) => tx.objectStore(store).put(r));
  await done(tx);
  notify(store);
  return out;
}
export async function del(store, id) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await done(tx);
  notify(store);
}
export async function clearStore(store) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).clear();
  await done(tx);
  notify(store);
}

/** Remove only records flagged sample:true. */
export async function removeSamples() {
  for (const s of STORES) {
    if (s === 'kv') continue;
    const all = await getAll(s);
    for (const r of all) if (r.sample) await del(s, r.id);
  }
}
export async function clearAll() {
  for (const s of STORES) await clearStore(s);
}

// ---------- KV (settings) ----------
export async function kvGet(key, fallback) {
  const r = await get('kv', key);
  return r ? r.value : fallback;
}
export async function kvSet(key, value) {
  return put('kv', { id: key, value });
}

// ---------- Backup / restore ----------
export async function exportAll() {
  const stores = {};
  for (const s of STORES) stores[s] = await getAll(s);
  await kvSet('lastBackupAt', new Date().toISOString());
  return { app: 'wireless-engineer-working-guide', schema: DB_VERSION, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), stores };
}

/** Validate a parsed backup; returns { ok, errors, counts }. Does not write anything. */
export function validateBackup(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return { ok: false, errors: ['File is not a JSON object'], counts: {} };
  if (data.app !== 'wireless-engineer-working-guide') errors.push('Not a Wireless Engineer Working Guide backup (app field mismatch)');
  if (typeof data.schema !== 'number') errors.push('Missing schema version');
  else if (data.schema > DB_VERSION) errors.push(`Backup schema v${data.schema} is newer than this app (v${DB_VERSION}). Update the app first.`);
  if (!data.stores || typeof data.stores !== 'object') errors.push('Missing stores section');
  const counts = {};
  if (data.stores) {
    for (const [name, recs] of Object.entries(data.stores)) {
      if (!STORES.includes(name)) { errors.push(`Unknown store "${name}"`); continue; }
      if (!Array.isArray(recs)) { errors.push(`Store "${name}" is not a list`); continue; }
      const bad = recs.filter((r) => !r || typeof r !== 'object' || typeof r.id !== 'string').length;
      if (bad) errors.push(`Store "${name}": ${bad} record(s) missing a string id`);
      counts[name] = recs.length;
    }
  }
  return { ok: errors.length === 0, errors, counts };
}

/**
 * Import a validated backup.
 * mode 'merge'  : keep existing records, overwrite on id collision (duplicates by id are reported).
 * mode 'replace': wipe every store first.
 */
export async function importAll(data, mode = 'merge') {
  const v = validateBackup(data);
  if (!v.ok) throw new Error(v.errors.join('; '));
  const existing = {};
  let duplicates = 0;
  for (const s of STORES) existing[s] = new Set((await getAll(s)).map((r) => r.id));
  if (mode === 'replace') await clearAll();
  let imported = 0;
  for (const [name, recs] of Object.entries(data.stores)) {
    if (mode === 'merge') duplicates += recs.filter((r) => existing[name].has(r.id)).length;
    const db = await openDB();
    const tx = db.transaction(name, 'readwrite');
    recs.forEach((r) => tx.objectStore(name).put(r));
    await done(tx);
    imported += recs.length;
    notify(name);
  }
  return { imported, duplicates };
}
