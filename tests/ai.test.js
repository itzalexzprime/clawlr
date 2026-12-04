import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT } from '../js/physics/constants.js';
import { createSim, step, centroid } from '../js/physics/sim.js';
import { buildTerrain, flatTrack } from '../js/physics/terrain.js';
import { makeRng } from '../js/ai/rng.js';
import { brainShape, createController } from '../js/ai/brain.js';
import { genomeSize } from '../js/ai/net.js';
import { createScorer } from '../js/ai/fitness.js';
import { evaluate } from '../js/ai/evaluate.js';
import { createPopulation, nextGeneration } from '../js/ai/evolution.js';
import { createTrainer } from '../js/ai/trainer.js';
import { PRESETS } from '../data/presets.js';
import { flat, quad } from './fixtures.js';

const track = buildTerrain(flatTrack(60, 0.03, 7));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test('genome size matches the brain shape', () => {
  const shape = brainShape(quad);
  assert.deepEqual(shape, { inputs: 24, hidden: 10, outputs: 2 });
  assert.equal(genomeSize(shape), 25 * 10 + 11 * 2);
  assert.equal(createPopulation(quad, { size: 3, seed: 1 })[0].length, genomeSize(shape));
});

test('same seed gives the same population', () => {
  const make = () => createPopulation(quad, { size: 5, seed: 9 });
  assert.deepEqual(make(), make());
  assert.notDeepEqual(make(), createPopulation(quad, { size: 5, seed: 10 }));
});

test('elites survive unchanged and parents are not mutated', () => {
  const genomes = createPopulation(quad, { size: 10, seed: 1 });
  const copy = genomes.map((g) => Float32Array.from(g));
  const scores = genomes.map((_, i) => i);
  const next = nextGeneration(genomes, scores, makeRng(2));
  assert.equal(next.length, 10);
  assert.deepEqual(next.slice(0, 3), [copy[9], copy[8], copy[7]]);
  assert.deepEqual(genomes, copy);
});

test('seeding from a brain keeps that brain first', () => {
  const seedBrain = createPopulation(quad, { size: 1, seed: 4 })[0];
  const pop = createPopulation(quad, { size: 6, seed: 5, from: seedBrain });
  assert.deepEqual(pop[0], seedBrain);
  assert.notDeepEqual(pop[1], seedBrain);
});

test('random brains score near zero on average', () => {
  for (const design of Object.values(PRESETS)) {
    const scores = createPopulation(design, { size: 50, seed: 11 }).map((g) => evaluate(design, g, { terrain: track, seconds: 12 }).score);
    assert.ok(mean(scores) < 0.5, `${design.name}: ${mean(scores)}`);
  }
});

test('flickering muscles score near zero', () => {
  for (const design of Object.values(PRESETS)) {
    const sim = createSim(design, { terrain: track });
    const scorer = createScorer(sim);
    for (let i = 0; i < 12 / DT; i++) {
      step(sim, Float64Array.from(sim.muscles, (_, m) => ((i + m) % 2 ? 1 : -1)));
      scorer.update(sim);
    }
    assert.ok(Math.abs(scorer.score()) < 0.5, `${design.name}: ${scorer.score()}`);
  }
});

test('a long launch through the air earns only its first half second', () => {
  const sim = createSim(quad, { terrain: flat });
  const scorer = createScorer(sim);
  const none = new Float64Array(sim.muscles.length);
  for (let i = 0; i < 1.2 / DT; i++) { step(sim, none); scorer.update(sim); }
  for (let i = 0; i < sim.n; i++) {
    sim.y[i] -= 0.05; sim.py[i] = sim.y[i] + 6 * DT; sim.px[i] = sim.x[i] - 3 * DT;
  }
  const from = centroid(sim).x;
  for (let i = 0; i < 1 / DT; i++) { step(sim, none); scorer.update(sim); }
  const travelled = centroid(sim).x - from;
  assert.ok(travelled > 2, `travelled ${travelled}`);
  assert.ok(scorer.score() < 1.8, `scored ${scorer.score()}`);
});

test('degenerate designs give finite scores', () => {
  const joint = { x: 0, y: 0, type: 'joint' };
  const designs = [
    { id: 'a', name: 'a', color: 0, joints: [joint], links: [] },
    { id: 'b', name: 'b', color: 0, joints: [joint, { ...joint, x: 0.5 }], links: [{ a: 0, b: 1, kind: 'bone' }] },
    { id: 'c', name: 'c', color: 0, joints: [joint, joint], links: [{ a: 0, b: 1, kind: 'muscle' }] },
  ];
  for (const d of designs) {
    const [genome] = createPopulation(d, { size: 1, seed: 1 });
    assert.ok(Number.isFinite(evaluate(d, genome, { terrain: flat }).score), d.id);
  }
});

test('evaluating twice gives the identical result', () => {
  const [genome] = createPopulation(PRESETS.biscuit, { size: 1, seed: 3 });
  assert.deepEqual(evaluate(PRESETS.biscuit, genome, { terrain: track }), evaluate(PRESETS.biscuit, genome, { terrain: track }));
});

test('a mirrored sim gets mirrored inputs and walks the mirror image', () => {
  const [genome] = createPopulation(PRESETS.biscuit, { size: 1, seed: 3 });
  const walk = (mirrored) => {
    const sim = createSim(PRESETS.biscuit, { terrain: flat });
    if (mirrored) {
      for (let i = 0; i < sim.n; i++) { sim.x[i] *= -1; sim.px[i] *= -1; }
      sim.mirrored = true;
    }
    const control = createController(PRESETS.biscuit, genome);
    const commands = new Float64Array(sim.muscles.length);
    for (let i = 0; i < 4 / DT; i++) { control(sim, commands); step(sim, commands); }
    return centroid(sim).x;
  };
  assert.ok(Math.abs(walk(false) + walk(true)) < 1e-6);
});

test('trainer reports generation, best, mean and four leaders', () => {
  const trainer = createTrainer({ design: quad, size: 8, seed: 1, segments: flatTrack(30, 0.03, 7), x: 0 });
  const a = trainer.runGeneration();
  assert.equal(a.generation, 1);
  assert.equal(a.leaders.length, 4);
  assert.ok(a.best.score >= a.mean);
  assert.equal(trainer.runGeneration().generation, 2);
});

test('every preset fits the starting limits', () => {
  for (const d of Object.values(PRESETS)) {
    const count = (list, f) => list.filter(f).length;
    assert.ok(d.joints.length <= 11, d.name);
    assert.ok(count(d.links, (l) => l.kind === 'bone') <= 12, d.name);
    assert.ok(count(d.links, (l) => l.kind === 'muscle') <= 10, d.name);
    assert.ok(count(d.joints, (j) => j.type === 'claw') <= 2, d.name);
    assert.ok(d.joints.every((j) => j.type === 'joint' || j.type === 'claw'), d.name);
  }
});
