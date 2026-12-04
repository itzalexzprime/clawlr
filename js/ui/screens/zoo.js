// The zoo, and swapping creatures with friends through text codes.
import { button, el, frame, toast } from '../dom.js';
import { createStage, fitScale } from '../stage.js';
import { boilFrame, drawCreature, drawPaper, drawTerrain } from '../draw.js';
import { genomeOf } from '../records.js';
import { createZoo, MAX_MEMBERS } from '../../game/zoo.js';
import { decodeCreature, encodeCreature, packFloats } from '../../storage/codec.js';
import { newRecord } from '../../storage/store.js';

// A narrow screen gets a smaller pen, so the creatures stay big enough to see.
const penWidth = () => (window.innerWidth < 600 ? 3.5 : 7);

async function copy(box) {
  box.focus();
  box.select();
  // The clipboard API only exists on secure pages; the text stays selected either way.
  try {
    await navigator.clipboard.writeText(box.value);
    toast('Code copied.');
  } catch {
    toast('The code is selected. Copy it by hand.');
  }
}

export function zoo(host, app) {
  const view = frame(host, { title: 'Zoo', onHome: () => app.go('home'), label: 'Your creatures wandering around' });
  view.nameSheet('Keeper');
  const list = el('ul', { class: 'list' });
  const exportBox = el('textarea', { id: 'export', readOnly: true, hidden: true, 'aria-label': 'Creature code to share' });
  const copyButton = button('Copy code', () => copy(exportBox), { hidden: true });
  const importBox = el('textarea', { id: 'import', placeholder: 'Paste a friend’s code here', spellcheck: false });
  let width = penWidth();
  let pen = createZoo([], { width });
  let shown = [];
  let framed = false;

  const rebuild = () => {
    shown = app.creatures.filter((c) => c.zoo).slice(0, MAX_MEMBERS);
    width = penWidth();
    framed = false;
    pen = createZoo(shown.map((c) => ({ design: c.design, genome: genomeOf(c) })), { width });
    view.say(shown.length ? '' : 'The zoo is empty. Let someone in.');
  };

  const toggle = async (record) => {
    if (!record.zoo && shown.length >= MAX_MEMBERS) { toast(`The zoo holds ${MAX_MEMBERS} creatures.`); return; }
    if (await app.save({ ...record, zoo: !record.zoo })) refresh();
  };
  const share = (record) => {
    exportBox.value = encodeCreature(record.design, genomeOf(record));
    exportBox.hidden = false;
    copyButton.hidden = false;
    exportBox.scrollIntoView({ block: 'nearest' });
    copy(exportBox);
  };
  const bringIn = async () => {
    const out = decodeCreature(importBox.value);
    if (!out.ok) { toast(out.error); return; }
    const record = {
      ...newRecord(out.design),
      brain: out.genome ? packFloats(out.genome) : null,
      imported: true,
      zoo: shown.length < MAX_MEMBERS,
    };
    if (!(await app.save(record))) return;
    importBox.value = '';
    app.count('imports');
    toast(`${out.design.name} has arrived.`);
    refresh();
  };

  function refresh() {
    list.replaceChildren(...app.creatures.map((c) => el('li', {},
      button(`${c.design.name}${c.imported ? ' (visitor)' : ''}`, () => toggle(c), { 'aria-pressed': String(c.zoo), title: c.zoo ? 'In the zoo. Tap to take out.' : 'Tap to let in.' }),
      button('Share', () => share(c)))));
    rebuild();
  }

  view.panel.append(
    el('h3', { text: 'Who is in?' }),
    el('p', { class: 'quiet', text: 'Tap a name to let it in or take it out.' }),
    list,
    exportBox, copyButton,
    el('label', { htmlFor: 'import', text: 'Import a creature' }), importBox,
    button('Let it in', bringIn, { class: 'primary' }));

  const stage = createStage(view.canvas, {
    update: () => pen.step(),
    draw: (g, camera, dt, time) => {
      if (!framed) {
        camera.scale = fitScale(camera.width, camera.height, width + 1.2, 2.4);
        camera.y = -0.7;
        framed = true;
      }
      drawPaper(g, camera);
      drawTerrain(g, camera, pen.terrain.segments, boilFrame(time));
      pen.members.forEach((m, i) => drawCreature(g, camera, shown[i].design, m.sim, { boil: boilFrame(time) }));
    },
  });
  refresh();
  return () => stage.destroy();
}
