// The front page: a walking creature, the menu and your collection.
import { ask, button, el, frame, toast } from '../dom.js';
import { createStage } from '../stage.js';
import { drawCreature, drawPaper, drawTerrain, boilFrame } from '../draw.js';
import { genomeOf } from '../records.js';
import { createWalker } from '../../game/walker.js';
import { ACHIEVEMENTS } from '../../game/achievements.js';
import { buildTerrain, flatTrack } from '../../physics/terrain.js';
import { centroid } from '../../physics/sim.js';
import { unpackFloats } from '../../storage/codec.js';
import { PRESETS } from '../../../data/presets.js';
import { DEMO_BRAIN } from '../../../data/demo-brain.js';
import { DT } from '../../physics/constants.js';

const LAP = 40; // seconds before the walker starts again

function previewOf(record) {
  const genome = genomeOf(record);
  if (genome) return { design: record.design, genome };
  return { design: PRESETS.biscuit, genome: unpackFloats(DEMO_BRAIN) };
}

function achievementsList(app) {
  const have = app.settings.badges;
  return el('details', {},
    el('summary', { text: `Achievements: ${have.length} of ${ACHIEVEMENTS.length}` }),
    el('ul', { class: 'list' }, ACHIEVEMENTS.map((a) => el('li', {
      class: 'quiet', text: have.includes(a.id) ? `${a.title}: ${a.text}` : '??? Not yet.',
    }))));
}

function collection(app, refresh) {
  const current = app.current();
  if (!current) {
    return [el('h3', { text: 'My creatures' }), el('p', { text: 'None yet. Draw one, or start from Biscuit in the editor.' })];
  }
  const status = current.brain ? `Trained for ${current.generation} generations.` : 'Has not learned to walk yet.';
  const choose = (id) => { app.setCurrent(id); refresh(); };
  const remove = async () => {
    if (!(await ask(`Delete ${current.design.name} for good?`, 'Delete'))) return;
    await app.remove(current.id);
    toast(`${current.design.name} has left the notebook.`);
    refresh();
  };
  return [
    el('h3', { text: 'My creatures' }),
    el('ul', { class: 'list' }, app.creatures.map((c) => el('li', {},
      button(c.design.name, () => choose(c.id), { 'aria-pressed': String(c.id === current.id) })))),
    el('p', { text: `${current.design.name}${current.imported ? ' (a visitor)' : ''}. ${status}` }),
    el('div', { class: 'row' },
      button('Train', () => app.go('train', { id: current.id }), { class: 'primary' }),
      button('Edit', () => app.go('editor', { id: current.id })),
      button('Delete', remove, { class: 'danger' })),
  ];
}

export function home(host, app) {
  const mute = button(app.sfx.muted ? 'Sound: off' : 'Sound: on', () => {
    app.sfx.setMuted(!app.sfx.muted);
    app.setSettings({ muted: app.sfx.muted });
    mute.textContent = app.sfx.muted ? 'Sound: off' : 'Sound: on';
  });
  const musicLabel = () => (app.music.on ? 'Music: on' : 'Music: off');
  const musicButton = button(musicLabel(), () => {
    app.music.setOn(!app.music.on);
    app.setSettings({ music: app.music.on });
    musicButton.textContent = musicLabel();
  });
  const view = frame(host, {
    title: 'Home',
    intro: 'Draw a creature. Teach it to walk. See what goes wrong.',
    label: 'A creature walking across the notebook page',
    tools: [
      button('Draw a creature', () => app.go('editor', { blank: true }), { class: 'primary' }),
      button('Train', () => app.go('train')),
      button('Adventure', () => app.go('adventure')),
      button('Sandbox', () => app.go('sandbox')),
      button('Zoo', () => app.go('zoo')),
      button('Hall of Flops', () => app.go('flops')),
      musicButton,
      mute,
    ],
  });
  view.nameSheet('My creatures');

  const terrain = buildTerrain(flatTrack(120, 0.025, 7));
  let walker;
  let age;
  let shown;
  const restart = () => {
    shown = previewOf(app.current());
    walker = createWalker(shown.design, shown.genome, terrain);
    age = 0;
  };
  const refresh = () => {
    view.panel.replaceChildren(...collection(app, refresh), achievementsList(app));
    restart();
  };
  refresh();

  const stage = createStage(view.canvas, {
    update: () => {
      walker.step();
      age += DT;
      if (age > LAP) restart();
    },
    draw: (g, camera, dt, time) => {
      const c = centroid(walker.sim);
      camera.follow({ x: c.x, y: -0.6 }, age < 0.1 ? 10 : dt);
      drawPaper(g, camera);
      drawTerrain(g, camera, terrain.segments, boilFrame(time));
      drawCreature(g, camera, shown.design, walker.sim, { boil: boilFrame(time) });
    },
  });
  return () => stage.destroy();
}
