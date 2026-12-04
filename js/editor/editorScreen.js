// Drawing a creature with finger or mouse.
import { ask, button, el, frame, press, toast } from '../ui/dom.js';
import { createStage } from '../ui/stage.js';
import { BODY_COLORS, COLOR_NAMES, drawCreature, drawPaper, drawTerrain } from '../ui/draw.js';
import { limitsFor } from '../game/unlocks.js';
import { cleanName, newId } from '../storage/codec.js';
import { newRecord, sameBody, updateRecord } from '../storage/store.js';
import { PRESETS } from '../../data/presets.js';
import { addJoint, connect, createDrafts, createHistory, emptyDesign, moveJoint, removeJoint, removeLink, toggleClaw, validate } from './model.js';

const drafts = createDrafts();

const GROUND = [{ x1: -30, y1: 0, x2: 30, y2: 0, surface: 'ground' }];
const HINTS = {
  Joint: 'Tap to place a joint. Drag a joint to move it.',
  Bone: 'Tap two joints to join them with a bone.',
  Muscle: 'Tap two joints. Tap a bone to turn it into a muscle.',
  Claw: 'Tap a joint to give it grip, or tap empty paper for a new claw.',
  Move: 'Drag joints around. Drag the paper to look around.',
  Delete: 'Tap a joint, bone or muscle to rub it out.',
  Balloon: 'Tap to place a joint that floats a little.',
  Weight: 'Tap to place a heavy joint.',
};

