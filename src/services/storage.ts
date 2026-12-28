import {
  DEFAULT_SETTINGS,
  type Collection,
  type Resource,
  type Settings,
  type StorageStatus,
  type VaultExportPayload,
} from '../types/vault';

const DB_NAME = 'clipvault_db';
const DB_VERSION = 1;
const STORE_RESOURCES = 'resources';
const STORE_COLLECTIONS = 'collections';
const STORE_SETTINGS = 'settings';
const SETTINGS_KEY = 'app_settings';

/**
 * Multi-tab behavior note (AUD-03):
 * `db.onversionchange` closes the stale connection if another tab upgrades the schema.
 * Live cross-tab state broadcasting is intentionally out of scope for V1.0; concurrent edits
 * across two simultaneously open tabs operate last-write-wins per record ID.
 */

export type StorageErrorKind = 'unavailable' | 'quota' | 'blocked' | 'transaction' | 'unknown';

export class StorageError extends Error {
  readonly kind: StorageErrorKind;

  constructor(kind: StorageErrorKind, message: string) {
    super(message);
    this.name = 'StorageError';
    this.kind = kind;
  }
}

export function classifyStorageError(err: unknown): StorageError {
  if (err instanceof StorageError) return err;
  const domName =
    err && typeof err === 'object' && 'name' in err ? String((err as { name: unknown }).name) : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');

  if (domName === 'QuotaExceededError' || /quota/i.test(msg)) {
    return new StorageError(
      'quota',
      'Browser storage quota is full. Export a backup or remove unused items to free space.',
    );
  }
  if (domName === 'AbortError' || domName === 'TransactionInactiveError') {
    return new StorageError(
      'transaction',
      'Storage transaction was aborted before committing. Existing data was not altered.',
    );
  }
  if (/blocked/i.test(msg)) {
    return new StorageError(
      'blocked',
      'Database access is temporarily blocked by another open CLIPVAULT tab. Close other tabs and retry.',
    );
  }
  return new StorageError(
    'unknown',
    msg || 'A local storage error occurred. Please try again.',
  );
}

export function formatStorageError(err: unknown, fallbackMessage: string): string {
  const classified = classifyStorageError(err);
  if (classified.kind === 'quota' || classified.kind === 'blocked' || classified.kind === 'transaction' || classified.kind === 'unavailable') {
    return classified.message;
  }
  return fallbackMessage;
}

export interface VaultSnapshot {
  resources: Resource[];
  collections: Collection[];
  settings: Settings;
  status: StorageStatus;
}

class MemoryFallbackStore {
  resources = new Map<string, Resource>();
  collections = new Map<string, Collection>();
  settings: Settings = { ...DEFAULT_SETTINGS };
}

let dbPromise: Promise<IDBDatabase> | null = null;
let unavailablePermanently = false;
let lastStatusError: string | undefined;
const memoryStore = new MemoryFallbackStore();

function isIndexedDBAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined' && window.indexedDB !== null;
  } catch {
    return false;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (!isIndexedDBAvailable()) {
    unavailablePermanently = true;
    lastStatusError = 'IndexedDB is unavailable in this browser context. Using temporary in-memory storage.';
    return Promise.reject(new StorageError('unavailable', lastStatusError));
  }

  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      // Clear cached promise so future calls can retry after transient errors (AUD-03)
      dbPromise = null;
      const classified = classifyStorageError(err);
      lastStatusError = classified.message;
      reject(classified);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_RESOURCES)) {
        const resStore = db.createObjectStore(STORE_RESOURCES, { keyPath: 'id' });
        resStore.createIndex('type', 'type', { unique: false });
        resStore.createIndex('collectionId', 'collectionId', { unique: false });
        resStore.createIndex('isFavorite', 'isFavorite', { unique: false });
        resStore.createIndex('createdAt', 'createdAt', { unique: false });
        resStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) {
        const colStore = db.createObjectStore(STORE_COLLECTIONS, { keyPath: 'id' });
        colStore.createIndex('name', 'name', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      unavailablePermanently = false;
      lastStatusError = undefined;
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      const classified = classifyStorageError(request.error);
      lastStatusError = classified.message;
      reject(classified);
    };

    request.onblocked = () => {
      lastStatusError = 'Database upgrade is blocked by another open CLIPVAULT tab.';
    };
  });

  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(classifyStorageError(request.error));
  });
}

function txComplete(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(classifyStorageError(tx.error));
    tx.onabort = () =>
      reject(
        tx.error
          ? classifyStorageError(tx.error)
          : new StorageError('transaction', 'Storage transaction was aborted. Existing data was not altered.'),
      );
  });
}

export function getStorageStatus(): StorageStatus {
  if (unavailablePermanently || lastStatusError) {
    return { available: false, mode: 'memory', error: lastStatusError };
  }
  return { available: true, mode: 'indexeddb' };
}

