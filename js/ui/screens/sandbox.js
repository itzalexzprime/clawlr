// Free play: drop creatures and toys, change the weather, throw things about.
import { button, el, frame, press, toast } from '../dom.js';
import { createStage } from '../stage.js';
import { boilFrame, drawCreature, drawPaper, drawTerrain, drawToy } from '../draw.js';
import { genomeOf } from '../records.js';
import { createSandbox, HALF_WIDTH, MAX_CREATURES, TOY_SHAPES } from '../../game/sandbox.js';
import { unpackFloats } from '../../storage/codec.js';
import { GRAVITY } from '../../physics/constants.js';
import { PRESETS } from '../../../data/presets.js';
import { DEMO_BRAIN } from '../../../data/demo-brain.js';

const TOOLS = ['Drag', 'Ramp', 'Ball', 'Trampoline', 'Fan', 'Erase'];
const HINTS = {
  Drag: 'Grab a creature by any joint. Drag the paper to look around.',
  Ramp: 'Tap to place a ramp.',
  Ball: 'Tap to drop a ball.',
  Trampoline: 'Tap to place a trampoline.',
  Fan: 'Tap to place a fan, then set the wind.',
  Erase: 'Tap something to remove it.',
};
const demo = { id: 'demo', brain: DEMO_BRAIN, design: { ...PRESETS.biscuit, name: 'Demo Biscuit' } };

function slider(id, label, min, max, value, onInput) {
  const input = el('input', { type: 'range', id, min, max, step: 0.5, value, onInput: () => onInput(Number(input.value)) });
  return [el('label', { htmlFor: id, text: label }), input];
}

export function sandbox(host, app) {
  const box = createSandbox();
  const choices = [...app.creatures, demo];
  let tool = 'Drag';
  let drag = null;

  const toolButtons = TOOLS.map((name) => button(name, () => choose(name)));
  const clear = button('Clear', () => { box.clear(); }, { class: 'danger' });
  const view = frame(host, {
    title: 'Sandbox', onHome: () => app.go('home'), label: 'Sandbox yard with creatures and toys',
    tools: [...toolButtons, clear],
  });

  const picker = el('select', { id: 'guest' }, choices.map((c) => el('option', { value: c.id, text: c.design.name })));
  const drop = (record) => {
    const genome = record === demo ? unpackFloats(DEMO_BRAIN) : genomeOf(record);
    const x = stage ? stage.camera.x : 0;
    if (!box.add({ design: record.design, genome, x })) toast(`The yard holds ${MAX_CREATURES} creatures at most.`);
  };
  view.panel.append(
    el('label', { htmlFor: 'guest', text: 'Creature' }), picker,
    button('Drop it in', () => {
      drop(choices.find((c) => c.id === picker.value));
      view.root.classList.remove('sheet-open');
    }, { class: 'primary' }),
    ...slider('gravity', 'Gravity', 0, 20, GRAVITY, box.setGravity),
    ...slider('wind', 'Fan wind', -25, 25, 10, box.setWind));
  box.setWind(10);

  function choose(name) {
    tool = name;
    press(toolButtons, toolButtons[TOOLS.indexOf(name)]);
    view.say(HINTS[name]);
  }

  const world = (screen) => stage.camera.toWorld(screen);
  const handlers = {
    tap: (screen) => {
      const p = world(screen);
      if (tool === 'Erase') { box.removeAt(p.x, p.y); return; }
      if (tool === 'Drag') return;
      if (!box.addToy(tool.toLowerCase(), p.x, p.y)) { toast('That is enough toys for one yard.'); return; }
      app.count('toys');
      app.sfx.play(tool === 'Trampoline' ? 'boing' : 'tap');
    },
    dragStart: (screen) => {
      const p = world(screen);
      drag = { handle: box.grab(p.x, p.y), last: screen };
    },
    drag: (screen) => {
      if (!drag) return;
      const p = world(screen);
      if (drag.handle) box.dragTo(drag.handle, p.x, p.y);
      else stage.camera.pan(screen.x - drag.last.x, screen.y - drag.last.y);
      drag = { ...drag, last: screen };
    },
    dragEnd: () => {
      if (drag?.handle) box.release(drag.handle);
      drag = null;
    },
  };

  const yard = [
    { x1: -HALF_WIDTH, y1: -8, x2: -HALF_WIDTH, y2: 0, surface: 'ground' },
    { x1: -HALF_WIDTH, y1: 0, x2: HALF_WIDTH, y2: 0, surface: 'ground' },
    { x1: HALF_WIDTH, y1: 0, x2: HALF_WIDTH, y2: -8, surface: 'ground' },
  ];
  let stage = null;
  stage = createStage(view.canvas, {
    handlers,
    update: box.step,
    draw: (g, camera, dt, time) => {
      camera.y = Math.min(camera.y, -0.3);
      drawPaper(g, camera);
      drawTerrain(g, camera, [...yard, ...box.toys.flatMap((t) => (t.sim ? [] : TOY_SHAPES[t.type](t.x)))], boilFrame(time));
      box.toys.forEach((toy) => drawToy(g, camera, toy, time));
      box.creatures.forEach((c) => drawCreature(g, camera, c.design, c.sim, { boil: boilFrame(time) }));
    },
  });
  stage.camera.y = -0.9;
  drop(app.current() || demo);
  choose('Drag');
  return () => stage.destroy();
}
