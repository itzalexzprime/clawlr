// Runs one brain for a fixed simulated time and returns how it did.
import { DT } from '../physics/constants.js';
import { createSim, step } from '../physics/sim.js';
import { createController } from './brain.js';
import { createScorer } from './fitness.js';

export const TRIAL_SECONDS = 20; // shorter trials taught fragile routines that fell over later

export function evaluate(design, genome, { terrain, seconds = TRIAL_SECONDS, x = 0 }) {
  const sim = createSim(design, { terrain, x });
  const control = createController(design, genome);
  const scorer = createScorer(sim);
  const commands = new Float64Array(sim.muscles.length);
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    control(sim, commands);
    step(sim, commands);
    scorer.update(sim);
  }
  return { score: scorer.score(), events: scorer.events() };
}
