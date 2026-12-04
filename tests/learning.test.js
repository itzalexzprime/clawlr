// The proof that preset creatures really learn. Slow on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flatTrack } from '../js/physics/terrain.js';
import { createTrainer } from '../js/ai/trainer.js';
import { PRESETS } from '../data/presets.js';

const GOALS = { biscuit: 3, inchworm: 1.5, hopper: 1.5 };

for (const [key, metres] of Object.entries(GOALS)) {
  test(`${key} learns to move forward`, (t) => {
    const trainer = createTrainer({ design: PRESETS[key], size: 40, seed: 1, segments: flatTrack(60, 0.03, 7), x: 0 });
    const first = trainer.runGeneration().best.score;
    let last = first;
    for (let g = 1; g < 40; g++) last = trainer.runGeneration().best.score;
    t.diagnostic(`first ${first.toFixed(2)} m, after 40 generations ${last.toFixed(2)} m`);
    assert.ok(last >= metres, `only ${last}`);
    if (key === 'biscuit') assert.ok(last >= first + 2, `${first} -> ${last}`);
  });
}
