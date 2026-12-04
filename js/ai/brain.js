// Connects a network to a creature: what it senses and how it moves muscles.
import { MAX_SPEED, DT } from '../physics/constants.js';
import { centroid } from '../physics/sim.js';
import { forward } from './net.js';

export const HIDDEN = 10;
const PER_JOINT = 5; // x, y, vx, vy, touching
const EXTRA = 4; // two timing signals and body velocity
const TICKS = 4; // physics steps per thought (30 Hz)
const SMOOTHING = 0.35;
const RHYTHM_HZ = 1.5;

export function brainShape(design) {
  return {
    inputs: design.joints.length * PER_JOINT + EXTRA,
    hidden: HIDDEN,
    outputs: design.links.filter((l) => l.kind === 'muscle').length,
  };
}

// Fills `out` with positions and speeds relative to the creature itself.
// A mirrored creature sees a mirrored world, so one brain works both ways.
export function readInputs(sim, out) {
  const flip = sim.mirrored ? -1 : 1;
  const c = centroid(sim);
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < sim.n; i++) {
    vx += (sim.x[i] - sim.px[i]) / (DT * sim.n);
    vy += (sim.y[i] - sim.py[i]) / (DT * sim.n);
  }
  let k = 0;
  for (let i = 0; i < sim.n; i++) {
    out[k++] = (sim.x[i] - c.x) * flip;
    out[k++] = sim.y[i] - c.y;
    out[k++] = (((sim.x[i] - sim.px[i]) / DT - vx) * flip) / MAX_SPEED;
    out[k++] = ((sim.y[i] - sim.py[i]) / DT - vy) / MAX_SPEED;
    out[k++] = sim.contact[i];
  }
  const phase = sim.time * RHYTHM_HZ * Math.PI * 2;
  out[k++] = Math.sin(phase);
  out[k++] = Math.cos(phase);
  out[k++] = (vx * flip) / 3;
  out[k] = vy / 3;
  return out;
}

// Returns control(sim, commands): call it before every physics step.
export function createController(design, genome) {
  const shape = brainShape(design);
  const input = new Float64Array(shape.inputs);
  const output = new Float64Array(shape.outputs);
  const hidden = new Float64Array(shape.hidden);
  let tick = 0;
  return (sim, commands) => {
    if (tick++ % TICKS) return;
    forward(genome, shape, readInputs(sim, input), output, hidden);
    for (let i = 0; i < shape.outputs; i++) commands[i] += (output[i] - commands[i]) * SMOOTHING;
  };
}
