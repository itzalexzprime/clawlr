// Small hand-built creatures used by several tests.
import { buildTerrain } from '../js/physics/terrain.js';

export const flat = buildTerrain([{ x1: -100, y1: 0, x2: 100, y2: 0, surface: 'ground' }]);
export const ice = buildTerrain([{ x1: -100, y1: 0, x2: 100, y2: 0, surface: 'ice' }]);
export const empty = buildTerrain([]);

export const dot = (type = 'joint') => ({ id: 'dot', name: 'Dot', color: 0, joints: [{ x: 0, y: 0, type }], links: [] });

export const quad = {
  id: 'quad', name: 'Quad', color: 0,
  joints: [
    { x: 0, y: -0.5, type: 'joint' }, { x: 0.6, y: -0.5, type: 'joint' },
    { x: 0, y: 0, type: 'claw' }, { x: 0.6, y: 0, type: 'claw' },
  ],
  links: [
    { a: 0, b: 1, kind: 'bone' }, { a: 0, b: 2, kind: 'bone' }, { a: 1, b: 3, kind: 'bone' },
    { a: 0, b: 3, kind: 'muscle' }, { a: 1, b: 2, kind: 'muscle' },
  ],
};
