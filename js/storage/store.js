// Saved data. A failing browser store never stops the game; `ok` turns false
// so the screen can say that progress is not being kept.

export const MAX_CREATURES = 30;
export const MAX_REPLAYS = 40;
const NEWEST_KEPT = 10;
const PROGRESS_KEY = 'clawlr.progress';
const SETTINGS_KEY = 'clawlr.settings';

export const newRecord = (design) => ({
  id: design.id, design, brain: null, prevBrain: null, replays: [], history: [],
  generation: 0, zoo: false, imported: false, updated: 0,
});

export function sameBody(a, b) {
  const body = (d) => JSON.stringify([d.joints, d.links]);
  return body(a) === body(b);
}

// The record after its drawing changes. A new body forgets what it learned,
// and a visitor stays a visitor however it is edited.
export function updateRecord(record, design) {
  if (sameBody(record.design, design)) return { ...record, design };
  return { ...record, design, brain: null, prevBrain: null, worldBrain: false, replays: [], history: [], generation: 0 };
}

// Keeps the first, the newest ten, and an even spread of the rest.
export function thinReplays(replays, max = MAX_REPLAYS) {
  if (replays.length <= max) return replays;
  const older = replays.slice(0, -NEWEST_KEPT);
  const slots = max - NEWEST_KEPT;
  const spread = Array.from({ length: slots }, (_, i) => older[Math.round((i * (older.length - 1)) / (slots - 1))]);
  return [...spread, ...replays.slice(-NEWEST_KEPT)];
}

export function memoryBackend() {
  const tables = { creatures: new Map(), flops: new Map() };
  const values = new Map();
  return {
    db: {
      getAll: async (table) => [...tables[table].values()],
      keys: async (table) => [...tables[table].keys()],
      put: async (table, value) => { tables[table].set(value.id, value); },
      remove: async (table, id) => { tables[table].delete(id); },
    },
    local: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, String(value)); },
    },
  };
}

const validProgress = (p) => p && typeof p.flags === 'object' && p.flags
  && Object.values(p.flags).every((n) => Number.isInteger(n) && n >= 0 && n <= 3);

export function createStore({ db, local, persistent = true }) {
  const store = { ok: persistent };
  const failed = () => { store.ok = false; };

  const readJson = (key, fallback, valid) => {
    try {
      const value = JSON.parse(local.getItem(key));
      return valid(value) ? value : fallback;
    } catch {
      return fallback;
    }
  };
  const writeJson = (key, value) => {
    try {
      local.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      failed();
      return false;
    }
  };
  const list = async (table) => {
    try {
      return (await db.getAll(table)).sort((a, b) => b.updated - a.updated);
    } catch {
      failed();
      return [];
    }
  };
  const attempt = async (work) => {
    try {
      await work();
      return { ok: true };
    } catch {
      failed();
      return { ok: false, error: 'The browser would not save. Progress is not being kept.' };
    }
  };

  return Object.assign(store, {
    loadProgress: () => readJson(PROGRESS_KEY, { flags: {} }, validProgress),
    saveProgress: (progress) => writeJson(PROGRESS_KEY, progress),
    loadSettings: () => readJson(SETTINGS_KEY, {}, (v) => v && typeof v === 'object'),
    saveSettings: (settings) => writeJson(SETTINGS_KEY, settings),
    listCreatures: () => list('creatures'),
    async saveCreature(record) {
      let ids = [];
      try {
        ids = await db.keys('creatures');
      } catch {
        failed(); // the save below will report it
      }
      if (ids.length >= MAX_CREATURES && !ids.includes(record.id)) {
        return { ok: false, error: `You already have ${MAX_CREATURES} creatures. Delete one first.` };
      }
      return attempt(() => db.put('creatures', { ...record, replays: thinReplays(record.replays), updated: Date.now() }));
    },
    deleteCreature: (id) => attempt(() => db.remove('creatures', id)),
    listFlops: () => list('flops'),
    saveFlop: (flop) => attempt(() => db.put('flops', { ...flop, updated: Date.now() })),
    deleteFlop: (id) => attempt(() => db.remove('flops', id)),
  });
}
