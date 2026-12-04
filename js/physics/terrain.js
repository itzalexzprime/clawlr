// Static world made of line segments, indexed by x so lookups stay fast.
// Listing a segment left to right puts its solid side underneath.
import { makeRng } from '../ai/rng.js';

const CELL = 1;
const NONE = [];

function prepare(seg) {
  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;
  const len = Math.hypot(dx, dy) || 1e-9;
  return { ...seg, dx, dy, len2: len * len, nx: dy / len, ny: -dx / len };
}

export function buildTerrain(segments) {
  const prepared = segments.map(prepare);
  const cells = new Map();
  prepared.forEach((seg) => {
    const from = Math.floor(Math.min(seg.x1, seg.x2) / CELL) - 1;
    const to = Math.floor(Math.max(seg.x1, seg.x2) / CELL) + 1;
    for (let c = from; c <= to; c++) {
      if (!cells.has(c)) cells.set(c, []);
      cells.get(c).push(seg);
    }
  });
  const query = (x) => cells.get(Math.floor(x / CELL)) || NONE;

  // Where the centre of a circle of this radius rests at x (smallest y wins),
  // measured square to the surface. Null over a gap.
  const restingY = (x, radius) => query(x).reduce((best, s) => {
    // Only surfaces that face up can be rested on: not walls, not ceilings.
    if (s.dx === 0 || s.ny > 0 || x < Math.min(s.x1, s.x2) || x > Math.max(s.x1, s.x2)) return best;
    const surface = s.y1 + (s.dy * (x - s.x1)) / s.dx;
    const y = surface - radius / Math.abs(s.ny);
    return best === null || y < best ? y : best;
  }, null);

  return { segments: prepared, query, restingY };
}

// The training track: flat start, then small random bumps.
export function flatTrack(length, bumpHeight, seed) {
  const rng = makeRng(seed);
  const points = [[-10, 0], [2, 0]];
  for (let x = 2.5; x <= length; x += 0.5) points.push([x, -rng() * bumpHeight]);
  return points.slice(1).map(([x2, y2], i) => ({
    x1: points[i][0], y1: points[i][1], x2, y2, surface: 'ground',
  }));
}
