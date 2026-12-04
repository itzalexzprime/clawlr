// The Hall of Flops: replay the finest failures.
import { button, el, frame, press } from '../dom.js';
import { createStage } from '../stage.js';
import { boilFrame, drawCreature, drawPaper, drawTerrain } from '../draw.js';
import { createWalker } from '../../game/walker.js';
import { buildTerrain } from '../../physics/terrain.js';
import { centroid } from '../../physics/sim.js';
import { unpackFloats } from '../../storage/codec.js';
import { DT } from '../../physics/constants.js';
import { TRAINING_TRACK } from '../../../data/track.js';
import { WORLDS } from '../../../data/worlds.js';

const AFTER = 2.5; // seconds of aftermath to enjoy

const TITLES = { faceplant: 'Face plant', flip: 'Upside down', backwards: 'Wrong way', bigAir: 'Unplanned flight' };

export async function flops(host, app) {
  const list = (await app.store.listFlops()).sort((a, b) => b.drama - a.drama);
  const view = frame(host, { title: 'Hall of Flops', onHome: () => app.go('home'), label: 'Replay of a flop' });
  let playing = null;

  const start = (flop) => {
    const segments = WORLDS.find((w) => w.id === flop.track)?.segments || TRAINING_TRACK;
    const terrain = buildTerrain(segments);
    try {
      const walker = createWalker(flop.design, unpackFloats(flop.brain), terrain, flop.x);
      playing = { flop, walker, segments, age: 0 };
    } catch {
      playing = null;
      view.say('This flop is too damaged to replay.');
    }
  };

  const buttons = list.map((flop) => button(`${flop.design.name}: ${TITLES[flop.type] || 'Mishap'}`, (event) => {
    press(buttons, event.currentTarget);
    view.say(flop.text);
    view.root.classList.remove('sheet-open');
    start(flop);
  }));
  view.panel.append(
    el('h3', { text: 'Finest failures' }),
    list.length
      ? el('ul', { class: 'list' }, buttons.map((b) => el('li', {}, b)))
      : el('p', { text: 'Nothing yet. Train a creature and wait. It will not be long.' }));
  view.root.querySelector('.sheet-toggle').textContent = 'Flops';
  if (list.length) {
    start(list[0]);
    press(buttons, buttons[0]);
    view.say(list[0].text);
  }

  const stage = createStage(view.canvas, {
    update: () => {
      if (!playing) return;
      playing.walker.step();
      playing.age += DT;
      if (playing.age > playing.flop.seconds + AFTER) start(playing.flop);
    },
    draw: (g, camera, dt, time) => {
      if (playing) camera.follow({ x: centroid(playing.walker.sim).x, y: -0.6 }, playing.age < 0.1 ? 10 : dt);
      drawPaper(g, camera);
      drawTerrain(g, camera, playing ? playing.segments : TRAINING_TRACK, boilFrame(time));
      if (playing) drawCreature(g, camera, playing.flop.design, playing.walker.sim, { boil: boilFrame(time) });
    },
  });
  return () => stage.destroy();
}
