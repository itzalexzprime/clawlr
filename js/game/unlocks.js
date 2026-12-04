// What you may build, and what each new flag gives you. Nothing is mutated.
import { WORLDS } from '../../data/worlds.js';

export const START_PROGRESS = Object.freeze({ flags: Object.freeze({}) });

const START = { joints: 11, bones: 12, muscles: 10, claws: 2, colors: 3, balloon: false, weight: false };

// One reward per flag reached anywhere, in this order.
const REWARDS = [
  { bones: 2, colors: 1 },
  { claws: 1, muscles: 2 },
  { joints: 2, bones: 3 },
  { balloon: true },
  { colors: 1, claws: 2 },
  { joints: 2, muscles: 2 },
  { bones: 3, colors: 1 },
  { weight: true },
  { joints: 2, muscles: 3, claws: 1 },
  { bones: 4, colors: 1 },
  { joints: 3, muscles: 3, claws: 2 },
  { bones: 6, colors: 1 },
];

const NAMES = { joints: 'joints', bones: 'bones', muscles: 'muscles', claws: 'claws', colors: 'new colour' };
const describe = (reward) => Object.entries(reward).map(([key, value]) => {
  if (key === 'balloon') return 'Balloon joint';
  if (key === 'weight') return 'Weight joint';
  return key === 'colors' ? 'a new colour' : `${value} more ${NAMES[key]}`;
}).join(' and ');

const total = (progress) => Object.values(progress.flags).reduce((a, b) => a + b, 0);

const add = (limits, reward) => Object.fromEntries(Object.entries(limits).map(([key, value]) => {
  if (!(key in reward)) return [key, value];
  return [key, typeof value === 'boolean' ? true : value + reward[key]];
}));

export function limitsFor(progress) {
  return REWARDS.slice(0, total(progress)).reduce(add, { ...START });
}

// `count` is how many flags of that world have now been reached.
export function reachFlag(progress, worldId, count) {
  const before = progress.flags[worldId] || 0;
  if (count <= before) return { progress, unlocked: [] };
  const next = { ...progress, flags: { ...progress.flags, [worldId]: count } };
  return { progress: next, unlocked: REWARDS.slice(total(progress), total(next)).map(describe) };
}

export function worldOpen(progress, worldId) {
  const index = WORLDS.findIndex((w) => w.id === worldId);
  if (index <= 0) return index === 0;
  const previous = WORLDS[index - 1];
  return (progress.flags[previous.id] || 0) >= previous.flags.length;
}