export async function loadVaultSnapshot(): Promise<VaultSnapshot> {
  if (unavailablePermanently) {
    return {
      resources: Array.from(memoryStore.resources.values()),
      collections: Array.from(memoryStore.collections.values()),
      settings: { ...memoryStore.settings },
      status: { available: false, mode: 'memory', error: lastStatusError },
    };
  }

  try {
    const db = await openDatabase();
    const tx = db.transaction([STORE_RESOURCES, STORE_COLLECTIONS, STORE_SETTINGS], 'readonly');
    const [resources, collections, settingsRow] = await Promise.all([
      requestToPromise<Resource[]>(tx.objectStore(STORE_RESOURCES).getAll()),
      requestToPromise<Collection[]>(tx.objectStore(STORE_COLLECTIONS).getAll()),
      requestToPromise<{ key: string; value: Settings } | undefined>(
        tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY),
      ),
    ]);

    const settings: Settings = settingsRow?.value
      ? { ...DEFAULT_SETTINGS, ...settingsRow.value }
      : { ...DEFAULT_SETTINGS };

    resources.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    collections.sort((a, b) => a.name.localeCompare(b.name));

    lastStatusError = undefined;
    return {
      resources,
      collections,
      settings,
      status: { available: true, mode: 'indexeddb' },
    };
  } catch (err) {
    const classified = classifyStorageError(err);
    lastStatusError = classified.message;
    // Do NOT set unavailablePermanently on transient errors so future writes retry IndexedDB
    return {
      resources: Array.from(memoryStore.resources.values()),
      collections: Array.from(memoryStore.collections.values()),
      settings: { ...memoryStore.settings },
      status: { available: false, mode: 'memory', error: classified.message },
    };
  }
}

export async function saveResource(resource: Resource): Promise<Resource> {
  const normalized: Resource = {
    ...resource,
    id: resource.id.trim(),
    collectionId: resource.collectionId ? resource.collectionId.trim() : null,
  };
  if (unavailablePermanently) {
    memoryStore.resources.set(normalized.id, normalized);
    return normalized;
  }
  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES], 'readwrite');
  tx.objectStore(STORE_RESOURCES).put(normalized);
  await txComplete(tx);
  lastStatusError = undefined;
  return normalized;
}

export async function deleteResource(id: string): Promise<void> {
  const normalizedId = id.trim();
  if (unavailablePermanently) {
    memoryStore.resources.delete(normalizedId);
    return;
  }
  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES], 'readwrite');
  tx.objectStore(STORE_RESOURCES).delete(normalizedId);
  await txComplete(tx);
  lastStatusError = undefined;
}

export async function touchResourceAccessed(id: string, isoTimestamp: string): Promise<Resource | null> {
  const normalizedId = id.trim();
  if (unavailablePermanently) {
    const existing = memoryStore.resources.get(normalizedId);
    if (!existing) return null;
    const updated = { ...existing, lastAccessedAt: isoTimestamp };
    memoryStore.resources.set(normalizedId, updated);
    return updated;
  }
  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES], 'readwrite');
  const store = tx.objectStore(STORE_RESOURCES);
  const existing = await requestToPromise<Resource | undefined>(store.get(normalizedId));
  if (!existing) {
    await txComplete(tx);
    return null;
  }
  const updated: Resource = { ...existing, lastAccessedAt: isoTimestamp };
  store.put(updated);
  await txComplete(tx);
  return updated;
}

export async function saveCollection(collection: Collection): Promise<Collection> {
  const normalized: Collection = { ...collection, id: collection.id.trim() };
  if (unavailablePermanently) {
    memoryStore.collections.set(normalized.id, normalized);
    return normalized;
  }
  const db = await openDatabase();
  const tx = db.transaction([STORE_COLLECTIONS], 'readwrite');
  tx.objectStore(STORE_COLLECTIONS).put(normalized);
  await txComplete(tx);
  lastStatusError = undefined;
  return normalized;
}

export async function deleteCollectionAtomic(
  collectionId: string,
  mode: 'unassign' | 'delete-resources',
): Promise<{ affectedCount: number }> {
  const normalizedColId = collectionId.trim();
  if (unavailablePermanently) {
    let affected = 0;
    for (const [id, r] of memoryStore.resources.entries()) {
      if (r.collectionId === normalizedColId) {
        affected += 1;
        if (mode === 'delete-resources') {
          memoryStore.resources.delete(id);
        } else {
          memoryStore.resources.set(id, {
            ...r,
            collectionId: null,
            updatedAt: new Date().toISOString(),
          });
        }
      }
    }
    memoryStore.collections.delete(normalizedColId);
    return { affectedCount: affected };
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_COLLECTIONS, STORE_RESOURCES], 'readwrite');
  const colStore = tx.objectStore(STORE_COLLECTIONS);
  const resStore = tx.objectStore(STORE_RESOURCES);

  const allResources = await requestToPromise<Resource[]>(resStore.getAll());
  let affectedCount = 0;
  const now = new Date().toISOString();

  for (const r of allResources) {
    if (r.collectionId === normalizedColId) {
      affectedCount += 1;
      if (mode === 'delete-resources') {
        resStore.delete(r.id);
      } else {
        resStore.put({ ...r, collectionId: null, updatedAt: now });
      }
    }
  }

  colStore.delete(normalizedColId);
  await txComplete(tx);
  lastStatusError = undefined;
  return { affectedCount };
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  try {
    localStorage.setItem('clipvault_theme', settings.theme);
  } catch {
    // Ignore storage quota / privacy errors for theme hint
  }

  if (unavailablePermanently) {
    memoryStore.settings = { ...settings };
    return settings;
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_SETTINGS], 'readwrite');
  tx.objectStore(STORE_SETTINGS).put({ key: SETTINGS_KEY, value: settings });
  await txComplete(tx);
  lastStatusError = undefined;
  return settings;
}

