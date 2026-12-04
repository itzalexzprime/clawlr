// Building a creature. Every function returns a new design; none changes one.
import { LIMITS, newId } from '../storage/codec.js';

const SAME_SPOT = 0.08;
const HALF_WIDTH = 2;
const HEIGHT = 2.5;

export const emptyDesign = () => ({ id: newId(), name: 'My creature', color: 0, joints: [], links: [] });

const place = (x, y) => ({
  x: Math.round(Math.max(-HALF_WIDTH, Math.min(HALF_WIDTH, x)) * 1000) / 1000,
  y: Math.round(Math.max(-HEIGHT, Math.min(0, y)) * 1000) / 1000,
});

export function addJoint(design, x, y, type) {
  const spot = place(x, y);
  const taken = design.joints.some((j) => Math.hypot(j.x - spot.x, j.y - spot.y) < SAME_SPOT);
  if (taken || design.joints.length >= LIMITS.joints) return design;
  return { ...design, joints: [...design.joints, { ...spot, type }] };
}

const changeJoint = (design, index, patch) => ({
  ...design,
  joints: design.joints.map((j, i) => (i === index ? { ...j, ...patch } : j)),
});

export function moveJoint(design, index, x, y) {
  const spot = place(x, y);
  const taken = design.joints.some((j, i) => i !== index && Math.hypot(j.x - spot.x, j.y - spot.y) < SAME_SPOT);
  return taken ? design : changeJoint(design, index, spot);
}

export const toggleClaw = (design, index) => changeJoint(design, index, {
  type: design.joints[index].type === 'claw' ? 'joint' : 'claw',
});

export function removeJoint(design, index) {
  const shift = (i) => (i > index ? i - 1 : i);
  return {
    ...design,
    joints: design.joints.filter((_, i) => i !== index),
    links: design.links
      .filter((l) => l.a !== index && l.b !== index)
      .map((l) => ({ ...l, a: shift(l.a), b: shift(l.b) })),
  };
}

export const removeLink = (design, index) => ({ ...design, links: design.links.filter((_, i) => i !== index) });

// Unsaved drawings, held while the editor is closed (the phone's back gesture).
export function createDrafts() {
  const kept = new Map();
  return {
    keep: (key, value) => { kept.set(key, value); },
    take: (key) => {
      const value = kept.get(key) ?? null;
      kept.delete(key);
      return value;
    },
  };
}

const joins = (l, a, b) => (l.a === a && l.b === b) || (l.a === b && l.b === a);

// Muscle on an existing link flips it; Bone on an existing link makes it a bone.
export function connect(design, a, b, kind) {
  if (a === b) return design;
  const index = design.links.findIndex((l) => joins(l, a, b));
  if (index < 0) return { ...design, links: [...design.links, { a, b, kind }] };
  const old = design.links[index].kind;
  const next = kind === 'muscle' && old === 'muscle' ? 'bone' : kind;
  if (next === old) return design;
  return { ...design, links: design.links.map((l, i) => (i === index ? { ...l, kind: next } : l)) };
}

export function createHistory(present, past = []) {
  const history = {
    present,
    push: (next) => (next === present ? history : createHistory(next, [...past.slice(-99), present])),
    undo: () => (past.length ? createHistory(past[past.length - 1], past.slice(0, -1)) : history),
  };
  return history;
}

// Groups of joints that bone triangles hold completely rigid.
function rigidGroups(design) {
  const bones = design.links.filter((l) => l.kind === 'bone');
  const linked = (a, b) => bones.some((l) => joins(l, a, b));
  let groups = [];
  bones.forEach(({ a, b }) => {
    design.joints.forEach((_, c) => {
      if (c !== a && c !== b && linked(a, c) && linked(b, c)) groups.push(new Set([a, b, c]));
    });
  });
  const merge = (list) => list.reduce((out, group) => {
    const hit = out.find((g) => [...group].filter((i) => g.has(i)).length >= 2);
    if (!hit) return [...out, group];
    return out.map((g) => (g === hit ? new Set([...g, ...group]) : g));
  }, []);
  let merged = merge(groups);
  while (merged.length < groups.length) {
    groups = merged;
    merged = merge(groups);
  }
  return merged;
}

function pieces(design) {
  const group = design.joints.map((_, i) => i);
  const root = (i) => (group[i] === i ? i : root(group[i]));
  design.links.forEach((l) => { group[root(l.a)] = root(l.b); });
  return new Set(design.joints.map((_, i) => root(i))).size;
}

function limitErrors(design, limits) {
  const links = (kind) => design.links.filter((l) => l.kind === kind).length;
  const joints = (type) => design.joints.filter((j) => j.type === type).length;
  const over = (count, max, word) => (count > max ? [`You can use ${max} ${word} for now.`] : []);
  return [
    ...over(design.joints.length, limits.joints, 'joints'),
    ...over(links('bone'), limits.bones, 'bones'),
    ...over(links('muscle'), limits.muscles, 'muscles'),
    ...over(joints('claw'), limits.claws, 'claws'),
    ...(joints('balloon') && !limits.balloon ? ['The Balloon joint is not unlocked yet.'] : []),
    ...(joints('weight') && !limits.weight ? ['The Weight joint is not unlocked yet.'] : []),
    ...(design.color >= limits.colors ? ['That colour is not unlocked yet.'] : []),
  ];
}

// Things the editor cannot make but an imported code can.
function shapeErrors(design) {
  const slack = 0.001;
  const outside = design.joints.some((j) => Math.abs(j.x) > HALF_WIDTH + slack || j.y < -HEIGHT - slack || j.y > slack);
  const pairs = design.links.map((l) => `${Math.min(l.a, l.b)}-${Math.max(l.a, l.b)}`);
  return [
    ...(outside ? ['Part of the creature is outside the drawing area.'] : []),
    ...(new Set(pairs).size < pairs.length ? ['Two parts join the same two joints.'] : []),
  ];
}

export function validate(design, limits) {
  const errors = [...limitErrors(design, limits), ...shapeErrors(design)];
  const warnings = [];
  const short = design.links.some((l) => l.kind === 'muscle'
    && Math.hypot(design.joints[l.a].x - design.joints[l.b].x, design.joints[l.a].y - design.joints[l.b].y) < SAME_SPOT);
  if (short) warnings.push('One muscle is too short to do anything.');
  if (design.joints.length < 2) errors.push('Add at least two joints.');
  else if (!design.links.some((l) => l.kind === 'muscle')) {
    errors.push('Add a muscle so it can move: pick Muscle, then two joints.');
  }
  if (design.joints.length > 1 && pieces(design) > 1) warnings.push('Your creature is in separate pieces.');
  const rigid = rigidGroups(design);
  const locked = design.links.some((l) => l.kind === 'muscle' && rigid.some((g) => g.has(l.a) && g.has(l.b)));
  if (locked) warnings.push('One muscle cannot move: bones hold its ends rigid.');
  return { errors, warnings };
}
