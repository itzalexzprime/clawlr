import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShow } from '../js/ui/screens/trainShow.js';
import { createPopulation } from '../js/ai/evolution.js';
import { buildTerrain } from '../js/physics/terrain.js';
import { DT } from '../js/physics/constants.js';
import { TRAINING_TRACK } from '../data/track.js';
import { PRESETS } from '../data/presets.js';

const app = { count: () => {}, addFlop: () => {}, sfx: { play: () => {} } };
const result = (n) => ({ best: { score: n }, leaders: createPopulation(PRESETS.biscuit, { size: 4, seed: n }) });
const make = (wants) => createShow(app, PRESETS.biscuit, buildTerrain([...TRAINING_TRACK]), {
  track: null, x: 0, say: () => {}, wantNext: () => wants.push(true),
});
const watch = (show, seconds) => { for (let i = 0; i < seconds / DT; i++) show.step(); };

test('showing a generation asks for the one after it', () => {
  const wants = [];
  const show = make(wants);
  show.offer(result(1));
  assert.equal(wants.length, 1);
  assert.equal(show.walkers.length, 4);
});

test('a waiting generation is shown after ten seconds and training goes on', () => {
  const wants = [];
  const show = make(wants);
  show.offer(result(1));
  show.offer(result(2));
  watch(show, 5);
  assert.equal(wants.length, 1);
  watch(show, 5.1);
  assert.equal(wants.length, 2);
});

test('a generation that arrives late is shown without asking twice', () => {
  const wants = [];
  const show = make(wants);
  show.offer(result(1));
  watch(show, 25);
  assert.equal(wants.length, 1);
  show.offer(result(2));
  watch(show, 10.1);
  assert.equal(wants.length, 2);
});
