import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../js/physics/constants.js';
import { flatTrack } from '../js/physics/terrain.js';
import { createTrainer } from '../js/ai/trainer.js';
import { createRun } from '../js/game/adventure.js';
import { limitsFor, reachFlag, worldOpen, START_PROGRESS } from '../js/game/unlocks.js';
import { WORLDS } from '../data/worlds.js';
import { PRESETS } from '../data/presets.js';

const meadow = WORLDS[0];
const all = WORLDS.reduce((p, w) => reachFlag(p, w.id, w.flags.length).progress, START_PROGRESS);

test('starting limits', () => {
  assert.deepEqual(limitsFor(START_PROGRESS), { joints: 11, bones: 12, muscles: 10, claws: 2, colors: 3, balloon: false, weight: false });
});

test('reaching every flag unlocks everything', () => {
  assert.deepEqual(limitsFor(all), { joints: 20, bones: 30, muscles: 20, claws: 8, colors: 8, balloon: true, weight: true });
});

test('reaching a flag twice unlocks nothing new', () => {
  const once = reachFlag(START_PROGRESS, 'meadow', 1);
  assert.ok(once.unlocked.length > 0);
  assert.deepEqual(reachFlag(once.progress, 'meadow', 1).unlocked, []);
  assert.deepEqual(START_PROGRESS, { flags: {} });
});

test('the gully stays closed until the meadow is finished', () => {
  assert.equal(worldOpen(START_PROGRESS, 'meadow'), true);
  assert.equal(worldOpen(START_PROGRESS, 'gully'), false);
  assert.equal(worldOpen(reachFlag(START_PROGRESS, 'meadow', meadow.flags.length).progress, 'gully'), true);
});

test('the meadow has real hills', () => {
  const ys = meadow.segments.flatMap((s) => (s.x1 === s.x2 ? [] : [s.y1, s.y2]));
  assert.ok(Math.max(...ys) - Math.min(...ys) >= 0.6);
  const slopes = meadow.segments.filter((s) => s.x2 > s.x1).map((s) => Math.abs((s.y2 - s.y1) / (s.x2 - s.x1)));
  assert.ok(Math.max(...slopes) >= 0.1);
  assert.ok(meadow.goalX >= 18);
});

test('falling returns the creature to its last flag', () => {
  const run = createRun(PRESETS.biscuit, null, meadow, { flag: 1 });
  for (let i = 0; i < run.sim.n; i++) { run.sim.y[i] += 50; run.sim.py[i] += 50; }
  assert.ok(run.step().some((e) => e.type === 'fell'));
  const x = run.sim.x.reduce((a, b) => a + b) / run.sim.n;
  assert.ok(Math.abs(x - meadow.flags[0]) < 0.5, `x=${x}`);
  assert.equal(run.flag, 1);
});

test('a creature that goes nowhere is quietly returned', () => {
  const run = createRun(PRESETS.biscuit, null, meadow);
  const seen = [];
  for (let i = 0; i < 13 / DT; i++) seen.push(...run.step().map((e) => e.type));
  assert.ok(seen.includes('stuck'));
  assert.equal(run.done, false);
});

test('a Biscuit trained only on the flat track finishes the meadow', (t) => {
  const trainer = createTrainer({ design: PRESETS.biscuit, size: 40, seed: 1, segments: flatTrack(60, 0.03, 7), x: 0 });
  let result;
  for (let g = 0; g < 60; g++) result = trainer.runGeneration();
  const run = createRun(PRESETS.biscuit, result.best.genome, meadow);
  let steps = 0;
  let returns = 0;
  while (!run.done && steps < 400 / DT) {
    returns += run.step().filter((e) => e.type === 'stuck' || e.type === 'fell').length;
    steps += 1;
  }
  t.diagnostic(`flags ${run.flag}/${meadow.flags.length} after ${(steps * DT).toFixed(0)} s, ${returns} returns`);
  assert.equal(run.done, true);
});

test('a creature told to stop is not treated as stuck', () => {
  const run = createRun(PRESETS.biscuit, null, meadow);
  const seen = [];
  for (let i = 0; i < 20 / DT; i++) seen.push(...run.step(false).map((e) => e.type));
  assert.deepEqual(seen, []);
});
