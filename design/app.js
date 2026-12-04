// Switches between looks and screens and animates the mockup canvases.
import { VARIANTS, SCREENS, MARKUP } from './screens.js';
import { pose, hill } from './creature.js';
import { PAINTERS } from './painters.js';

const GRAPH_BEST = [0.3, 0.4, 0.9, 1.1, 1.2, 2.0, 2.4, 2.5, 3.6, 4.1, 4.2, 5.0, 5.8, 6.2];
const GRAPH_TYPICAL = [0.1, 0.1, 0.3, 0.4, 0.4, 0.7, 0.9, 1.0, 1.3, 1.6, 1.8, 2.2, 2.6, 2.9];

const root = document.getElementById('root');
const note = document.getElementById('note');
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The URL hash keeps the current choice, e.g. #clay/train
function readHash() {
  const [v, s] = location.hash.slice(1).split('/');
  return {
    variant: [...VARIANTS.map((x) => x.id), 'all'].includes(v) ? v : 'notebook',
    screen: SCREENS.some((x) => x.id === s) ? s : 'home',
  };
}

let state = readHash();

function buttons(host, items, key) {
  host.replaceChildren(...items.map(({ id, name }) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.setAttribute('aria-pressed', String(state[key] === id));
    b.addEventListener('click', () => { location.hash = `${key === 'variant' ? id : state.variant}/${key === 'screen' ? id : state.screen}`; });
    return b;
  }));
}

function render() {
  buttons(document.getElementById('variantButtons'), [...VARIANTS, { id: 'all', name: 'All five' }], 'variant');
  buttons(document.getElementById('screenButtons'), SCREENS, 'screen');
  const current = VARIANTS.find((v) => v.id === state.variant);
  note.textContent = current ? `${current.note} Sample data.` : 'The same screen in every look. Click one to open it.';
  if (current) {
    root.innerHTML = `<div class="frame ${state.screen}" data-theme="${current.id}">${MARKUP[state.screen]()}</div>`;
  } else {
    root.innerHTML = `<div class="wall">${VARIANTS.map((v) => `
      <a href="#${v.id}/${state.screen}" data-theme="${v.id}">
        <canvas data-scene="${state.screen}" aria-hidden="true"></canvas><span>${v.name}</span>
      </a>`).join('')}</div>`;
  }
}

// Size a canvas to its CSS box and return a context in CSS pixels.
function fit(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

function drawScene(canvas, theme, time) {
  const { g, w, h } = fit(canvas);
  if (!w || !h) return;
  const screen = canvas.dataset.scene;
  const editing = screen === 'editor';
  const painter = PAINTERS[theme];
  const t = still ? 0 : time / 1000;
  const scroll = editing || still ? 0 : t * 46;
  const base = h * (editing ? 0.72 : 0.78);
  const scene = { g, w, h, t, scroll, base, hill: editing ? () => 0 : hill, boil: still ? 0 : Math.floor(t * 6) };
  painter.background(scene);
  painter.ground(scene);

  const scale = Math.min(w / (editing ? 220 : screen === 'train' ? 520 : 330), h / (editing ? 175 : 200), 2.4);
  const draw = (x, offset, alpha) => {
    g.save();
    g.globalAlpha = alpha;
    g.translate(x, base + scene.hill(x + scroll) - 3);
    g.scale(scale, scale);
    painter.creature({ ...scene, g, p: pose(t + offset, editing || still) });
    g.restore();
  };
  if (screen === 'train') {
    draw(w * 0.14, 0.7, 0.16);
    draw(w * 0.4, 1.9, 0.24);
  }
  draw(w * (screen === 'train' ? 0.72 : 0.5), 0, 1);
}

function drawGraph(canvas) {
  const { g, w, h } = fit(canvas);
  const css = getComputedStyle(canvas);
  const x = (i) => 4 + (i / (GRAPH_BEST.length - 1)) * (w - 8);
  const y = (v) => h - 5 - (v / 6.5) * (h - 10);
  [[GRAPH_TYPICAL, '--graph-b', 2], [GRAPH_BEST, '--graph-a', 3.5]].forEach(([data, token, width]) => {
    g.strokeStyle = css.getPropertyValue(token).trim();
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.beginPath();
    data.forEach((v, i) => (i ? g.lineTo(x(i), y(v)) : g.moveTo(x(i), y(v))));
    g.stroke();
  });
}

function frame(time) {
  root.querySelectorAll('canvas[data-scene]').forEach((c) => {
    drawScene(c, c.closest('[data-theme]').dataset.theme, time);
  });
  root.querySelectorAll('canvas[data-graph]').forEach(drawGraph);
  requestAnimationFrame(frame);
}

window.addEventListener('hashchange', () => { state = readHash(); render(); });
window.addEventListener('keydown', (e) => {
  const v = VARIANTS[Number(e.key) - 1];
  if (v && e.target.tagName !== 'INPUT') location.hash = `${v.id}/${state.screen}`;
});

render();
requestAnimationFrame(frame);