export async function importVaultAtomic(
  payload: VaultExportPayload,
  mode: 'merge' | 'replace',
): Promise<VaultSnapshot> {
  const normalizedCols = payload.collections.map((c) => ({ ...c, id: c.id.trim() }));
  const normalizedRes = payload.resources.map((r) => ({
    ...r,
    id: r.id.trim(),
    collectionId: r.collectionId ? r.collectionId.trim() : null,
  }));

  if (unavailablePermanently) {
    if (mode === 'replace') {
      memoryStore.resources.clear();
      memoryStore.collections.clear();
      memoryStore.settings = { ...DEFAULT_SETTINGS, ...payload.settings };
    }
    for (const c of normalizedCols) {
      memoryStore.collections.set(c.id, c);
    }
    for (const r of normalizedRes) {
      const validCol = r.collectionId && memoryStore.collections.has(r.collectionId) ? r.collectionId : null;
      memoryStore.resources.set(r.id, { ...r, collectionId: validCol });
    }
    return loadVaultSnapshot();
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES, STORE_COLLECTIONS, STORE_SETTINGS], 'readwrite');
  const resStore = tx.objectStore(STORE_RESOURCES);
  const colStore = tx.objectStore(STORE_COLLECTIONS);
  const setStore = tx.objectStore(STORE_SETTINGS);

  if (mode === 'replace') {
    resStore.clear();
    colStore.clear();
    setStore.put({ key: SETTINGS_KEY, value: { ...DEFAULT_SETTINGS, ...payload.settings } });
  }

  const validCollectionIds = new Set<string>();
  if (mode === 'merge') {
    const existingCols = await requestToPromise<Collection[]>(colStore.getAll());
    for (const c of existingCols) validCollectionIds.add(c.id.trim());
  }

  for (const c of normalizedCols) {
    colStore.put(c);
    validCollectionIds.add(c.id);
  }

  for (const r of normalizedRes) {
    const safeCollectionId = r.collectionId && validCollectionIds.has(r.collectionId) ? r.collectionId : null;
    resStore.put({ ...r, collectionId: safeCollectionId });
  }

  await txComplete(tx);

  try {
    if (mode === 'replace') {
      localStorage.setItem('clipvault_theme', payload.settings.theme);
    }
  } catch {
    // ignore
  }

  lastStatusError = undefined;
  return loadVaultSnapshot();
}

export async function clearVaultAtomic(): Promise<void> {
  try {
    localStorage.removeItem('clipvault_theme');
  } catch {
    // ignore storage restrictions
  }

  if (unavailablePermanently) {
    memoryStore.resources.clear();
    memoryStore.collections.clear();
    memoryStore.settings = { ...DEFAULT_SETTINGS };
    return;
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES, STORE_COLLECTIONS, STORE_SETTINGS], 'readwrite');
  tx.objectStore(STORE_RESOURCES).clear();
  tx.objectStore(STORE_COLLECTIONS).clear();
  tx.objectStore(STORE_SETTINGS).clear();
  await txComplete(tx);
  lastStatusError = undefined;
}

export async function seedRecordsAtomic(
  collections: Collection[],
  resources: Resource[],
): Promise<VaultSnapshot> {
  if (unavailablePermanently) {
    for (const c of collections) memoryStore.collections.set(c.id.trim(), { ...c, id: c.id.trim() });
    for (const r of resources) memoryStore.resources.set(r.id.trim(), { ...r, id: r.id.trim() });
    return loadVaultSnapshot();
  }

  const db = await openDatabase();
  const tx = db.transaction([STORE_RESOURCES, STORE_COLLECTIONS], 'readwrite');
  const colStore = tx.objectStore(STORE_COLLECTIONS);
  const resStore = tx.objectStore(STORE_RESOURCES);
  for (const c of collections) colStore.put({ ...c, id: c.id.trim() });
  for (const r of resources) resStore.put({ ...r, id: r.id.trim() });
  await txComplete(tx);
  lastStatusError = undefined;
  return loadVaultSnapshot();
}
