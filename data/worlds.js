// The four adventure worlds. Metres, y grows downward, ground level y = 0.
// Segments are listed left to right so their solid side is underneath.

// Joins points into segments of one surface.
const line = (points, surface = 'ground') => points.slice(1).map(([x2, y2], i) => ({
  x1: points[i][0], y1: points[i][1], x2, y2, surface,
}));

const START_WALL = line([[-4, -3], [-4, 0]]);
const END = 40;

// Smooth hills of the given height and length, starting and ending level.
function hills(from, to, height, length) {
  const points = [];
  for (let x = from; x < to; x += 0.5) {
    points.push([x, (-height * (1 - Math.cos(((x - from) / length) * Math.PI * 2))) / 2]);
  }
  points.push([to, 0]);
  return points;
}

// Flat ground with pits: [start, width] pairs.
function pits(list) {
  const segments = [];
  let from = -4;
  for (const [x, width] of list) {
    segments.push(...line([[from, 0], [x, 0], [x, 2]]));
    segments.push(...line([[x + width, 2], [x + width, 0]]));
    from = x + width;
  }
  return [...segments, ...line([[from, 0], [END, 0]])];
}

// Flat ground with low blocks: [start, height] pairs.
function bricks(list) {
  const points = [[-4, 0]];
  for (const [x, height] of list) points.push([x, 0], [x, -height], [x + 0.4, -height], [x + 0.4, 0]);
  return line([...points, [END, 0]]);
}

const world = (id, name, segments, flags) => ({
  id, name, segments: [...START_WALL, ...segments], flags, goalX: flags[flags.length - 1], killY: 1,
});

export const WORLDS = [
  world('meadow', 'Meadow', line([[-4, 0], ...hills(3, 21, 0.65, 9), [END, 0]]), [7, 13, 19]),
  world('gully', 'Gully', pits([[4, 0.16], [8, 0.2], [12, 0.24], [16, 0.28]]), [6, 12, 18]),
  world('brickyard', 'Brickyard', bricks([[4, 0.08], [8, 0.11], [12, 0.14], [16, 0.17]]), [6, 12, 18]),
  world('rink', 'Rink', [
    ...line([[-4, 0], [3, 0]]),
    ...line([[3, 0], [7, 0]], 'ice'),
    ...line([[7, 0], [8, 0]]),
    ...line([[8, 0], [11, -0.25], [14, 0]], 'ice'),
    ...line([[14, 0], [15, 0]]),
    ...line([[15, 0], [END, 0]], 'ice'),
  ], [6, 12, 18]),
];
