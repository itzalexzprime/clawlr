// The notebook look. Draws whatever positions it is given; never touches physics.
import { faceIndex } from '../game/events.js';
import { JOINT_RADIUS } from '../physics/constants.js';

export const BODY_COLORS = ['#1f3a93', '#2e7d4f', '#7a3fb0', '#c2571a', '#0e7c86', '#b0306a', '#6b4a2b', '#222222'];
export const COLOR_NAMES = ['Ballpoint', 'Fern', 'Grape', 'Mango', 'Lagoon', 'Berry', 'Cocoa', 'Ink'];
const PAPER = '#eef4e6';
const INK = '#2b2f36';
const RED = '#d6402b';

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Steady noise, so the hand-drawn wobble holds still between redraws.
const noise = (n) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};
export const boilFrame = (seconds) => (reduced ? 0 : Math.floor(seconds * 6) % 3);

export function line(g, ax, ay, bx, by, width, color) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(ax, ay);
  g.lineTo(bx, by);
  g.stroke();
}

export function dot(g, x, y, r, fill, stroke, width = 2) {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
}

export function drawPaper(g, camera) {
  g.fillStyle = PAPER;
  g.fillRect(0, 0, camera.width, camera.height);
  const step = 0.25 * camera.scale;
  const origin = camera.toScreen({ x: 0, y: 0 });
  for (let x = ((origin.x % step) + step) % step; x < camera.width; x += step) line(g, x, 0, x, camera.height, 1, 'rgba(70,130,150,.16)');
  for (let y = ((origin.y % step) + step) % step; y < camera.height; y += step) line(g, 0, y, camera.width, y, 1, 'rgba(70,130,150,.16)');
}

const SURFACE_STYLE = { ground: [INK, 2], ice: ['#2f8fc4', 4], bounce: [RED, 5] };

export function drawTerrain(g, camera, segments, boil = 0) {
  segments.forEach((s, i) => {
    const a = camera.toScreen({ x: s.x1, y: s.y1 });
    const b = camera.toScreen({ x: s.x2, y: s.y2 });
    if (Math.max(a.x, b.x) < -20 || Math.min(a.x, b.x) > camera.width + 20) return;
    const [color, width] = SURFACE_STYLE[s.surface];
    line(g, a.x, a.y + noise(i + boil) * 2, b.x, b.y + noise(i + 1 + boil) * 2, width, color);
    // Pencil hatching under level-ish ground.
    for (let x = Math.max(a.x, -20); x < Math.min(b.x, camera.width + 20); x += 18) {
      const y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) + 6;
      line(g, x, y, x - 9, y + 11, 1, s.surface === 'ice' ? 'rgba(47,143,196,.45)' : 'rgba(43,47,54,.4)');
    }
  });
}

export function drawFlag(g, camera, x, reached) {
  const base = camera.toScreen({ x, y: 0 });
  const h = 0.9 * camera.scale;
  line(g, base.x, base.y, base.x, base.y - h, 2.5, INK);
  g.fillStyle = reached ? '#ffd23d' : RED;
  g.beginPath();
  g.moveTo(base.x, base.y - h);
  g.lineTo(base.x + h * 0.42, base.y - h * 0.84);
  g.lineTo(base.x, base.y - h * 0.68);
  g.fill();
}

function spring(g, ax, ay, bx, by, width, amp) {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  g.strokeStyle = RED;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(ax, ay);
  for (let i = 1; i < 9; i++) {
    const side = i % 2 ? amp : -amp;
    g.lineTo(ax + ((bx - ax) * i) / 9 - ((by - ay) / len) * side, ay + ((by - ay) * i) / 9 + ((bx - ax) / len) * side);
  }
  g.lineTo(bx, by);
  g.stroke();
}

function drawJoint(g, p, r, type, color) {
  if (type === 'claw') {
    [-1.1, 0, 1.1].forEach((d) => line(g, p.x, p.y, p.x + d * r + r * 0.4, p.y + r, Math.max(1.5, r * 0.28), color));
    dot(g, p.x, p.y, r * 0.55, color);
  } else if (type === 'balloon') {
    dot(g, p.x, p.y - r * 1.2, r * 1.8, 'rgba(255,255,255,.55)', color);
    line(g, p.x, p.y + r * 0.6, p.x, p.y - r * 0.2, 1.5, color);
  } else if (type === 'weight') {
    g.fillStyle = color;
    g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  } else {
    dot(g, p.x, p.y, r * 0.72, PAPER, color, 2);
  }
}

function drawFace(g, p, r, color, look) {
  dot(g, p.x, p.y, r * 2.1, PAPER, color, Math.max(2, r * 0.4));
  dot(g, p.x + look * r * 0.75, p.y - r * 0.4, r * 0.42, color);
  line(g, p.x + look * r * 0.5, p.y + r * 0.8, p.x + look * r * 1.5, p.y + r * 0.55, 1.5, color);
}

// `points` has x and y arrays: a live sim, or a design's joint positions.
export function drawCreature(g, camera, design, points, { alpha = 1, boil = 0, face = true, highlight = -1 } = {}) {
  const color = BODY_COLORS[design.color] || BODY_COLORS[0];
  const r = JOINT_RADIUS * camera.scale;
  const at = design.joints.map((_, i) => {
    const p = camera.toScreen({ x: points.x[i], y: points.y[i] });
    return { x: p.x + noise(i + boil * 31) * 1.6, y: p.y + noise(i + 40 + boil * 31) * 1.6 };
  });
  g.save();
  g.globalAlpha = alpha;
  design.links.forEach((l, i) => {
    const a = at[l.a];
    const b = at[l.b];
    if (l.kind === 'muscle') { spring(g, a.x, a.y, b.x, b.y, Math.max(1, r * 0.13), Math.min(3.5, r * 0.22)); return; }
    line(g, a.x, a.y, b.x, b.y, Math.max(2.5, r * 0.62), color);
    line(g, a.x + noise(i + boil) * 3, a.y, b.x, b.y + noise(i + 9 + boil) * 3, Math.max(1, r * 0.24), color);
  });
  const front = face && design.joints.length ? faceIndex(design.joints) : -1;
  design.joints.forEach((joint, i) => {
    if (i === highlight) dot(g, at[i].x, at[i].y, r * 2.4, 'rgba(255,226,122,.85)');
    drawJoint(g, at[i], r, joint.type, color);
    if (i === front) drawFace(g, at[i], r, color, points.mirrored ? -1 : 1);
  });
  g.restore();
}

export function drawToy(g, camera, toy, time) {
  const base = camera.toScreen({ x: toy.x, y: 0 });
  const s = camera.scale;
  if (toy.type === 'fan') {
    dot(g, base.x, base.y - 0.25 * s, 0.2 * s, PAPER, INK);
    [0, 1, 2].forEach((i) => {
      const x = base.x + (((time * 1.4 + i / 3) % 1) * 2.5 + 0.2) * s;
      line(g, x, base.y - (0.15 + i * 0.35) * s, x + 0.22 * s, base.y - (0.15 + i * 0.35) * s, 2, 'rgba(31,58,147,.5)');
    });
  } else if (toy.type === 'ball') {
    const c = camera.toScreen({ x: toy.sim.x[0], y: toy.sim.y[0] });
    dot(g, c.x, c.y, toy.sim.radius * s, '#ffe27a', INK);
  }
}
