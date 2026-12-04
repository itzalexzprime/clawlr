// What is on screen while training: the latest leaders, or one chosen replay.
import { createWalker } from '../../game/walker.js';
import { createWatcher } from '../../game/events.js';
import { commentFor } from '../../game/commentary.js';
import { createFlopRecorder } from '../flopRecorder.js';
import { createFootsteps } from '../../audio/footsteps.js';
import { unpackFloats } from '../../storage/codec.js';
import { makeRng } from '../../ai/rng.js';
import { DT } from '../../physics/constants.js';
import { buildTerrain } from '../../physics/terrain.js';
import { segmentsFor } from '../../../data/track.js';

const SHOW_SECONDS = 10; // how long each generation is watched
const REPLAY_SECONDS = 20;

export function createShow(app, design, terrain, { track, x, say, wantNext }) {
  const rng = makeRng(Date.now());
  const record = createFlopRecorder(app, design, { track, x });
  let pending = null;
  let replaying = null; // { genome, ground, x }
  let genomes = null;
  let watched = [];
  let age = 0;
  let best = 0;
  const footsteps = createFootsteps((name) => app.sfx.play(name));

  const show = { walkers: [] };

  const spawn = (list, ground = terrain, from = x) => {
    watched = list.map((genome) => {
      const walker = createWalker(design, genome, ground, from);
      return { walker, genome, watcher: createWatcher(walker.sim) };
    });
    show.walkers = watched.map((w) => w.walker);
    age = 0;
  };

  const present = (result) => {
    genomes = result.leaders;
    spawn(genomes);
    const type = result.best.score > best + 0.3 ? 'progress' : 'plateau';
    best = Math.max(best, result.best.score);
    say(commentFor({ type }, design.name, rng));
    wantNext(); // compute the following generation while this one is watched
  };

  // A new generation has arrived; it is shown when the current one is done.
  show.offer = (result) => {
    pending = result;
    if (!genomes && !replaying) advance();
  };
  const advance = () => {
    if (!pending) return false;
    const next = pending;
    pending = null;
    present(next);
    return true;
  };
  const again = () => spawn([replaying.genome], replaying.ground, replaying.x);
  // `entry` is a saved generation, or null to go back to watching live.
  show.replay = (entry) => {
    replaying = entry
      ? { genome: unpackFloats(entry.brain), ground: buildTerrain(segmentsFor(entry.track)), x: entry.x || 0 }
      : null;
    if (replaying) again();
    else if (genomes) spawn(genomes);
  };

  const react = (entry) => {
    entry.watcher.update(entry.walker.sim).forEach((event) => {
      say(commentFor(event, design.name, rng));
      if (event.type === 'faceplant') app.count('faceplants');
      if (event.type === 'flip') app.count('flips');
      if (event.type === 'backwards') app.count('backwards');
      if (event.type === 'bigAir') app.count('bigAirs');
      if (record(event, entry.genome, age)) app.sfx.play('flop');
    });
  };

  // One physics step.
  show.step = () => {
    if (!watched.length) return;
    watched.forEach((entry) => {
      entry.walker.step();
      if (!replaying) react(entry); // old runs are not new mishaps
    });
    footsteps(watched[0].walker.sim);
    age += DT;
    if (replaying) {
      if (age >= REPLAY_SECONDS) again();
    } else if (age >= SHOW_SECONDS && !advance()) {
      spawn(genomes);
    }
  };

  return show;
}
