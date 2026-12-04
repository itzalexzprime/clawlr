// The small problems left open after the first release.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../js/physics/constants.js';
import { centroid } from '../js/physics/sim.js';
import { createSandbox, HALF_WIDTH, YARD_HEIGHT } from '../js/game/sandbox.js';
import { createStore, memoryBackend, newRecord } from '../js/storage/store.js';
import { decodeCreature } from '../js/storage/codec.js';
import { createApp } from '../js/ui/app.js';
import { learned, historyFor } from '../js/ui/screens/trainSession.js';
import { PRESETS } from '../data/presets.js';
import { dot } from './fixtures.js';

const run = (box, seconds) => { for (let i = 0; i < seconds / DT; i++) box.step(); };

test('a creature and a ball thrown upward in zero gravity stay in the yard', () => {
  const box = createSandbox();
  box.setGravity(0);
  const creature = box.add({ design: PRESETS.biscuit, genome: null, x: 0 });
  const ball = box.addToy('ball', 3, -1);
  for (const sim of [creature.sim, ball.sim]) {
    for (let i = 0; i < sim.n; i++) { sim.py[i] = sim.y[i] + 7 * DT; sim.px[i] = sim.x[i] - 3 * DT; }
  }
  run(box, 20);
  for (const sim of [creature.sim, ball.sim]) {
    const { x, y } = centroid(sim);
    assert.ok(y > -YARD_HEIGHT - 0.1 && y < 0.1 && Math.abs(x) <= HALF_WIDTH, `${x},${y}`);
  }
});

test('creatures are still dropped onto the floor, not onto the lid', () => {
  const box = createSandbox();
  const creature = box.add({ design: dot(), genome: null, x: 1 });
  assert.ok(centroid(creature.sim).y > -0.2, `${centroid(creature.sim).y}`);
});

test('a joint cannot be dragged above the yard', () => {
  const box = createSandbox();
  box.add({ design: dot(), genome: null, x: 0 });
  const { sim } = box.creatures[0];
  const handle = box.grab(sim.x[0], sim.y[0]);
  box.dragTo(handle, 0, -500);
  assert.ok(handle.y >= -YARD_HEIGHT);
});

test('saving does not read every creature back', async () => {
  const backend = memoryBackend();
  let reads = 0;
  const getAll = backend.db.getAll;
  backend.db.getAll = (table) => { reads += 1; return getAll(table); };
  const store = createStore(backend);
  assert.equal((await store.saveCreature(newRecord(PRESETS.biscuit))).ok, true);
  assert.equal(reads, 0);
});

const code = (patch) => {
  const raw = { n: 'x', c: 0, j: [[0, 0, 'joint'], [1, 0, 'joint']], l: [[0, 1, 'muscle']], w: '', ...patch };
  return `CLW1.${Buffer.from(JSON.stringify(raw)).toString('base64')}`;
};

test('a damaged brain is explained in plain words', () => {
  assert.equal(decodeCreature(code({ w: '!!!not base64' })).error, 'Brain data is damaged.');
});

test('a name cannot carry invisible direction controls', () => {
  assert.equal(decodeCreature(code({ n: '‮abc⁦d‏' })).design.name, 'abcd');
});

test('many flops at once never leave more than twelve', async () => {
  const store = createStore(memoryBackend());
  const app = createApp(null, { store, sfx: { play: () => {} }, screens: {} });
  await Promise.all(Array.from({ length: 30 }, (_, i) => app.addFlop({
    id: `f${i}`, creatureId: `c${i % 20}`, type: 'flip', drama: i,
  })));
  const flops = await store.listFlops();
  assert.equal(flops.length, 12);
  assert.equal(new Set(flops.map((f) => f.creatureId)).size, 12);
});

test('the graph keeps flat-ground and world distances apart', () => {
  const result = { best: { score: 5, genome: new Float32Array(2) }, mean: 2 };
  const flat = learned({ history: [], replays: [] }, result, 1, null, 0);
  const rink = learned(flat, result, 2, 'rink', 6);
  assert.equal(historyFor(rink.history, null).length, 1);
  assert.equal(historyFor(rink.history, 'rink').length, 1);
  assert.equal(historyFor([{ best: 1, mean: 1 }], null).length, 1);
  assert.equal(rink.worldBrain, true);
  assert.equal(rink.replays[1].track, 'rink');
});
