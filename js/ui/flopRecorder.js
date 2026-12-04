// Turns a dramatic event into a Hall of Flops entry that can be replayed.
import { commentFor } from '../game/commentary.js';
import { newId, packFloats } from '../storage/codec.js';
import { makeRng } from '../ai/rng.js';

const MEMORABLE = ['faceplant', 'flip', 'backwards', 'bigAir'];

// Returns record(event, genome, seconds) -> true if it was worth keeping.
export function createFlopRecorder(app, design, { track, x }) {
  const best = {};
  const rng = makeRng(Date.now());
  return (event, genome, seconds) => {
    if (!MEMORABLE.includes(event.type) || event.drama <= (best[event.type] || 0) + 0.2) return false;
    best[event.type] = event.drama;
    app.addFlop({
      id: newId(),
      creatureId: design.id,
      design,
      type: event.type,
      drama: event.drama,
      brain: packFloats(genome),
      text: commentFor(event, design.name, rng),
      seconds,
      track,
      x,
    });
    return true;
  };
}
