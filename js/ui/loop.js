// A fixed-step game loop: physics always advances in DT-sized steps.
import { DT } from '../physics/constants.js';

const MAX_GAP = 0.1; // after a stall or a hidden tab, skip rather than catch up

export function createStepper() {
  let owed = 0;
  return {
    advance(seconds, speed) {
      owed += Math.max(0, Math.min(seconds, MAX_GAP)) * speed;
      const steps = Math.floor(owed / DT + 1e-6);
      owed -= steps * DT;
      return steps;
    },
  };
}

export function createLoop(update, render) {
  const stepper = createStepper();
  let speed = 1;
  let frame = 0;
  let last = null;

  const tick = (time) => {
    const seconds = last === null ? 0 : (time - last) / 1000;
    last = time;
    const steps = document.hidden ? 0 : stepper.advance(seconds, speed);
    for (let i = 0; i < steps; i++) update();
    render(Math.min(seconds, MAX_GAP), time / 1000);
    frame = requestAnimationFrame(tick);
  };

  return {
    start() { if (!frame) { last = null; frame = requestAnimationFrame(tick); } },
    stop() { cancelAnimationFrame(frame); frame = 0; },
    setSpeed(value) { speed = value; },
  };
}
