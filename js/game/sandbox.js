// A free play yard: creatures, toys, wind, gravity and dragging.
import { DT, GRAVITY, MAX_SPEED } from '../physics/constants.js';
import { buildTerrain } from '../physics/terrain.js';
import { createSim, step as stepSim } from '../physics/sim.js';
import { createController } from '../ai/brain.js';

export const MAX_CREATURES = 6;
export const MAX_TOYS = 30;
export const HALF_WIDTH = 10;
export const YARD_HEIGHT = 4; // above any bounce, and only a short scroll away
const BALL_RADIUS = 0.16;
const GRAB_RANGE = 0.3;
const FAN = { width: 2.5, height: 2 };

const seg = (x1, y1, x2, y2, surface = 'ground') => ({ x1, y1, x2, y2, surface });

// Walls, floor and a lid, so nothing can be thrown out for good. The lid is
// listed right to left, which puts its solid side on top.
export const YARD = Object.freeze([
  seg(-HALF_WIDTH, -YARD_HEIGHT, -HALF_WIDTH, 0),
  seg(-HALF_WIDTH, 0, HALF_WIDTH, 0),
  seg(HALF_WIDTH, 0, HALF_WIDTH, -YARD_HEIGHT),
  seg(HALF_WIDTH, -YARD_HEIGHT, -HALF_WIDTH, -YARD_HEIGHT),
]);

// The solid lines each kind of toy adds to the ground.
export const TOY_SHAPES = {
  ramp: (x) => [seg(x, 0, x + 1.4, -0.5), seg(x + 1.4, -0.5, x + 1.4, 0)],
  trampoline: (x) => [seg(x - 0.6, 0, x - 0.5, -0.16), seg(x - 0.5, -0.16, x + 0.5, -0.16, 'bounce'), seg(x + 0.5, -0.16, x + 0.6, 0)],
  fan: () => [],
};

const touches = (toy, x, y) => {
  if (toy.type === 'ramp') return x >= toy.x && x <= toy.x + 1.4 && y > -0.7;
  return Math.abs(x - toy.x) <= 0.6 && y > -0.6;
};

const ballDesign = { id: 'ball', name: 'Ball', color: 0, joints: [{ x: 0, y: 0, type: 'joint' }], links: [] };