function segmentDistance(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

// What is under the pointer: a joint first, otherwise a link.
function hit(design, point, reach) {
  let joint = -1;
  let best = reach;
  design.joints.forEach((j, i) => {
    const d = Math.hypot(j.x - point.x, j.y - point.y);
    if (d < best) { best = d; joint = i; }
  });
  const link = joint >= 0 ? -1 : design.links.findIndex((l) => segmentDistance(point, design.joints[l.a], design.joints[l.b]) < reach * 0.7);
  return { joint, link };
}

// Returns the design after a tap, and which joint stays selected.
function applyTap(design, tool, point, found, selected) {
  const { joint, link } = found;
  const same = { design, selected: null };
  if (tool === 'Delete') {
    if (joint >= 0) return { ...same, design: removeJoint(design, joint) };
    return link >= 0 ? { ...same, design: removeLink(design, link) } : same;
  }
  if (tool === 'Bone' || tool === 'Muscle') {
    const kind = tool.toLowerCase();
    if (joint >= 0) {
      return selected === null ? { design, selected: joint } : { design: connect(design, selected, joint, kind), selected: null };
    }
    if (link >= 0) return { ...same, design: connect(design, design.links[link].a, design.links[link].b, kind) };
    return same;
  }
  if (tool === 'Move') return same;
  if (joint >= 0) return { ...same, design: tool === 'Claw' ? toggleClaw(design, joint) : design };
  return { ...same, design: addJoint(design, point.x, point.y, tool.toLowerCase()) };
}

export function editor(host, app, params) {
  const limits = limitsFor(app.progress);
  const existing = params.blank ? null : (params.id ? app.find(params.id) : app.current());
  let record = existing;
  let history = createHistory(existing ? existing.design : emptyDesign());
  let saved = history.present;
  const key = existing?.id || 'new';
  const draft = drafts.take(key);
  if (draft) {
    history = draft.history;
    saved = draft.saved;
  }
  const dirty = () => history.present !== saved && history.present.joints.length > 0;
  let preview = null; // design while a joint is being dragged
  let tool = 'Joint';
  let selected = null;
  let drag = null;

  const names = ['Joint', 'Bone', 'Muscle', 'Claw', 'Move', 'Delete', ...(limits.balloon ? ['Balloon'] : []), ...(limits.weight ? ['Weight'] : [])];
  const toolButtons = names.map((name) => button(name, () => choose(name)));
  const undo = button('Undo', () => { history = history.undo(); selected = null; refresh(); });

  const leave = async () => {
    if (dirty() && !(await ask('Leave without saving?', 'Leave'))) return;
    saved = history.present; // deliberately thrown away: keep no draft
    app.go('home');
  };
  const view = frame(host, { title: 'Editor', onHome: leave, tools: [...toolButtons, undo], label: 'Creature drawing area' });

  const nameInput = el('input', { type: 'text', maxLength: 20, id: 'creature-name', onChange: () => commit({ ...history.present, name: cleanName(nameInput.value) }) });
  const swatches = el('div', { class: 'swatches', role: 'group', 'aria-label': 'Body colour' });
  const counts = el('p');
  const problems = el('div', { 'aria-live': 'polite' });
  const trainButton = button('Teach it to walk', () => save(true), { class: 'primary' });
  const presets = el('div', { class: 'row' },
    Object.values(PRESETS).map((p) => button(p.name, () => load({ ...p, id: newId() }))),
    button('Blank page', () => load(emptyDesign())));
  view.panel.append(
    el('label', { htmlFor: 'creature-name', text: 'Name' }), nameInput, swatches, counts, problems,
    el('h3', { text: 'Start from' }), presets,
    el('div', { class: 'row' }, button('Save', () => save(false)), trainButton));

  function choose(name) {
    tool = name;
    selected = null;
    press(toolButtons, toolButtons[names.indexOf(name)]);
    view.say(HINTS[name]);
  }
  function commit(design) {
    history = history.push(design);
    refresh();
  }
  async function load(design) {
    if (dirty() && !(await ask('Replace the unsaved drawing?', 'Replace'))) return;
    record = null;
    history = createHistory(design);
    saved = null;
    selected = null;
    refresh();
  }

  function refresh() {
    const design = history.present;
    nameInput.value = design.name;
    swatches.replaceChildren(...BODY_COLORS.slice(0, limits.colors).map((color, i) => button('', () => commit({ ...history.present, color: i }), {
      style: `--c:${color}`, 'aria-label': COLOR_NAMES[i], 'aria-pressed': String(design.color === i),
    })));
    const n = (kind) => design.links.filter((l) => l.kind === kind).length;
    const claws = design.joints.filter((j) => j.type === 'claw').length;
    counts.textContent = `Joints ${design.joints.length}/${limits.joints}, bones ${n('bone')}/${limits.bones}, muscles ${n('muscle')}/${limits.muscles}, claws ${claws}/${limits.claws}`;
    const { errors, warnings } = validate(design, limits);
    problems.replaceChildren(...[...errors, ...warnings].map((text) => el('p', { class: 'warn', text })));
    trainButton.disabled = errors.length > 0;
  }

  async function save(thenTrain) {
    const design = history.present;
    if (!design.joints.length) { toast('Place a joint first.'); return; }
    const changed = record && !sameBody(record.design, design);
    if (changed && record.brain && !(await ask(`Changing the body wipes what ${design.name} learned. Continue?`, 'Change it'))) return;
    const next = record ? updateRecord(record, design) : newRecord(design);
    if (!(await app.save(next))) return;
    record = next;
    saved = design;
    app.setCurrent(next.id);
    if (thenTrain) app.go('train', { id: next.id });
    else toast(`Saved ${design.name}.`);
  }

  const coarse = window.matchMedia('(pointer: coarse)').matches;
  let stage;
  const reach = () => (coarse ? 24 : 12) / stage.camera.scale + 0.06;
  const handlers = {
    tap: (screen) => {
      const point = stage.camera.toWorld(screen);
      const found = hit(history.present, point, reach());
      const out = applyTap(history.present, tool, point, found, selected);
      selected = out.selected;
      if (out.design !== history.present) app.sfx.play('tap');
      commit(out.design);
    },
    dragStart: (screen) => {
      const point = stage.camera.toWorld(screen);
      const { joint } = hit(history.present, point, reach());
      const linking = tool === 'Bone' || tool === 'Muscle';
      drag = { joint, linking, last: screen, mode: joint < 0 || tool === 'Delete' ? 'pan' : linking ? 'link' : 'move' };
      if (drag.mode === 'link') selected = joint;
    },
    drag: (screen) => {
      if (!drag) return;
      const point = stage.camera.toWorld(screen);
      if (drag.mode === 'move') preview = moveJoint(history.present, drag.joint, point.x, point.y);
      if (drag.mode === 'pan') stage.camera.pan(screen.x - drag.last.x, screen.y - drag.last.y);
      drag = { ...drag, last: screen };
    },
    dragEnd: (screen, cancelled) => {
      if (drag?.mode === 'link' && !cancelled) {
        const { joint } = hit(history.present, stage.camera.toWorld(screen), reach());
        if (joint >= 0) history = history.push(connect(history.present, drag.joint, joint, tool.toLowerCase()));
        selected = null;
      }
      if (preview && !cancelled) history = history.push(preview);
      preview = null;
      drag = null;
      refresh();
    },
  };

  let framed = false;
  stage = createStage(view.canvas, {
    handlers,
    draw: (g, camera) => {
      if (!framed) {
        camera.scale = Math.max(60, Math.min(camera.width / 2.6, camera.height / 2));
        camera.x = 0.3;
        camera.y = -0.65;
        framed = true;
      }
      drawPaper(g, camera);
      drawTerrain(g, camera, GROUND);
      const design = preview || history.present;
      const points = { x: design.joints.map((j) => j.x), y: design.joints.map((j) => j.y) };
      drawCreature(g, camera, design, points, { highlight: selected ?? -1 });
    },
  });
  // Drawings are centred on wherever they were made; look at them.
  const frameDesign = () => {
    const xs = history.present.joints.map((j) => j.x);
    if (xs.length) stage.camera.x = (Math.min(...xs) + Math.max(...xs)) / 2;
  };

  const warnUnload = (event) => { if (dirty()) event.preventDefault(); };
  window.addEventListener('beforeunload', warnUnload);
  choose('Joint');
  refresh();
  requestAnimationFrame(() => requestAnimationFrame(frameDesign));
  return () => {
    if (dirty()) drafts.keep(key, { history, saved });
    window.removeEventListener('beforeunload', warnUnload);
    stage.destroy();
  };
}
