// Scores real forward movement and notices how a creature fails.
import { DT } from '../physics/constants.js';
import { centroid } from '../physics/sim.js';

export const SETTLE = 1; // seconds ignored while the creature drops into place
export const MAX_AIRTIME = 0.5; // forward movement stops counting after this

const topAndBottom = (sim) => {
  let top = 0;
  let bottom = 0;
  for (let i = 1; i < sim.n; i++) {
    if (sim.y[i] < sim.y[top]) top = i;
    if (sim.y[i] > sim.y[bottom]) bottom = i;
  }
  return { top, bottom };
};

export function createScorer(sim) {
  const { top, bottom } = topAndBottom(sim);
  const upright = sim.y[bottom] - sim.y[top];
  let last = centroid(sim).x;
  let elapsed = 0;
  let air = 0;
  let longest = 0;
  let score = 0;
  let flipped = false;

  const update = (now) => {
    const x = centroid(now).x;
    const dx = x - last;
    last = x;
    elapsed += DT;
    air = now.contact.some((c) => c === 1) ? 0 : air + DT;
    if (elapsed <= SETTLE) return;
    longest = Math.max(longest, air);
    if (dx < 0 || air <= MAX_AIRTIME) score += dx;
    flipped = upright > 0.2 && now.y[top] > now.y[bottom];
  };

  return {
    update,
    score: () => (Number.isFinite(score) ? score : 0),
    events: () => ({ flipped, backwards: score < -0.5, airtime: longest }),
  };
}
