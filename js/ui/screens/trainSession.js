// Runs the worker and records what it learns, one generation at a time.
import { createTrainerClient } from '../../ai/trainerClient.js';
import { packFloats } from '../../storage/codec.js';
import { thinReplays } from '../../storage/store.js';
import { genomeOf } from '../records.js';

const makeWorker = () => new Worker(new URL('../../ai/worker.js', import.meta.url), { type: 'module' });

// Before training in a world, set aside the brain learned on flat ground.
// A brain already shaped by a world never replaces that backup.
export const beginHere = (record) => (
  record.brain && !record.worldBrain ? { ...record, prevBrain: record.brain } : record
);

// The record after one more generation, scored on `track` (null: flat ground).
export function learned(record, result, generation, track, x) {
  const brain = packFloats(result.best.genome);
  return {
    ...record,
    brain,
    worldBrain: Boolean(track),
    generation,
    history: [...record.history, { best: result.best.score, mean: result.mean, track }].slice(-300),
    replays: thinReplays([...record.replays, { gen: generation, score: result.best.score, brain, track, x }]),
  };
}

// Distances from different ground cannot share one graph.
export const historyFor = (history, track) => history.filter((h) => (h.track ?? null) === track);

export function createTrainingSession(app, start, { segments, x, track }, { onGeneration, onError }) {
  const base = start.generation;
  let record = track ? beginHere(start) : start;
  let paused = false;
  let wanted = false; // a next generation is needed but we are paused

  const learn = (result) => {
    const generation = base + result.generation;
    record = learned(record, result, generation, track, x);
    app.save(record);
    app.count('generations');
    app.best('bestDistance', result.best.score);
    if (generation === 10) app.count('trainedOwn');
    onGeneration({ ...result, generation });
  };

  const client = createTrainerClient(makeWorker, { onGeneration: learn, onError });

  return {
    get record() { return record; },
    start() {
      const from = genomeOf(start);
      client.start({
        design: start.design,
        size: window.matchMedia('(pointer: coarse)').matches ? 30 : 60,
        seed: 1 + base,
        segments: [...segments],
        x,
        from,
      });
    },
    stop: client.stop,
    wantNext() {
      if (paused) wanted = true;
      else client.next();
    },
    setPaused(value) {
      paused = value;
      if (!paused && wanted) {
        wanted = false;
        client.next();
      }
    },
    setFast: client.setFast,
  };
}
