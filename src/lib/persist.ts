"use client";

/**
 * Tiny IndexedDB key-value store for progress. IndexedDB holds far more than localStorage
 * (whose ~5 MB cap a long-term learner can outgrow) and doesn't block the page while saving.
 */
const DB = "hanyu";
const STORE = "kv";

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbp = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
  dbp.catch(() => { dbp = null; });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error ?? req.error ?? new Error("IndexedDB error"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  }));
}

export const idbGet = <T>(key: string) => run<T | undefined>("readonly", (s) => s.get(key) as IDBRequest<T | undefined>);
export const idbPut = (key: string, value: unknown) => run("readwrite", (s) => s.put(value, key)).then(() => undefined);
export const idbDelete = (key: string) => run("readwrite", (s) => s.delete(key)).then(() => undefined);

/** rough size of what this site stores on the device, if the browser says */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e?.usage !== undefined && e.quota !== undefined ? { usage: e.usage, quota: e.quota } : null;
  } catch { return null; }
}
/** ask the browser not to clear progress under storage pressure */
export async function requestPersistence() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch { /* not supported */ }
}
