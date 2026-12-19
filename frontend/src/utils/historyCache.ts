/**
 * TrustX AI — Read-Only Offline History Cache (IndexedDB)
 *
 * Stores the last successfully loaded history per user UID and collection kind
 * so network interruptions or backend sleep never wipe visible history or show
 * a misleading empty state. Cached data is always marked read-only and labelled
 * "Offline copy (may be outdated)" in the UI.
 */

export type HistoryKind = 'cases' | 'documents' | 'media_reports' | 'verifications';

export interface HistorySnapshot<T = unknown> {
  key: string;
  scopeUid: string;
  kind: HistoryKind;
  items: T[];
  cachedAt: string;
  readOnly: true;
}

const DB_NAME = 'trustx_history_cache_v1';
const STORE_NAME = 'snapshots';
const memoryFallbackStore = new Map<string, HistorySnapshot<any>>();

function makeKey(scopeUid: string, kind: HistoryKind): string {
  const cleanScope = (scopeUid || 'anonymous').trim() || 'anonymous';
  return `${cleanScope}:${kind}`;
}

function hasIndexedDb(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
  } catch {
    return false;
  }
}

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB history cache.'));
    } catch (err) {
      reject(err);
    }
  });
}

export async function saveHistorySnapshot<T>(
  scopeUid: string,
  kind: HistoryKind,
  items: T[]
): Promise<HistorySnapshot<T>> {
  const snapshot: HistorySnapshot<T> = {
    key: makeKey(scopeUid, kind),
    scopeUid: scopeUid || 'anonymous',
    kind,
    items: Array.isArray(items) ? items : [],
    cachedAt: new Date().toISOString(),
    readOnly: true
  };

  memoryFallbackStore.set(snapshot.key, snapshot);

  if (!hasIndexedDb()) {
    return snapshot;
  }

  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB write failed.'));
    });
    db.close();
  } catch {
    // Keep memory fallback intact if IndexedDB is blocked (e.g. private browsing)
  }

  return snapshot;
}

export async function readHistorySnapshot<T>(
  scopeUid: string,
  kind: HistoryKind
): Promise<HistorySnapshot<T> | null> {
  const key = makeKey(scopeUid, kind);

  if (hasIndexedDb()) {
    try {
      const db = await openHistoryDb();
      const record = await new Promise<HistorySnapshot<T> | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as HistorySnapshot<T>) || null);
        req.onerror = () => reject(req.error || new Error('IndexedDB read failed.'));
      });
      db.close();
      if (record) {
        return { ...record, readOnly: true };
      }
    } catch {
      // Fall back to in-memory cache below
    }
  }

  const mem = memoryFallbackStore.get(key) as HistorySnapshot<T> | undefined;
  return mem ? { ...mem, readOnly: true } : null;
}

export async function clearHistorySnapshots(scopeUid?: string): Promise<void> {
  if (scopeUid) {
    for (const k of Array.from(memoryFallbackStore.keys())) {
      if (k.startsWith(`${scopeUid}:`)) {
        memoryFallbackStore.delete(k);
      }
    }
  } else {
    memoryFallbackStore.clear();
  }

  if (!hasIndexedDb()) return;
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (!scopeUid) {
        store.clear();
      } else {
        const kinds: HistoryKind[] = ['cases', 'documents', 'media_reports', 'verifications'];
        for (const kind of kinds) {
          store.delete(makeKey(scopeUid, kind));
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('IndexedDB clear failed.'));
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}
