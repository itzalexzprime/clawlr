// Notices the funny things a creature does, for commentary and achievements.
import { DT } from '../physics/constants.js';
import { centroid } from '../physics/sim.js';

const COOLDOWN = 4;
const STUCK_AFTER = 8;
const BIG_AIR = 0.6;

// The front-most, highest joint: where the face is drawn.
export function faceIndex(joints) {
  let best = 0;
  joints.forEach((j, i) => {
    if (j.x - j.y * 0.5 > joints[best].x - joints[best].y * 0.5) best = i;
  });
  return best;
}

function extremes(sim) {
  let top = 0;
  let bottom = 0;
  let face = 0;
  for (let i = 1; i < sim.n; i++) {
    if (sim.y[i] < sim.y[top]) top = i;
    if (sim.y[i] > sim.y[bottom]) bottom = i;
    if (sim.x[i] - sim.y[i] * 0.5 > sim.x[face] - sim.y[face] * 0.5) face = i;
  }
  return { top, bottom, face };
}

export function createWatcher(sim) {
  const { top, bottom, face } = extremes(sim);
  const upright = sim.y[bottom] - sim.y[top];
  const faceCanFall = sim.y[bottom] - sim.y[face] > 0.25;
  let time = 0;
  let air = 0;
  let far = centroid(sim).x;
  let mark = far;
  let still = 0;
  let wasFaceDown = false;
  let wasFlipped = false;
  const last = {};

  const fire = (found, type, drama) => {
    if (time - (last[type] ?? -COOLDOWN) < COOLDOWN) return;
    last[type] = time;
    found.push({ type, drama });
  };

  const checkPose = (now, found) => {
    const faceDown = faceCanFall && now.contact[face] === 1;
    if (faceDown && !wasFaceDown && time > 1) fire(found, 'faceplant', 2 + Math.abs(now.incoming[face]) / DT);
    wasFaceDown = faceDown;
    const flipped = upright > 0.2 && now.y[top] - now.y[bottom] > upright * 0.3;
    if (flipped && !wasFlipped) fire(found, 'flip', 5);
    wasFlipped = flipped;
  };

  const checkTravel = (now, found) => {
    const x = centroid(now).x;
    far = Math.max(far, x);
    if (far - x > 1) {
      fire(found, 'backwards', 3 + far - x);
      far = x;
    }
    if (Math.abs(x - mark) > 0.2) {
      mark = x;
      still = 0;
    } else if ((still += DT) >= STUCK_AFTER) {
      still = 0;
      fire(found, 'stuck', 1);
    }
  };

  return {
    update(now) {
      const found = [];
      time += DT;
      const touching = now.contact.some((c) => c === 1);
      if (touching && air > BIG_AIR && time > 1.5) fire(found, 'bigAir', 2 + air * 3);
      air = touching ? 0 : air + DT;
      checkPose(now, found);
      checkTravel(now, found);
      return found;
    },
  };
}
