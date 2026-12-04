// Saved creatures wandering back and forth in a shared pen.
import { DT } from '../physics/constants.js';
import { buildTerrain } from '../physics/terrain.js';
import { centroid, createSim, mirrorSim, step as stepSim } from '../physics/sim.js';
import { createController } from '../ai/brain.js';

export const MAX_MEMBERS = 12;
const RESTLESS = 12; // seconds without getting anywhere before standing up again
const MOVED = 0.4;

export function createZoo(entries, { width }) {
  const half = width / 2;
  const terrain = buildTerrain([
    { x1: -half - 0.6, y1: -3, x2: -half - 0.6, y2: 0, surface: 'ground' },
    { x1: -half - 0.6, y1: 0, x2: half + 0.6, y2: 0, surface: 'ground' },
    { x1: half + 0.6, y1: 0, x2: half + 0.6, y2: -3, surface: 'ground' },
  ]);
  const count = Math.min(entries.length, MAX_MEMBERS);

  const spawn = (member, x) => {
    const mirrored = member.sim?.mirrored ?? member.startsLeft;
    member.sim = createSim(member.design, { terrain, x });
    if (mirrored) mirrorSim(member.sim);
    member.control = member.genome ? createController(member.design, member.genome) : null;
    member.commands = new Float64Array(member.sim.muscles.length);
    member.mark = x;
    member.timer = 0;
  };

  const members = entries.slice(0, count).map(({ design, genome }, i) => {
    const member = { design, genome, sim: null, startsLeft: i % 2 === 1 };
    spawn(member, count === 1 ? 0 : -half * 0.7 + (i / (count - 1)) * half * 1.4);
    return member;
  });

  const step = () => members.forEach((m) => {
    m.control?.(m.sim, m.commands);
    stepSim(m.sim, m.commands);
    const { x } = centroid(m.sim);
    const heading = m.sim.mirrored ? -1 : 1;
    if (x * heading > half) mirrorSim(m.sim);
    m.timer += DT;
    if (m.timer < RESTLESS) return;
    if (Math.abs(x - m.mark) < MOVED && m.control) {
      spawn(m, Math.max(-half * 0.8, Math.min(half * 0.8, x)));
    } else {
      m.mark = x;
      m.timer = 0;
    }
  });

  return { members, step, terrain };
}
