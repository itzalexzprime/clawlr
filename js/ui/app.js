// Shared state and screen switching. State objects are replaced, not edited.
import { toast } from './dom.js';
import { ACHIEVEMENTS, newAchievements } from '../game/achievements.js';
import { rankFlops } from '../game/flops.js';
import { reachFlag } from '../game/unlocks.js';

export function createApp(host, { store, sfx, music, screens }) {
  let settings = { stats: {}, badges: [], ...store.loadSettings() };
  let progress = store.loadProgress();
  let creatures = [];
  let unmount = null;
  let params = {};
  let token = 0;
  let filing = Promise.resolve(); // flops arriving together are filed in turn

  const warn = () => {
    if (store.ok || document.querySelector('.banner')) return;
    const banner = document.createElement('div');
    banner.className = 'banner';
    banner.textContent = 'This browser is not saving. You can play, but progress will be lost.';
    document.body.append(banner);
  };
  const setSettings = (patch) => {
    settings = { ...settings, ...patch };
    store.saveSettings(settings);
    warn();
  };

  const award = () => {
    const fresh = newAchievements(settings.stats, settings.badges);
    if (!fresh.length) return;
    setSettings({ badges: [...settings.badges, ...fresh] });
    const { title, text } = ACHIEVEMENTS.find((a) => a.id === fresh[0]);
    toast(`Achievement: ${title}. ${text}`);
    sfx.play('badge');
  };
  const setStat = (name, value) => {
    setSettings({ stats: { ...settings.stats, [name]: value } });
    award();
  };

  const fileFlop = async (flop) => {
    const list = await store.listFlops();
    const next = rankFlops(list, flop);
    if (next === list || !next.includes(flop)) return;
    await Promise.all(list.filter((f) => !next.includes(f)).map((f) => store.deleteFlop(f.id)));
    await store.saveFlop(flop);
    warn();
  };

  const app = {
    store,
    sfx,
    music,
    get settings() { return settings; },
    get progress() { return progress; },
    get creatures() { return creatures; },
    setSettings,
    count: (name, amount = 1) => setStat(name, (settings.stats[name] || 0) + amount),
    best: (name, value) => { if (value > (settings.stats[name] || 0)) setStat(name, value); },
    find: (id) => creatures.find((c) => c.id === id),
    current: () => app.find(settings.current) || creatures[0] || null,
    setCurrent: (id) => setSettings({ current: id }),
    async save(record) {
      const result = await store.saveCreature(record);
      // Keep it in memory even when the browser refuses to store it.
      if (result.ok || !store.ok) creatures = [record, ...creatures.filter((c) => c.id !== record.id)];
      if (!result.ok) toast(result.error);
      warn();
      app.best('zooSize', creatures.filter((c) => c.zoo).length);
      return result.ok || !store.ok;
    },
    async remove(id) {
      await store.deleteCreature(id);
      creatures = creatures.filter((c) => c.id !== id);
      warn();
    },
    reach(worldId, count) {
      const out = reachFlag(progress, worldId, count);
      if (out.progress === progress) return [];
      progress = out.progress;
      store.saveProgress(progress);
      warn();
      app.count('flags');
      return out.unlocked;
    },
    addFlop(flop) {
      filing = filing.then(() => fileFlop(flop)).catch(() => {});
      return filing;
    },
    go(name, next = {}) {
      params = next;
      if (location.hash === `#${name}`) render();
      else location.hash = name;
    },
  };

  async function render() {
    const mine = ++token;
    const name = location.hash.slice(1);
    const screen = screens[name] || screens.home;
    unmount?.();
    unmount = null;
    document.querySelectorAll('dialog, .toast').forEach((n) => n.remove());
    try {
      const off = await screen(host, app, params);
      if (mine !== token) off?.();
      else unmount = off;
    } catch (error) {
      host.textContent = `Something broke on this screen: ${error.message}. Reload the page to continue.`;
      throw error;
    }
    params = {};
  }

  return {
    ...app,
    async start() {
      creatures = await store.listCreatures();
      warn();
      window.addEventListener('hashchange', render);
      window.addEventListener('pointerdown', sfx.unlock, { passive: true });
      window.addEventListener('keydown', sfx.unlock);
      await render();
    },
  };
}
