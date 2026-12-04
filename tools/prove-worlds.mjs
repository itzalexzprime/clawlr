// Checks that each world can be finished: train on flat ground, then use
// "Train here" from the last flag whenever the creature cannot get further.
// Usage: node tools/prove-worlds.mjs [worldId]
import { DT } from '../js/physics/constants.js';
import { flatTrack } from '../js/physics/terrain.js';
import { createTrainer } from '../js/ai/trainer.js';
import { createRun } from '../js/game/adventure.js';
import { WORLDS } from '../data/worlds.js';
import { PRESETS } from '../data/presets.js';

const SIZE = 40;
const ROUNDS = 8;

function train(design, segments, x, from, generations, seed) {
  const trainer = createTrainer({ design, size: SIZE, seed, segments, x, from });
  let result;
  for (let g = 0; g < generations; g++) result = trainer.runGeneration();
  return result.best.genome;
}

// Walks until the goal or until `limit` seconds pass without a new flag.
function attempt(design, genome, world, flag, limit = 120) {
  const run = createRun(design, genome, world, { flag });
  let since = 0;
  let total = 0;
  while (!run.done && since < limit) {
    since = run.step().some((e) => e.type === 'flag') ? 0 : since + DT;
    total += DT;
  }
  return { flag: run.flag, done: run.done, seconds: Math.round(total) };
}

export function prove(world, key) {
  const design = PRESETS[key];
  let genome = train(design, flatTrack(60, 0.03, 7), 0, undefined, 60, 1);
  let state = attempt(design, genome, world, 0);
  let rounds = 0;
  while (!state.done && rounds < ROUNDS) {
    rounds += 1;
    const x = state.flag ? world.flags[state.flag - 1] : 0;
    genome = train(design, world.segments, x, genome, 25, 100 + rounds);
    state = attempt(design, genome, world, state.flag);
  }
  return { world: world.id, creature: design.name, finished: state.done, flags: state.flag, trainHereRounds: rounds };
}

const wanted = process.argv[2];
for (const world of WORLDS.filter((w) => !wanted || w.id === wanted)) {
  for (const key of Object.keys(PRESETS)) {
    const result = prove(world, key);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    if (result.finished) break;
  }
}
