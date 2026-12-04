import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, MAX_SPEED } from '../js/physics/constants.js';
import { centroid } from '../js/physics/sim.js';
import { createSandbox } from '../js/game/sandbox.js';
import { PRESETS } from '../data/presets.js';
import { dot } from './fixtures.js';

const run = (box, seconds) => { for (let i = 0; i < seconds / DT; i++) box.step(); };
const finite = (box) => box.creatures.every((c) => [...c.sim.x, ...c.sim.y].every(Number.isFinite));

test('a trampoline bounces a ball higher than the ground does', () => {
  const bounce = (withToy) => {
    const box = createSandbox();
    if (withToy) box.addToy('trampoline', 0, 0);
    const ball = box.addToy('ball', 0, -2);
    run(box, 0.7);
    let peak = 0;
    for (let i = 0; i < 1.5 / DT; i++) { box.step(); peak = Math.max(peak, -ball.sim.y[0]); }
    return peak;
  };
  assert.ok(bounce(true) > bounce(false) + 0.5, `${bounce(true)} vs ${bounce(false)}`);
});

test('a fan pushes a creature along', () => {
  const drift = (fan) => {
    const box = createSandbox();
    const creature = box.add({ design: dot(), genome: null, x: 0.5 });
    if (fan) box.addToy('fan', 0, 0);
    box.setWind(12);
    const from = centroid(creature.sim).x;
    run(box, 2);
    return centroid(creature.sim).x - from;
  };
  assert.ok(drift(true) > drift(false) + 0.3);
});

test('a dragged joint cannot be flung faster than the top speed', () => {
  const box = createSandbox();
  box.add({ design: PRESETS.biscuit, genome: null, x: 0 });
  const { sim } = box.creatures[0];
  const handle = box.grab(sim.x[2], sim.y[2]);
  assert.ok(handle);
  box.dragTo(handle, 100, -50);
  const before = { x: sim.x[handle.i], y: sim.y[handle.i] };
  box.step();
  assert.ok(Math.hypot(sim.x[handle.i] - before.x, sim.y[handle.i] - before.y) <= MAX_SPEED * DT + 1e-9);
  run(box, 3);
  assert.ok(finite(box));
});

test('holding two joints of one creature stays stable', () => {
  const box = createSandbox();
  box.add({ design: PRESETS.biscuit, genome: null, x: 0 });
  const { sim } = box.creatures[0];
  const a = box.grab(sim.x[0], sim.y[0]);
  const b = box.grab(sim.x[1], sim.y[1]);
  box.dragTo(a, -2, -1);
  box.dragTo(b, 2, -1);
  run(box, 2);
  assert.ok(finite(box));
});

test('the seventh creature is refused', () => {
  const box = createSandbox();
  for (let i = 0; i < 6; i++) assert.ok(box.add({ design: dot(), genome: null, x: i }));
  assert.equal(box.add({ design: dot(), genome: null, x: 0 }), null);
});

test('letting go after clearing is harmless, and gravity can be changed', () => {
  const box = createSandbox();
  box.add({ design: dot(), genome: null, x: 0 });
  const handle = box.grab(box.creatures[0].sim.x[0], box.creatures[0].sim.y[0]);
  box.clear();
  box.dragTo(handle, 1, 1);
  box.release(handle);
  run(box, 0.5);
  assert.equal(box.creatures.length, 0);
  box.add({ design: dot(), genome: null, x: 0 });
  box.setGravity(0);
  assert.equal(box.creatures[0].sim.gravity, 0);
});

test('removing at a point takes away the toy there', () => {
  const box = createSandbox();
  box.addToy('ramp', 2, 0);
  assert.equal(box.removeAt(2.5, -0.1), true);
  assert.equal(box.toys.length, 0);
  assert.equal(box.removeAt(9, -3), false);
});
