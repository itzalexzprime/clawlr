// Bones hold a fixed length. Muscles pull toward a target with limited strength.
// Both move their two ends by mass, so they never move the centre of mass.
import { MUSCLE_MAX_FIX, MUSCLE_STIFFNESS } from './constants.js';

function adjust(sim, a, b, length, share, cap) {
  let dx = sim.x[b] - sim.x[a];
  let dy = sim.y[b] - sim.y[a];
  let d = Math.hypot(dx, dy);
  if (d < 1e-6) { dx = 1e-6; dy = 0; d = 1e-6; }
  const wa = sim.invMass[a];
  const wb = sim.invMass[b];
  const fix = Math.max(-cap, Math.min(cap, (d - length) * share));
  const k = fix / (d * (wa + wb));
  sim.x[a] += dx * k * wa;
  sim.y[a] += dy * k * wa;
  sim.x[b] -= dx * k * wb;
  sim.y[b] -= dy * k * wb;
}

export function solveBones(sim) {
  for (const bone of sim.bones) adjust(sim, bone.a, bone.b, bone.rest, 1, Infinity);
}

export function solveMuscles(sim) {
  for (const m of sim.muscles) adjust(sim, m.a, m.b, m.target, MUSCLE_STIFFNESS, MUSCLE_MAX_FIX);
}
