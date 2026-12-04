import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, JOINT_RADIUS as R, MAX_SPEED, MUSCLE_RATE } from '../js/physics/constants.js';
import { buildTerrain } from '../js/physics/terrain.js';
import { createSim, step, centroid } from '../js/physics/sim.js';
import { makeRng } from '../js/ai/rng.js';
import { flat, ice, empty, dot, quad } from './fixtures.js';

const run = (sim, seconds, commands = () => new Float64Array(sim.muscles.length)) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) step(sim, commands(i));
  return sim;
};
const dist = (sim, a, b) => Math.hypot(sim.x[a] - sim.x[b], sim.y[a] - sim.y[b]);
const shove = (sim, vx, vy = 0) => {
  for (let i = 0; i < sim.n; i++) { sim.px[i] = sim.x[i] - vx * DT; sim.py[i] = sim.y[i] - vy * DT; }
  return sim;
};

test('joint dropped on flat ground comes to rest on top', () => {
  const sim = createSim(dot(), { terrain: flat });
  sim.y[0] = sim.py[0] = -2;
  run(sim, 3);
  assert.ok(Math.abs(sim.y[0] + R) < 0.01, `y=${sim.y[0]}`);
});

test('bone keeps its length', () => {
  const sim = createSim(quad, { terrain: flat });
  const before = dist(sim, 0, 1);
  for (let i = 0; i < sim.n; i++) { sim.y[i] -= 1.5; sim.py[i] -= 1.5; }
  run(sim, 3);
  assert.ok(Math.abs(dist(sim, 0, 1) - before) / before < 0.02);
  assert.ok(Math.abs(dist(sim, 0, 2) - 0.5) / 0.5 < 0.02);
});

test('muscles cannot move the centre of mass in zero gravity', () => {
  const sim = createSim(quad, { terrain: empty, gravity: 0 });
  const start = centroid(sim);
  const rng = makeRng(3);
  run(sim, 5, () => Float64Array.from(sim.muscles, () => rng() * 2 - 1));
  const end = centroid(sim);
  assert.ok(Math.hypot(end.x - start.x, end.y - start.y) < 0.01);
});

test('claw holds on a slope where a joint slides', () => {
  const slope = buildTerrain([{ x1: -20, y1: -24, x2: 20, y2: 24, surface: 'ground' }]);
  const travel = (type) => {
    const sim = createSim(dot(type), { terrain: slope });
    const x0 = sim.x[0];
    run(sim, 2);
    return Math.abs(sim.x[0] - x0);
  };
  assert.ok(travel('claw') < 0.1, `claw moved ${travel('claw')}`);
  assert.ok(travel('joint') > 0.5, `joint moved ${travel('joint')}`);
});

test('ice slides at least three times further than ground', () => {
  const slide = (terrain) => {
    const sim = shove(createSim(dot(), { terrain }), 3);
    run(sim, 6);
    return sim.x[0];
  };
  assert.ok(slide(ice) > 3 * slide(flat));
});

test('no joint exceeds the top speed', () => {
  const sim = shove(createSim(dot(), { terrain: empty }), 200);
  step(sim, new Float64Array(0));
  assert.ok(Math.hypot(sim.x[0] - sim.px[0], sim.y[0] - sim.py[0]) <= MAX_SPEED * DT + 1e-9);
});

test('fast joint does not pass through the ground', () => {
  const sim = createSim(dot(), { terrain: flat });
  sim.y[0] = sim.py[0] = -1;
  shove(sim, 0, 80);
  run(sim, 1);
  assert.ok(sim.y[0] < 0);
});

test('same inputs give identical state', () => {
  const play = () => {
    const sim = createSim(quad, { terrain: flat });
    run(sim, 5, (i) => Float64Array.from(sim.muscles, (_, m) => Math.sin(i / 20 + m * 2)));
    return [...sim.x, ...sim.y];
  };
  assert.deepEqual(play(), play());
});

test('muscle length changes no faster than MUSCLE_RATE', () => {
  const sim = createSim(quad, { terrain: empty, gravity: 0 });
  const rest = sim.muscles[0].rest;
  step(sim, Float64Array.of(1, 1));
  assert.ok(sim.muscles[0].target - rest <= MUSCLE_RATE * rest * DT + 1e-12);
});

test('a lone balloon still falls', () => {
  const sim = createSim(dot('balloon'), { terrain: empty });
  const y0 = sim.y[0];
  run(sim, 1);
  assert.ok(sim.y[0] > y0 + 0.5);
});

test('a sim places its lowest joint on the ground at x', () => {
  const sim = createSim(quad, { terrain: flat, x: 4 });
  assert.ok(Math.abs(Math.max(...sim.y) + R) < 1e-9);
  assert.ok(Math.abs(centroid(sim).x - 4) < 1e-9);
});

test('garbage muscle commands do not produce NaN', () => {
  const sim = createSim(quad, { terrain: flat });
  run(sim, 1, () => Float64Array.of(NaN, Infinity));
  assert.ok([...sim.x, ...sim.y].every(Number.isFinite));
});

test('two joints on one spot do not produce NaN', () => {
  const twin = { id: 't', name: 't', color: 0, joints: [{ x: 0, y: 0, type: 'joint' }, { x: 0, y: 0, type: 'joint' }], links: [{ a: 0, b: 1, kind: 'muscle' }] };
  const sim = createSim(twin, { terrain: flat });
  run(sim, 1);
  assert.ok([...sim.x, ...sim.y].every(Number.isFinite));
});

test('a joint spawned on a slope is not kicked off it', () => {
  const slope = buildTerrain([{ x1: -20, y1: -24, x2: 20, y2: 24, surface: 'ground' }]);
  const sim = createSim(dot('claw'), { terrain: slope });
  step(sim, new Float64Array(0));
  assert.ok(Math.hypot(sim.x[0] - sim.px[0], sim.y[0] - sim.py[0]) / DT < 0.2);
});
