/**
 * Keeps the open document across the Google sign-in redirect (the page reloads).
 * IndexedDB, because a layered project is far bigger than sessionStorage allows.
 */
const DB = "wpsketch";
const STORE = "pending";
const KEY = "doc";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      }),
  );
}

export async function putPendingDoc(text: string): Promise<void> {
  await run("readwrite", (s) => s.put({ text, at: Date.now() }, KEY));
}

/** Returns the stashed project (max 1 hour old) and removes it. */
export async function takePendingDoc(): Promise<string | null> {
  try {
    const row = await run<{ text: string; at: number } | undefined>("readonly", (s) => s.get(KEY));
    if (!row) return null;
    await run("readwrite", (s) => s.delete(KEY));
    return Date.now() - row.at < 60 * 60_000 ? row.text : null;
  } catch {
    return null;
  }
}
