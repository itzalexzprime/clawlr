// Joint (circle) against terrain (segments), plus Coulomb friction.
import { BOUNCE, DT, FRICTION, GRAVITY, JOINT_RADIUS } from './constants.js';

const MAX_DEPTH = 0.25; // deeper than this is "the other side", not a hit

// Pushes joint i out of one segment. Returns nothing; records the contact.
function pushOut(sim, i, s) {
  const x = sim.x[i];
  const y = sim.y[i];
  const t = ((x - s.x1) * s.dx + (y - s.y1) * s.dy) / s.len2;
  const side = (x - s.x1) * s.nx + (y - s.y1) * s.ny;
  let nx = s.nx;
  let ny = s.ny;
  let depth;
  if (t > 0 && t < 1) {
    if (side >= JOINT_RADIUS || side < -MAX_DEPTH) return;
    depth = JOINT_RADIUS - side;
  } else {
    const cx = t <= 0 ? s.x1 : s.x1 + s.dx;
    const cy = t <= 0 ? s.y1 : s.y1 + s.dy;
    const d = Math.hypot(x - cx, y - cy);
    if (side < 0 || d >= JOINT_RADIUS || d < 1e-9) return;
    nx = (x - cx) / d;
    ny = (y - cy) / d;
    depth = JOINT_RADIUS - d;
  }
  if (!sim.contact[i]) {
    sim.contact[i] = 1;
    sim.incoming[i] = (x - sim.px[i]) * nx + (y - sim.py[i]) * ny;
  }
  sim.x[i] = x + nx * depth;
  sim.y[i] = y + ny * depth;
  sim.nx[i] = nx;
  sim.ny[i] = ny;
  sim.depth[i] += depth;
  sim.surface[i] = s.surface;
}

export function collide(sim) {
  for (let i = 0; i < sim.n; i++) {
    const near = sim.terrain.query(sim.x[i]);
    for (let k = 0; k < near.length; k++) pushOut(sim, i, near[k]);
  }
}

// Once per step: remove sideways movement of touching joints, up to mu * push.
export function applyFriction(sim) {
  const resting = GRAVITY * DT * DT;
  for (let i = 0; i < sim.n; i++) {
    if (!sim.contact[i]) continue;
    const nx = sim.nx[i];
    const ny = sim.ny[i];
    const tx = -ny;
    const ty = nx;
    const slide = (sim.x[i] - sim.px[i]) * tx + (sim.y[i] - sim.py[i]) * ty;
    const limit = FRICTION[sim.surface[i]] * sim.grip[i] * Math.min(sim.depth[i], resting * 20);
    const cut = Math.abs(slide) <= limit ? slide : Math.sign(slide) * limit;
    sim.x[i] -= cut * tx;
    sim.y[i] -= cut * ty;
    if (sim.surface[i] === 'bounce' && sim.incoming[i] < -resting * 4) {
      const out = (sim.x[i] - sim.px[i]) * nx + (sim.y[i] - sim.py[i]) * ny;
      const want = -sim.incoming[i] * BOUNCE;
      sim.px[i] -= (want - out) * nx;
      sim.py[i] -= (want - out) * ny;
    }
  }
}
