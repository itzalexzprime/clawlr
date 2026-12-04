// Watch mode: the worker evolves brains, this screen re-runs the best ones.
import { button, el, frame, press, toast } from '../dom.js';
import { createStage } from '../stage.js';
import { boilFrame, drawCreature, drawFlag, drawPaper, drawTerrain } from '../draw.js';
import { drawGraph } from '../graph.js';
import { createTrainingSession, historyFor } from './trainSession.js';
import { createShow } from './trainShow.js';
import { buildTerrain } from '../../physics/terrain.js';
import { centroid } from '../../physics/sim.js';
import { validate } from '../../editor/model.js';
import { limitsFor } from '../../game/unlocks.js';
import { segmentsFor } from '../../../data/track.js';
import { WORLDS } from '../../../data/worlds.js';

const SPEEDS = [1, 4, 16];

function nothingToTrain(host, app, record) {
  const text = record
    ? `${record.design.name} needs at least two joints and one muscle before it can learn.`
    : 'There is no creature yet. Draw one, or start from Biscuit.';
  const view = frame(host, {
    title: 'Training', onHome: () => app.go('home'), label: 'Empty training ground',
    tools: [button('Open the editor', () => app.go('editor', record ? { id: record.id } : { blank: true }), { class: 'primary' })],
    panel: [el('p', { text })],
  });
  view.setSheet(true);
  return () => {};
}

export function train(host, app, params) {
  const record = (params.id && app.find(params.id)) || app.current();
  if (!record || validate(record.design, limitsFor({ flags: {} })).errors.some((e) => /two joints|muscle so/.test(e))) {
    return nothingToTrain(host, app, record);
  }
  const world = WORLDS.find((w) => w.id === params.worldId);
  const segments = segmentsFor(world?.id);
  const startX = world && params.flag ? world.flags[params.flag - 1] : 0;
  const terrain = buildTerrain(segments);
  let follow = true;
  let viewing = null; // the saved generation being replayed
  let paused = false;
  let speed = 1;

  const pause = button('Pause', () => {
    paused = !paused;
    pause.textContent = paused ? 'Resume' : 'Pause';
    stage.setSpeed(paused ? 0 : speed);
    session.setPaused(paused);
  });
  const speeds = SPEEDS.map((s) => button(`${s}x`, (event) => {
    speed = s;
    stage.setSpeed(paused ? 0 : speed);
    press(speeds, event.currentTarget);
  }));
  const followButton = button('Follow leader', () => setFollow(!follow));
  const fast = button('Train fast', () => {
    const on = fast.getAttribute('aria-pressed') !== 'true';
    fast.setAttribute('aria-pressed', String(on));
    session.setFast(on);
  }, { 'aria-pressed': 'false' });
  const back = world ? button('Back to adventure', () => app.go('adventure', { worldId: world.id, id: record.id }), { class: 'primary' }) : null;

  const view = frame(host, {
    title: world ? `Training in the ${world.name}` : 'Training',
    onHome: () => app.go('home'),
    label: 'The leading creature ahead of faded rivals',
    tools: [pause, ...speeds, followButton, fast, back].filter(Boolean),
  });

  const title = el('h3', { text: `Generation ${record.generation}` });
  const stats = el('p', { text: 'Warming up…' });
  const graph = el('canvas', { class: 'graph', role: 'img', 'aria-label': 'Best and typical distance by generation' });
  const quip = el('p', { class: 'quip', 'aria-live': 'polite' });
  const replays = el('select', {
    id: 'replay',
    onChange: () => {
      viewing = session.record.replays.find((r) => String(r.gen) === replays.value) || null;
      show.replay(viewing);
    },
  });
  view.panel.append(el('p', { text: record.design.name }), title, stats, graph, quip,
    el('label', { htmlFor: 'replay', text: 'Replay a generation’s best' }), replays);

  const show = createShow(app, record.design, terrain, {
    track: world ? world.id : null,
    x: startX,
    say: (text) => { quip.textContent = text; },
    wantNext: () => session.wantNext(),
  });

  function refresh() {
    const now = session.record;
    const history = historyFor(now.history, world?.id ?? null);
    const last = history[history.length - 1];
    title.textContent = `Generation ${now.generation}`;
    if (last) stats.textContent = `Best ${last.best.toFixed(1)} m. Typical ${last.mean.toFixed(1)} m.`;
    drawGraph(graph, history);
    const chosen = replays.value;
    const where = (r) => WORLDS.find((w) => w.id === r.track)?.name;
    replays.replaceChildren(el('option', { value: '', text: 'Live' }),
      ...[...now.replays].reverse().map((r) => el('option', {
        value: String(r.gen),
        text: `Generation ${r.gen} (${r.score.toFixed(1)} m)${where(r) ? `, ${where(r)}` : ''}`,
      })));
    replays.value = [...replays.options].some((o) => o.value === chosen) ? chosen : '';
  }

  const session = createTrainingSession(app, record, { segments, x: startX, track: world ? world.id : null }, {
    onGeneration: (result) => {
      show.offer(result);
      refresh();
    },
    onError: (message) => toast(`Training stopped: ${message}`),
  });

  function setFollow(value) {
    follow = value;
    followButton.setAttribute('aria-pressed', String(follow));
  }

  const stage = createStage(view.canvas, {
    update: show.step,
    handlers: {
      drag: (p) => {
        if (follow) setFollow(false);
        if (stage.last) stage.camera.pan(p.x - stage.last.x, p.y - stage.last.y);
        stage.last = p;
      },
      dragEnd: () => { stage.last = null; },
    },
    draw: (g, camera, dt, time) => {
      const [leader] = show.walkers;
      if (follow && leader) camera.follow({ x: centroid(leader.sim).x, y: -0.6 }, dt);
      drawPaper(g, camera);
      const place = viewing ? WORLDS.find((w) => w.id === viewing.track) : world;
      drawTerrain(g, camera, viewing ? segmentsFor(viewing.track) : segments, boilFrame(time));
      if (place) place.flags.forEach((x) => drawFlag(g, camera, x, false));
      for (let i = show.walkers.length - 1; i >= 0; i--) {
        drawCreature(g, camera, record.design, show.walkers[i].sim, { alpha: i ? 0.22 : 1, boil: boilFrame(time), face: true });
      }
      view.say(leader ? '' : 'The first generation is stretching…');
    },
  });

  setFollow(true);
  press(speeds, speeds[0]);
  refresh();
  session.start();
  return () => {
    session.stop();
    stage.destroy();
  };
}
