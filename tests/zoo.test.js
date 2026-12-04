import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../js/physics/constants.js';
import { centroid } from '../js/physics/sim.js';
import { createZoo } from '../js/game/zoo.js';
import { createPopulation } from '../js/ai/evolution.js';
import { PRESETS } from '../data/presets.js';
import { dot } from './fixtures.js';

const [genome] = createPopulation(PRESETS.biscuit, { size: 1, seed: 3 });

test('a creature turns around at the fence', () => {
  const zoo = createZoo([{ design: PRESETS.biscuit, genome }], { width: 6 });
  const [member] = zoo.members;
  for (let i = 0; i < member.sim.n; i++) { member.sim.x[i] += 4; member.sim.px[i] += 4; }
  zoo.step();
  assert.equal(member.sim.mirrored, true);
  for (let i = 0; i < member.sim.n; i++) { member.sim.x[i] -= 8; member.sim.px[i] -= 8; }
  zoo.step();
  assert.equal(member.sim.mirrored, false);
});

test('nobody ever leaves the zoo or breaks', () => {
  const entries = Array.from({ length: 5 }, () => ({ design: PRESETS.biscuit, genome }));
  const zoo = createZoo(entries, { width: 6 });
  for (let i = 0; i < 40 / DT; i++) zoo.step();
  for (const m of zoo.members) {
    const { x, y } = centroid(m.sim);
    assert.ok(Math.abs(x) < 5 && y < 0.5 && Number.isFinite(x + y), `${x},${y}`);
  }
});

test('only twelve fit, and an empty zoo is fine', () => {
  const zoo = createZoo(Array.from({ length: 15 }, () => ({ design: dot(), genome: null })), { width: 6 });
  assert.equal(zoo.members.length, 12);
  const none = createZoo([], { width: 6 });
  none.step();
  assert.equal(none.members.length, 0);
});
