// Queues the music a little ahead of the audio clock. Silent while switched off,
// before the first tap, and while the page is hidden.
import { barEvents, BEATS_PER_BAR, SECONDS_PER_BEAT } from './score.js';
import { createBand } from './band.js';

const LOOKAHEAD = 0.5; // seconds
const VOLUME = 0.75;

export function createMusic({ getContext, makeBand = createBand, isHidden = () => document.hidden, on = true }) {
  let enabled = on;
  let band = null;
  let bar = 0;
  let nextTime = 0;

  const tick = () => {
    const context = getContext();
    if (!enabled || isHidden()) {
      band?.setVolume(0);
      return;
    }
    if (!context || context.state !== 'running') return;
    band = band || makeBand(context);
    band.setVolume(VOLUME);
    // After a pause, carry on from now instead of replaying what was missed.
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05;
    while (nextTime < context.currentTime + LOOKAHEAD) {
      const start = nextTime;
      barEvents(bar).forEach((event) => band.play(event, start + event.beat * SECONDS_PER_BEAT));
      nextTime += BEATS_PER_BAR * SECONDS_PER_BEAT;
      bar += 1;
    }
  };

  return {
    tick,
    get on() { return enabled; },
    setOn(value) {
      enabled = value;
      tick();
    },
  };
}
