// One creature's simulation. The typed arrays are updated in place for speed.
import {
  BALLOON_LIFT, DAMPING, DT, GRAVITY, GRIP, ITERATIONS, JOINT_RADIUS, MASS,
  MAX_SPEED, MUSCLE_RANGE, MUSCLE_RATE,
} from './constants.js';
import { solveBones, solveMuscles } from './constraints.js';
import { applyFriction, collide } from './collisions.js';

// Moves the design so its lowest joint rests on the ground, centred on x.
function place(sim, design, x) {
  const middle = design.joints.reduce((s, j, i) => s + j.x / sim.invMass[i], 0)
    / design.joints.reduce((s, j, i) => s + 1 / sim.invMass[i], 0);
  const lifts = design.joints.map((j) => {
    const rest = sim.terrain.restingY(j.x - middle + x, JOINT_RADIUS) ?? -JOINT_RADIUS;
    return rest - j.y;
  });
  const lift = Math.min(...lifts);
  design.joints.forEach((j, i) => {
    sim.x[i] = sim.px[i] = j.x - middle + x;
    sim.y[i] = sim.py[i] = j.y + lift;
  });
}

export function createSim(design, { terrain, x = 0, gravity = GRAVITY, wind = 0, radius = JOINT_RADIUS }) {
  const n = design.joints.length;
  const links = design.links.map((l) => {
    const a = design.joints[l.a];
    const b = design.joints[l.b];
    const rest = Math.hypot(a.x - b.x, a.y - b.y);
    return { a: l.a, b: l.b, kind: l.kind, rest, target: rest };
  });
  const sim = {
    n,
    x: new Float64Array(n), y: new Float64Array(n),
    px: new Float64Array(n), py: new Float64Array(n),
    invMass: Float64Array.from(design.joints, (j) => 1 / MASS[j.type]),
    grip: Float64Array.from(design.joints, (j) => GRIP[j.type]),
    balloon: Uint8Array.from(design.joints, (j) => (j.type === 'balloon' ? 1 : 0)),
    contact: new Uint8Array(n),
    nx: new Float64Array(n), ny: new Float64Array(n),
    depth: new Float64Array(n), incoming: new Float64Array(n),
    surface: new Array(n).fill('ground'),
    bones: links.filter((l) => l.kind === 'bone'),
    muscles: links.filter((l) => l.kind === 'muscle'),
    time: 0, terrain, gravity, wind, radius, mirrored: false,
  };
  place(sim, design, x);
  return sim;
}

function driveMuscles(sim, commands) {
  sim.muscles.forEach((m, i) => {
    const raw = commands[i];
    const cmd = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
    const desired = m.rest * (1 + cmd * MUSCLE_RANGE);
    const limit = MUSCLE_RATE * m.rest * DT;
    m.target += Math.max(-limit, Math.min(limit, desired - m.target));
  });
}

// Shortens a joint's movement this step if it exceeds the top speed.
function limitSpeed(sim, i) {
  const vx = sim.x[i] - sim.px[i];
  const vy = sim.y[i] - sim.py[i];
  const v = Math.hypot(vx, vy);
  const max = MAX_SPEED * DT;
  if (v <= max) return;
  sim.x[i] = sim.px[i] + (vx / v) * max;
  sim.y[i] = sim.py[i] + (vy / v) * max;
}

function integrate(sim) {
  for (let i = 0; i < sim.n; i++) {
    const x = sim.x[i];
    const y = sim.y[i];
    const g = sim.balloon[i] ? sim.gravity * (1 - BALLOON_LIFT) : sim.gravity;
    sim.x[i] = x + (x - sim.px[i]) * DAMPING + sim.wind * DT * DT;
    sim.y[i] = y + (y - sim.py[i]) * DAMPING + g * DT * DT;
    sim.px[i] = x;
    sim.py[i] = y;
    limitSpeed(sim, i);
    sim.contact[i] = 0;
    sim.depth[i] = 0;
  }
}

export function step(sim, commands) {
  driveMuscles(sim, commands);
  integrate(sim);
  for (let k = 0; k < ITERATIONS; k++) {
    solveMuscles(sim);
    solveBones(sim);
    collide(sim);
  }
  applyFriction(sim);
  for (let i = 0; i < sim.n; i++) limitSpeed(sim, i);
  sim.time += DT;
}

export function centroid(sim) {
  let x = 0;
  let y = 0;
  let mass = 0;
  for (let i = 0; i < sim.n; i++) {
    const m = 1 / sim.invMass[i];
    x += sim.x[i] * m;
    y += sim.y[i] * m;
    mass += m;
  }
  return { x: x / mass, y: y / mass };
}

// Reflects the creature left-to-right so it walks the other way.
export function mirrorSim(sim) {
  const { x } = centroid(sim);
  for (let i = 0; i < sim.n; i++) {
    sim.x[i] = 2 * x - sim.x[i];
    sim.px[i] = 2 * x - sim.px[i];
  }
  sim.mirrored = !sim.mirrored;
}