export function createSandbox() {
  const box = { creatures: [], toys: [], wind: 0, gravity: GRAVITY };
  let terrain = buildTerrain(YARD);
  let held = [];
  let nextId = 1;

  const things = () => [...box.creatures, ...box.toys.filter((t) => t.sim)];
  const rebuild = () => {
    terrain = buildTerrain([...YARD, ...box.toys.flatMap((t) => (t.sim ? [] : TOY_SHAPES[t.type](t.x)))]);
    things().forEach((t) => { t.sim.terrain = terrain; });
  };
  const clampX = (x) => Math.max(-HALF_WIDTH + 0.5, Math.min(HALF_WIDTH - 0.5, x));

  box.add = ({ design, genome, x }) => {
    if (box.creatures.length >= MAX_CREATURES) return null;
    const sim = createSim(design, { terrain, x: clampX(x), gravity: box.gravity });
    const creature = {
      id: nextId++, design, sim,
      control: genome ? createController(design, genome) : null,
      commands: new Float64Array(sim.muscles.length),
    };
    box.creatures = [...box.creatures, creature];
    return creature;
  };

  box.addToy = (type, x, y) => {
    if (box.toys.length >= MAX_TOYS) return null;
    const toy = { id: nextId++, type, x: clampX(x), sim: null };
    if (type === 'ball') {
      toy.sim = createSim(ballDesign, { terrain, x: toy.x, gravity: box.gravity, radius: BALL_RADIUS });
      toy.sim.y[0] = toy.sim.py[0] = Math.max(BALL_RADIUS - YARD_HEIGHT, Math.min(y, -BALL_RADIUS));
    }
    box.toys = [...box.toys, toy];
    rebuild();
    return toy;
  };

  box.removeAt = (x, y) => {
    const near = (sim) => sim.x.some((sx, i) => Math.hypot(sx - x, sim.y[i] - y) <= GRAB_RANGE);
    const toy = box.toys.find((t) => (t.sim ? near(t.sim) : touches(t, x, y)));
    const creature = box.creatures.find((c) => near(c.sim));
    if (!toy && !creature) return false;
    if (creature) box.creatures = box.creatures.filter((c) => c !== creature);
    else box.toys = box.toys.filter((t) => t !== toy);
    held = held.filter((h) => things().some((t) => t.sim === h.sim));
    rebuild();
    return true;
  };

  box.grab = (x, y) => {
    let found = null;
    let best = GRAB_RANGE;
    things().forEach(({ sim }) => {
      for (let i = 0; i < sim.n; i++) {
        const d = Math.hypot(sim.x[i] - x, sim.y[i] - y);
        if (d < best) { best = d; found = { sim, i, x, y }; }
      }
    });
    if (found) held = [...held, found];
    return found;
  };
  box.dragTo = (handle, x, y) => {
    if (!handle) return;
    handle.x = Math.max(-HALF_WIDTH + 0.1, Math.min(HALF_WIDTH - 0.1, x));
    handle.y = Math.max(0.1 - YARD_HEIGHT, Math.min(y, -0.08));
  };
  box.release = (handle) => { held = held.filter((h) => h !== handle); };

  box.setWind = (value) => { box.wind = value; };
  box.setGravity = (value) => {
    box.gravity = value;
    things().forEach((t) => { t.sim.gravity = value; });
  };
  box.clear = () => {
    box.creatures = [];
    box.toys = [];
    held = [];
    rebuild();
  };

  const blow = (sim) => {
    const fans = box.toys.filter((t) => t.type === 'fan');
    for (let i = 0; i < sim.n; i++) {
      const inside = fans.some((f) => sim.x[i] >= f.x && sim.x[i] <= f.x + FAN.width && sim.y[i] > -FAN.height);
      if (inside) sim.px[i] -= box.wind * DT * DT;
    }
  };

  // Pulls a held joint toward the pointer, no faster than the top speed.
  const pull = ({ sim, i, x, y }, from) => {
    const dx = x - from.x;
    const dy = y - from.y;
    const d = Math.hypot(dx, dy);
    const k = d > MAX_SPEED * DT ? (MAX_SPEED * DT) / d : 1;
    sim.px[i] = from.x;
    sim.py[i] = from.y;
    sim.x[i] = from.x + dx * k;
    sim.y[i] = from.y + dy * k;
  };

  // Balls and creatures shove each other apart.
  const collideBalls = () => {
    box.toys.filter((t) => t.sim).forEach((ball) => {
      box.creatures.forEach(({ sim }) => {
        for (let i = 0; i < sim.n; i++) {
          const dx = ball.sim.x[0] - sim.x[i];
          const dy = ball.sim.y[0] - sim.y[i];
          const d = Math.hypot(dx, dy);
          const overlap = sim.radius + BALL_RADIUS - d;
          if (overlap <= 0 || d < 1e-6) continue;
          const half = overlap / (2 * d);
          ball.sim.x[0] += dx * half;
          ball.sim.y[0] += dy * half;
          sim.x[i] -= dx * half;
          sim.y[i] -= dy * half;
        }
      });
    });
  };

  box.step = () => {
    const before = held.map((h) => ({ x: h.sim.x[h.i], y: h.sim.y[h.i] }));
    box.creatures.forEach((c) => {
      blow(c.sim);
      c.control?.(c.sim, c.commands);
      stepSim(c.sim, c.commands);
    });
    box.toys.filter((t) => t.sim).forEach((t) => { blow(t.sim); stepSim(t.sim, []); });
    collideBalls();
    held.forEach((h, k) => pull(h, before[k]));
  };

  return box;
}
