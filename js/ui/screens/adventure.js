// Worlds to explore. The creature walks by itself; you say go or stop.
import { button, el, frame, press, toast } from '../dom.js';
import { createStage } from '../stage.js';
import { boilFrame, drawCreature, drawFlag, drawPaper, drawTerrain } from '../draw.js';
import { genomeOf } from '../records.js';
import { createFlopRecorder } from '../flopRecorder.js';
import { createFootsteps } from '../../audio/footsteps.js';
import { createRun } from '../../game/adventure.js';
import { createWatcher } from '../../game/events.js';
import { commentFor } from '../../game/commentary.js';
import { limitsFor, worldOpen } from '../../game/unlocks.js';
import { validate } from '../../editor/model.js';
import { makeRng } from '../../ai/rng.js';
import { centroid } from '../../physics/sim.js';
import { DT } from '../../physics/constants.js';
import { WORLDS } from '../../../data/worlds.js';

const ABOUT = {
  meadow: 'Rolling hills. A gentle place to start.',
  gully: 'Small pits to step over. Longer legs help.',
  brickyard: 'Low walls. Lift those feet.',
  rink: 'Slippery ice. Claws, and patience.',
};

const eligible = (app) => {
  const limits = limitsFor(app.progress);
  return app.creatures.filter((c) => !c.imported && !validate(c.design, limits).errors.length);
};

export function adventure(host, app, params) {
  const creatures = eligible(app);
  const preferred = params.id || app.current()?.id;
  let record = creatures.find((c) => c.id === preferred) || creatures[0] || null;
  let world = WORLDS.find((w) => w.id === (params.worldId || app.settings.world) && worldOpen(app.progress, w.id)) || WORLDS[0];
  let run = null;
  let watcher = null;
  let recorder = null;
  let walking = false;
  let age = 0;
  const rng = makeRng(Date.now());
  const footsteps = createFootsteps(app.sfx.play);

  const worldButtons = WORLDS.map((w) => button(w.name, () => enter(w)));
  const go = button('Go', () => setWalking(true), { class: 'primary' });
  const stop = button('Stop', () => setWalking(false));
  const here = button('Train here', () => {
    app.go('train', { id: record.id, worldId: world.id, flag: Math.min(run.flag, world.flags.length - 1) });
  });
  const previous = button('Previous brain', async () => {
    const swapped = { ...record, brain: record.prevBrain, prevBrain: record.brain };
    if (!(await app.save(swapped))) return;
    record = swapped;
    start(run.flag);
    toast('Switched brains. Press again to switch back.');
  });
  const restart = button('From the start', () => start(0));
  const view = frame(host, {
    title: 'Adventure', onHome: () => app.go('home'), label: 'Your creature exploring a world',
    tools: [...worldButtons, go, stop, here, previous, restart],
  });

  const about = el('p');
  const flags = el('h3');
  const quip = el('p', { class: 'quip', 'aria-live': 'polite' });
  const picker = el('select', {
    id: 'adventurer',
    onChange: () => {
      record = creatures.find((c) => c.id === picker.value);
      app.setCurrent(record.id);
      start(reachedStart());
    },
  }, creatures.map((c) => el('option', { value: c.id, text: c.design.name })));
  view.panel.append(about, flags, el('label', { htmlFor: 'adventurer', text: 'Explorer' }), picker, quip,
    el('p', { class: 'quiet', text: 'Stuck? Train here, or build longer legs in the editor and come back.' }));

  const reached = () => app.progress.flags[world.id] || 0;
  const reachedStart = () => (reached() < world.flags.length ? reached() : 0);

  function say(text) {
    quip.textContent = text;
  }
  function refresh() {
    press(worldButtons, worldButtons[WORLDS.indexOf(world)]);
    worldButtons.forEach((b, i) => {
      const open = worldOpen(app.progress, WORLDS[i].id);
      b.disabled = !open;
      b.title = open ? '' : `Finish the ${WORLDS[i - 1].name} first`;
    });
    about.textContent = ABOUT[world.id];
    flags.textContent = `${world.name}: ${reached()} of ${world.flags.length} flags`;
    go.setAttribute('aria-pressed', String(walking));
    [go, stop, here, restart].forEach((b) => { b.disabled = !record; });
    previous.disabled = !record?.prevBrain;
    picker.disabled = !record;
    if (record) picker.value = record.id;
  }
  function setWalking(value) {
    if (value && record && !record.brain) say(`${record.design.name} has not learned to walk yet. Train it first.`);
    walking = value;
    refresh();
  }
  function start(flag) {
    walking = false;
    age = 0;
    if (record) {
      run = createRun(record.design, genomeOf(record), world, { flag });
      watcher = createWatcher(run.sim);
      recorder = createFlopRecorder(app, record.design, { track: world.id, x: flag ? world.flags[flag - 1] : 0 });
    }
    view.say(record ? 'Press Go.' : 'No creature can go yet. Build one within your unlocked parts.');
    refresh();
  }
  function enter(next) {
    world = next;
    app.setSettings({ world: next.id });
    say('');
    start(reachedStart());
  }

  function arrive(count) {
    const unlocked = app.reach(world.id, count);
    say(commentFor({ type: count === world.flags.length ? 'goal' : 'flag' }, record.design.name, rng));
    app.sfx.play(unlocked.length ? 'unlock' : 'flag');
    if (unlocked.length) toast(`Unlocked: ${unlocked.join(', ')}`);
    app.best('worldsFinished', WORLDS.filter((w) => (app.progress.flags[w.id] || 0) >= w.flags.length).length);
    refresh();
  }

  function advance() {
    if (!run || run.done) return;
    const events = run.step(walking);
    age += DT;
    events.forEach((event) => {
      if (event.type === 'flag') arrive(event.index);
      if (event.type === 'goal') view.say(`${world.name} finished. Wander on to another world.`);
      if (event.type === 'fell' || event.type === 'stuck') {
        say(commentFor({ type: 'returned' }, record.design.name, rng));
        watcher = createWatcher(run.sim);
        // Only the first attempt starts exactly like a flop replay does.
        recorder = () => false;
      }
    });
    if (!walking) return;
    footsteps(run.sim);
    view.say('');
    watcher.update(run.sim).forEach((event) => {
      if (event.type === 'stuck') return;
      say(commentFor(event, record.design.name, rng));
      recorder(event, genomeOf(record), age);
    });
  }

  const stage = createStage(view.canvas, {
    update: advance,
    draw: (g, camera, dt, time) => {
      if (run) camera.follow({ x: centroid(run.sim).x, y: -0.6 }, dt);
      drawPaper(g, camera);
      drawTerrain(g, camera, world.segments, boilFrame(time));
      world.flags.forEach((x, i) => drawFlag(g, camera, x, i < reached()));
      if (run && record) drawCreature(g, camera, record.design, run.sim, { boil: boilFrame(time) });
    },
  });
  start(record ? reachedStart() : 0);
  return () => stage.destroy();
}
