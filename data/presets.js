// Starter creatures. Metres, y grows downward, feet at y = 0.

const j = (x, y, type = 'joint') => ({ x, y, type });
const bone = (a, b) => ({ a, b, kind: 'bone' });
const muscle = (a, b) => ({ a, b, kind: 'muscle' });

// 0 hip, 1 chest, 2 head, then knee/foot pairs: 3-4, 5-6 (back), 7-8, 9-10 (front)
const biscuit = {
  id: 'preset-biscuit', name: 'Biscuit', color: 0,
  joints: [
    j(0, -0.55), j(0.7, -0.55), j(0.95, -0.82),
    j(-0.14, -0.28), j(-0.04, 0, 'claw'), j(0.16, -0.28), j(0.24, 0),
    j(0.56, -0.28), j(0.64, 0), j(0.86, -0.28), j(0.92, 0, 'claw'),
  ],
  links: [
    bone(0, 1), bone(1, 2), bone(0, 2),
    bone(0, 3), bone(3, 4), bone(0, 5), bone(5, 6),
    bone(1, 7), bone(7, 8), bone(1, 9), bone(9, 10),
    muscle(1, 3), muscle(0, 4), muscle(1, 5), muscle(0, 6),
    muscle(0, 7), muscle(1, 8), muscle(0, 9), muscle(1, 10),
  ],
};

const inchworm = {
  id: 'preset-inchworm', name: 'Inchworm', color: 2,
  joints: [j(0, 0), j(0.22, -0.3), j(0.55, -0.32), j(0.78, 0, 'claw'), j(0.94, -0.2)],
  links: [
    bone(0, 1), bone(1, 2), bone(2, 3), bone(2, 4),
    muscle(0, 2), muscle(1, 3), muscle(0, 3), muscle(1, 4),
  ],
};

const hopper = {
  id: 'preset-hopper', name: 'Hopper', color: 3,
  joints: [j(0.22, -0.92), j(0.12, -0.6), j(0.45, -0.36), j(0.1, -0.04), j(0.52, 0, 'claw')],
  links: [
    bone(0, 1), bone(1, 2), bone(2, 3), bone(3, 4), bone(2, 4),
    muscle(0, 2), muscle(1, 3), muscle(1, 4), muscle(0, 4),
  ],
};

export const PRESETS = { biscuit, inchworm, hopper };
