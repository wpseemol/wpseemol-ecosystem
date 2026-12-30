import { exportDocument } from "@/lib/exportDocument";
import type { EditorDocument } from "@/types/editor";

/**
 * Keeps open wpSketch documents in this browser so a reload brings the canvas back.
 * IndexedDB, because layered projects are too large for localStorage.
 * Drafts older than KEEP_MS are deleted on the next visit.
 */
const DB = "wpsketch-session";
const STORE = "draft";
const KEY = "current";
export const LOCAL_SESSION_KEEP_MS = 7 * 24 * 60 * 60_000;

export type LocalSession = {
  at: number;
  active: number;
  docs: string[];
};

type SaveListener = (at: number) => void;
const listeners = new Set<SaveListener>();
let lastSavedAt = 0;

export function localSessionSavedAt() {
  return lastSavedAt;
}

export function subscribeLocalSession(fn: SaveListener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function markSaved(at: number) {
  lastSavedAt = at;
  listeners.forEach((fn) => fn(at));
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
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

export async function clearLocalSession(): Promise<void> {
  try {
    await run("readwrite", (s) => s.delete(KEY));
  } catch {
    /* private mode or blocked storage */
  }
}

export async function readLocalSession(): Promise<LocalSession | null> {
  try {
    const row = await run<LocalSession | undefined>("readonly", (s) => s.get(KEY));
    if (!row || !Array.isArray(row.docs) || row.docs.length === 0) return null;
    if (Date.now() - row.at > LOCAL_SESSION_KEEP_MS) {
      await clearLocalSession();
      return null;
    }
    return row;
  } catch {
    return null;
  }
}

let writeChain: Promise<void> = Promise.resolve();

/** Serializes writes so a slow save cannot overwrite a newer one. */
export function saveLocalSession(documents: EditorDocument[], activeDocumentId: string | null): Promise<void> {
  const runSave = async () => {
    if (documents.length === 0) {
      await clearLocalSession();
      markSaved(Date.now());
      return;
    }
    const docs: string[] = [];
    for (const doc of documents) {
      const blob = await exportDocument(doc, "json");
      docs.push(await blob.text());
    }
    const active = Math.max(
      0,
      documents.findIndex((d) => d.id === activeDocumentId),
    );
    const at = Date.now();
    await run("readwrite", (s) => s.put({ at, active, docs } satisfies LocalSession, KEY));
    markSaved(at);
  };
  const next = writeChain.then(runSave, runSave);
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}
