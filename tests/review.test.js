// One test per problem found by the independent review.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addJoint, connect, emptyDesign, moveJoint, validate, createDrafts } from '../js/editor/model.js';
import { limitsFor } from '../js/game/unlocks.js';
import { createRun } from '../js/game/adventure.js';
import { createWalker } from '../js/game/walker.js';
import { createShow } from '../js/ui/screens/trainShow.js';
import { beginHere } from '../js/ui/screens/trainSession.js';
import { createStore, memoryBackend, newRecord, updateRecord } from '../js/storage/store.js';
import { watchPointers } from '../js/ui/pointer.js';
import { buildTerrain } from '../js/physics/terrain.js';
import { createPopulation } from '../js/ai/evolution.js';
import { packFloats } from '../js/storage/codec.js';
import { DT } from '../js/physics/constants.js';
import { TRAINING_TRACK } from '../data/track.js';
import { WORLDS } from '../data/worlds.js';
import { PRESETS } from '../data/presets.js';

const limits = limitsFor({ flags: {} });
const biscuit = PRESETS.biscuit;
const [genome] = createPopulation(biscuit, { size: 1, seed: 3 });
const joint = (x, y) => ({ x, y, type: 'joint' });
const design = (joints, links) => ({ id: 'd', name: 'd', color: 0, joints, links });

// I1: the unlock bypass
test('an edited visitor is still a visitor', () => {
  const visitor = { ...newRecord(biscuit), brain: 'abc', imported: true, generation: 4 };
  const moved = { ...biscuit, joints: biscuit.joints.map((j, i) => (i ? j : { ...j, x: j.x + 0.1 })) };
  const out = updateRecord(visitor, moved);
  assert.equal(out.imported, true);
  assert.equal(out.brain, null);
  assert.equal(updateRecord(visitor, { ...biscuit, name: 'New' }).brain, 'abc');
});

test('joints outside the drawing area and doubled links are errors', () => {
  const pole = design([joint(0, 0), joint(1, 0), joint(2, -10)], [{ a: 0, b: 1, kind: 'muscle' }, { a: 1, b: 2, kind: 'bone' }]);
  assert.match(validate(pole, limits).errors.join(), /drawing area/);
  const doubled = design([joint(0, 0), joint(1, 0)], [{ a: 0, b: 1, kind: 'muscle' }, { a: 1, b: 0, kind: 'muscle' }]);
  assert.match(validate(doubled, limits).errors.join(), /same two joints/);
});

// I2: adventure flops must replay what happened
test('waiting before Go does not change what a replay shows', () => {
  const meadow = WORLDS[0];
  const run = createRun(biscuit, genome, meadow);
  for (let i = 0; i < 3 / DT; i++) run.step(false);
  for (let i = 0; i < 4 / DT; i++) run.step(true);
  const replay = createWalker(biscuit, genome, buildTerrain(meadow.segments), 0);
  for (let i = 0; i < Math.round(run.age / DT); i++) replay.step();
  assert.equal(run.replayable, true);
  assert.ok(Math.abs(run.age - 4) < 0.01, `${run.age}`);
  assert.deepEqual([...run.sim.x], [...replay.sim.x]);
});

test('stopping mid-walk means later mishaps are not recorded', () => {
  const run = createRun(biscuit, genome, WORLDS[0]);
  run.step(true);
  run.step(false);
  run.step(true);
  assert.equal(run.replayable, false);
});

// I3: training replays use the ground they were learned on
test('a replay is run on its own track and start point', () => {
  const app = { count: () => {}, addFlop: () => {}, sfx: { play: () => {} } };
  const show = createShow(app, biscuit, buildTerrain([...TRAINING_TRACK]), { track: null, x: 0, say: () => {}, wantNext: () => {} });
  show.replay({ brain: packFloats(genome), track: 'rink', x: 6 });
  const rink = WORLDS.find((w) => w.id === 'rink');
  const expected = createWalker(biscuit, genome, buildTerrain(rink.segments), 6);
  assert.deepEqual([...show.walkers[0].sim.x], [...expected.sim.x]);
});

// I4: no real storage must be announced
test('a stand-in store admits it is not saving', async () => {
  const store = createStore({ ...memoryBackend(), persistent: false });
  assert.equal(store.ok, false);
  assert.equal((await store.saveCreature(newRecord(biscuit))).ok, true);
});

// Train here must never lose the flat-ground brain
test('a second Train here keeps the original backup brain', () => {
  const first = beginHere({ brain: 'flat', prevBrain: null, worldBrain: false });
  assert.equal(first.prevBrain, 'flat');
  const second = beginHere({ ...first, brain: 'rink-1', worldBrain: true });
  assert.equal(second.prevBrain, 'flat');
});

// A joint dragged onto another
test('a joint cannot be dropped onto another, and a tiny muscle is pointed out', () => {
  let d = addJoint(addJoint(emptyDesign(), 0, -0.5, 'joint'), 1, -0.5, 'joint');
  d = connect(d, 0, 1, 'muscle');
  assert.equal(moveJoint(d, 1, 0.01, -0.5), d);
  const tiny = design([joint(0, 0), joint(0, 0)], [{ a: 0, b: 1, kind: 'muscle' }]);
  assert.match(validate(tiny, limits).warnings.join(), /too short/);
});

// Back gesture
test('an unsaved drawing is kept when the editor is left, once', () => {
  const drafts = createDrafts();
  drafts.keep('new', 'drawing');
  assert.equal(drafts.take('other'), null);
  assert.equal(drafts.take('new'), 'drawing');
  assert.equal(drafts.take('new'), null);
});

// A lost finger-lift
test('a new first finger clears one whose lift was never reported', () => {
  const listeners = {};
  const canvas = {
    addEventListener: (type, fn) => { listeners[type] = fn; },
    removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
  };
  const log = [];
  watchPointers(canvas, { tap: () => log.push('tap'), pinch: () => log.push('pinch') });
  const send = (type, pointerId) => listeners[type]({ pointerId, isPrimary: true, button: 0, clientX: 1, clientY: 1 });
  send('pointerdown', 1);
  send('pointerdown', 2);
  send('pointerup', 2);
  assert.deepEqual(log, ['tap']);
});
