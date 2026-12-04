// The browser backend: IndexedDB for creatures, localStorage for small values.
// The database is named for this game because GitHub Pages projects share one origin.
import { memoryBackend } from './store.js';

const NAME = 'clawlr';
const TABLES = ['creatures', 'flops'];

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => TABLES.forEach((t) => request.result.createObjectStore(t, { keyPath: 'id' }));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function browserBackend() {
  let ready;
  const run = async (table, mode, work) => {
    ready = ready || open();
    const database = await ready;
    return new Promise((resolve, reject) => {
      const tx = database.transaction(table, mode);
      const request = work(tx.objectStore(table));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  const db = {
    getAll: (table) => run(table, 'readonly', (s) => s.getAll()),
    keys: (table) => run(table, 'readonly', (s) => s.getAllKeys()),
    put: (table, value) => run(table, 'readwrite', (s) => s.put(value)),
    remove: (table, id) => run(table, 'readwrite', (s) => s.delete(id)),
  };
  try {
    return { db, local: window.localStorage, persistent: Boolean(window.localStorage) };
  } catch {
    // Blocked storage: play on, and say that progress is not being kept.
    return { db, local: memoryBackend().local, persistent: false };
  }
}
