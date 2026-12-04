import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWatcher } from '../js/game/events.js';
import { commentFor, EVENT_TYPES } from '../js/game/commentary.js';
import { ACHIEVEMENTS, newAchievements } from '../js/game/achievements.js';
import { rankFlops } from '../js/game/flops.js';
import { createSim, step } from '../js/physics/sim.js';
import { DT } from '../js/physics/constants.js';
import { makeRng } from '../js/ai/rng.js';
import { PRESETS } from '../data/presets.js';
import { flat } from './fixtures.js';

test('commentary names the creature and never says undefined', () => {
  const rng = makeRng(1);
  for (const type of [...EVENT_TYPES, 'not-a-real-event']) {
    for (let i = 0; i < 20; i++) {
      const line = commentFor({ type }, 'Biscuit', rng);
      assert.ok(line.includes('Biscuit'), line);
      assert.ok(!/undefined|\{|\}/.test(line), line);
    }
  }
});

test('turning a creature upside down is noticed once', () => {
  const sim = createSim(PRESETS.biscuit, { terrain: flat });
  const watcher = createWatcher(sim);
  const none = new Float64Array(sim.muscles.length);
  for (let i = 0; i < 1.5 / DT; i++) { step(sim, none); watcher.update(sim); }
  for (let i = 0; i < sim.n; i++) { sim.y[i] = sim.py[i] = -2.5 - sim.y[i]; }
  const seen = [];
  for (let i = 0; i < 0.3 / DT; i++) { step(sim, none); seen.push(...watcher.update(sim).map((e) => e.type)); }
  assert.equal(seen.filter((t) => t === 'flip').length, 1);
});

test('a creature that stands still is eventually called stuck', () => {
  const sim = createSim(PRESETS.biscuit, { terrain: flat });
  const watcher = createWatcher(sim);
  const none = new Float64Array(sim.muscles.length);
  const seen = [];
  for (let i = 0; i < 10 / DT; i++) { step(sim, none); seen.push(...watcher.update(sim).map((e) => e.type)); }
  assert.deepEqual(seen, ['stuck']);
});

test('there are twelve achievements and each is awarded once', () => {
  assert.equal(ACHIEVEMENTS.length, 12);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 12);
  const first = newAchievements({ flips: 1 }, []);
  assert.ok(first.length >= 1);
  assert.deepEqual(newAchievements({ flips: 1 }, first), []);
  assert.deepEqual(newAchievements({}, []), []);
});

test('the flop list keeps the twelve most dramatic and does not mutate', () => {
  let list = [];
  for (let i = 0; i < 20; i++) list = rankFlops(list, { id: `f${i}`, creatureId: `c${i}`, type: 'flip', drama: i });
  assert.equal(list.length, 12);
  assert.equal(list[0].drama, 19);
  const before = [...list];
  const same = rankFlops(list, { id: 'x', creatureId: 'c19', type: 'flip', drama: 1 });
  assert.deepEqual(same, before);
  assert.equal(rankFlops(list, { id: 'y', creatureId: 'c19', type: 'flip', drama: 99 })[0].id, 'y');
  assert.deepEqual(list, before);
});
