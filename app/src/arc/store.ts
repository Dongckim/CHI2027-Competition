// My Arcs, on this phone only: IndexedDB database "arc", object store "arcs" (key = Arc.id). Never sent to a server.
// When IndexedDB is blocked (some private windows) the Arcs live in memory until the tab closes; `persistent` says so.
import { TRIBE, OLD_TRIBE, tribeNow } from './tribes.js';
import { useSyncExternalStore } from 'react';
import type { Arc } from '../engine/types';

const DB = 'arc', STORE = 'arcs';
let memory = new Map<string, Arc>();
let persistent = true;
let ready: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  return (ready ??= new Promise(resolve => {
    try {
      let settled = false;
      const done = (db: IDBDatabase | null) => { if (settled) return; settled = true; if (!db) persistent = false; resolve(db); };
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => done(req.result);
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
      // a browser that never answers (audit 11/27: Home stayed blank): after 3 s, memory only, with the note that says so.
      // Only if it has not answered: it used to fire anyway, so every tab called itself memory-only 3 s in and stopped
      // reading what other tabs saved (12/03: a move opened in a new tab never showed in the first one)
      setTimeout(() => done(null), 3000);
    } catch { persistent = false; resolve(null); }
  }));
}

const tx = async <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> => {
  const db = await open();
  if (!db) return undefined;
  return new Promise(resolve => {
    try {
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { persistent = false; resolve(undefined); };
    } catch { persistent = false; resolve(undefined); }
  });
};

// Newest first. Loaded once, then kept in memory and written through.
let list: Arc[] | null = null;
const listeners = new Set<() => void>();
const changed = () => { list = [...memory.values()].sort((a, b) => b.createdAt - a.createdAt); listeners.forEach(l => l()); };

export async function loadArcs(): Promise<Arc[]> {
  if (list) return list;
  // a record this version cannot draw is left out, not shown (audit 11/27: one bad record took Home down)
  const stored = ((await tx<Arc[]>('readonly', s => s.getAll() as IDBRequest<Arc[]>)) ?? [])
    .map(a => (a && a.tribe in OLD_TRIBE ? { ...a, tribe: tribeNow(a.tribe) } : a)) // saved before the 12 tribes (12/02)
    .filter(a => a && typeof a.id === 'string' && typeof a.query === 'string' && Array.isArray(a.nodes) && a.tribe in TRIBE);
  memory = new Map([...stored, ...memory.values()].map(a => [a.id, a]));
  changed();
  if (list!.length) keepOnPhone();
  return list!;
}

// another tab that saves or deletes an Arc tells this one, which reads them again (audit 11/27: a link opened in a new
// tab added an Arc the first tab never showed)
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('arc') : null;
if (channel) channel.onmessage = () => { if (!persistent) return; list = null; memory = new Map(); loadArcs(); }; // memory-only Arcs are this tab's alone
const tell = () => { try { channel?.postMessage('changed'); } catch { /* closed */ } };

export async function saveArc(arc: Arc) {
  await loadArcs(); // first save in this tab (e.g. a link opened 18): read the stored Arcs, or the list would be just this one
  memory.set(arc.id, arc);
  changed();
  await tx('readwrite', s => s.put(arc));
  tell();
  keepOnPhone();
}

/** The Arc just deleted, so My Arcs can offer "Deleted · Undo" for a few seconds. */
export let lastDeleted: { arc: Arc; at: number } | null = null;
export async function deleteArc(id: string) {
  await loadArcs();
  const gone = memory.get(id);
  if (gone) lastDeleted = { arc: gone, at: Date.now() };
  memory.delete(id);
  changed();
  await tx('readwrite', s => s.delete(id));
  tell();
}

// Ask the browser to keep this site's data when the phone runs short of space (user 11/25 「하루 지나면 페이지가 사라지는데
// … 한 일주일 정도 데이터가 핸드폰에 저장」). Once there is an Arc to keep; the browser decides (Safari grants it more readily
// to a Home Screen app). Best effort: no prompt in Safari or Chrome, nothing when the API is missing.
let asked = false;
function keepOnPhone() {
  if (asked || typeof navigator === 'undefined' || !navigator.storage?.persist) return;
  asked = true;
  navigator.storage.persisted().then(p => (p ? true : navigator.storage.persist())).catch(() => {});
}

export const getArc = async (id: string) => (await loadArcs()).find(a => a.id === id) ?? null;
export const isPersistent = () => persistent;

/** null while loading, then the Arcs newest first. */
export function useArcs(): Arc[] | null {
  return useSyncExternalStore(cb => { listeners.add(cb); if (!list) loadArcs(); return () => listeners.delete(cb); }, () => list);
}
