// A creature that can be stepped: its simulation plus its brain, if it has one.
import { createSim, step as stepSim } from '../physics/sim.js';
import { createController } from '../ai/brain.js';

export function createWalker(design, genome, terrain, x = 0) {
  const sim = createSim(design, { terrain, x });
  const control = genome ? createController(design, genome) : null;
  const commands = new Float64Array(sim.muscles.length);
  const step = () => {
    control?.(sim, commands);
    stepSim(sim, commands);
  };
  return { design, sim, step };
}
