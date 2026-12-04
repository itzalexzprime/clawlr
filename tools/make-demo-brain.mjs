// Trains the walker shown on the home screen and writes data/demo-brain.js.
// Usage: node tools/make-demo-brain.mjs
import { writeFileSync } from 'node:fs';
import { flatTrack } from '../js/physics/terrain.js';
import { createTrainer } from '../js/ai/trainer.js';
import { packFloats } from '../js/storage/codec.js';
import { PRESETS } from '../data/presets.js';

const trainer = createTrainer({ design: PRESETS.biscuit, size: 40, seed: 1, segments: flatTrack(60, 0.03, 7) });
let result;
for (let g = 0; g < 80; g++) result = trainer.runGeneration();
writeFileSync(
  new URL('../data/demo-brain.js', import.meta.url),
  `// Made by tools/make-demo-brain.mjs: Biscuit after 80 generations (${result.best.score.toFixed(1)} m in 20 s).\nexport const DEMO_BRAIN = '${packFloats(result.best.genome)}';\n`,
);
process.stdout.write(`${result.best.score.toFixed(2)}\n`);
