// One outing in a world: walk, collect flags, and be quietly put back if
// the creature falls or stops getting anywhere. No timers, no fail screen.
import { DT } from '../physics/constants.js';
import { buildTerrain } from '../physics/terrain.js';
import { centroid, createSim, step as stepSim } from '../physics/sim.js';
import { createController } from '../ai/brain.js';

const STUCK_SECONDS = 6;
const STUCK_DISTANCE = 0.25;
const RHYTHM_SHIFT = 0.13; // each retry starts at a different point of the rhythm

export function createRun(design, genome, world, { flag = 0 } = {}) {
  const terrain = buildTerrain(world.segments);
  // `age` and `replayable` let a Hall of Flops replay match what happened: it
  // holds only for one unbroken walk from the starting flag.
  const run = { sim: null, flag, done: flag >= world.flags.length, age: 0, replayable: true };
  let walked = false;
  let control;
  let commands;
  let best;
  let mark;
  let timer;
  let retries = 0;

  const restart = () => {
    const x = run.flag ? world.flags[run.flag - 1] : 0;
    run.sim = createSim(design, { terrain, x });
    run.sim.time = retries * RHYTHM_SHIFT;
    control = genome ? createController(design, genome) : () => {};
    commands = new Float64Array(run.sim.muscles.length);
    best = x;
    mark = x;
    timer = 0;
  };

  const giveUp = (type) => {
    run.replayable = false;
    retries += 1;
    restart();
    return [{ type }];
  };

  const checkStuck = () => {
    timer += DT;
    if (timer < STUCK_SECONDS) return [];
    const moved = best - mark;
    mark = best;
    timer = 0;
    return moved < STUCK_DISTANCE ? giveUp('stuck') : [];
  };

  // When not walking, the muscles relax and nothing counts against it.
  run.step = (walking = true) => {
    // Before the first Go the creature simply waits, exactly as a replay starts.
    if (run.done || (!walking && !walked)) return [];
    if (walking) {
      walked = true;
      run.age += run.replayable ? DT : 0;
    } else {
      run.replayable = false;
    }
    if (walking) control(run.sim, commands);
    else for (let i = 0; i < commands.length; i++) commands[i] *= 0.9;
    stepSim(run.sim, commands);
    const { x, y } = centroid(run.sim);
    if (y > world.killY) return giveUp('fell');
    best = Math.max(best, x);
    if (x < world.flags[run.flag]) return walking ? checkStuck() : [];
    run.flag += 1;
    run.done = run.flag === world.flags.length;
    return run.done ? [{ type: 'flag', index: run.flag }, { type: 'goal' }] : [{ type: 'flag', index: run.flag }];
  };

  restart();
  return run;
}
