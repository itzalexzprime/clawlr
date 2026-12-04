import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyDesign, addJoint, moveJoint, removeJoint, connect, removeLink, toggleClaw, createHistory, validate } from '../js/editor/model.js';
import { PRESETS } from '../data/presets.js';
import { limitsFor } from '../js/game/unlocks.js';

const limits = limitsFor({ flags: {} });
const build = (points, links = []) => {
  const d = points.reduce((acc, [x, y]) => addJoint(acc, x, y, 'joint'), emptyDesign());
  return links.reduce((acc, [a, b, kind]) => connect(acc, a, b, kind), d);
};
const text = (list) => list.join(' | ');

test('adding returns a new design and leaves the old one alone', () => {
  const empty = emptyDesign();
  const one = addJoint(empty, 0, -0.5, 'joint');
  assert.equal(empty.joints.length, 0);
  assert.equal(one.joints.length, 1);
});

test('no second joint on the same spot, and none below the ground', () => {
  const one = addJoint(emptyDesign(), 0, -0.5, 'joint');
  assert.equal(addJoint(one, 0.02, -0.5, 'joint'), one);
  assert.equal(addJoint(one, 1, 3, 'joint').joints[1].y, 0);
});

test('connecting with muscle twice switches between muscle and bone', () => {
  const d = build([[0, 0], [1, 0]]);
  const muscle = connect(d, 0, 1, 'muscle');
  assert.equal(muscle.links[0].kind, 'muscle');
  const bone = connect(muscle, 1, 0, 'muscle');
  assert.deepEqual(bone.links.map((l) => l.kind), ['bone']);
  assert.equal(connect(d, 1, 1, 'bone'), d);
});

test('removing a joint removes its links and renumbers the rest', () => {
  const d = build([[0, 0], [1, 0], [2, 0]], [[0, 1, 'bone'], [1, 2, 'muscle']]);
  const out = removeJoint(d, 0);
  assert.deepEqual(out.links, [{ a: 0, b: 1, kind: 'muscle' }]);
  assert.equal(removeLink(out, 0).links.length, 0);
});

test('moving a joint and toggling a claw', () => {
  const d = build([[0, 0]]);
  assert.equal(moveJoint(d, 0, 1, -1).joints[0].x, 1);
  assert.equal(toggleClaw(d, 0).joints[0].type, 'claw');
  assert.equal(toggleClaw(toggleClaw(d, 0), 0).joints[0].type, 'joint');
});

test('undo restores the previous design', () => {
  const a = emptyDesign();
  const b = addJoint(a, 0, 0, 'joint');
  const history = createHistory(a).push(b);
  assert.equal(history.present, b);
  assert.equal(history.undo().present, a);
  assert.equal(history.undo().undo().present, a);
  assert.equal(history.push(b), history);
});

test('too few parts is an error that says what to add', () => {
  assert.match(text(validate(emptyDesign(), limits).errors), /two joints/i);
  assert.match(text(validate(build([[0, 0], [1, 0]], [[0, 1, 'bone']]), limits).errors), /muscle/i);
});

test('going over a limit is an error', () => {
  const many = build(Array.from({ length: 12 }, (_, i) => [i / 10, 0]), [[0, 1, 'muscle']]);
  assert.match(text(validate(many, limits).errors), /11 joints/);
  const balloon = addJoint(build([[0, 0], [1, 0]], [[0, 1, 'muscle']]), 2, 0, 'balloon');
  assert.match(text(validate(balloon, limits).errors), /Balloon/);
});

test('separate pieces get a warning', () => {
  const d = build([[0, 0], [1, 0], [3, 0], [4, 0]], [[0, 1, 'muscle'], [2, 3, 'bone']]);
  assert.match(text(validate(d, limits).warnings), /separate/i);
});

test('a muscle locked by rigid triangles gets a warning', () => {
  const d = build([[0, 0], [1, 0], [0.5, -0.8], [1.5, -0.8]],
    [[0, 1, 'bone'], [1, 2, 'bone'], [0, 2, 'bone'], [1, 3, 'bone'], [2, 3, 'bone'], [0, 3, 'muscle']]);
  assert.match(text(validate(d, limits).warnings), /cannot move/i);
});

test('every preset is valid and free of warnings at the start', () => {
  for (const d of Object.values(PRESETS)) {
    assert.deepEqual(validate(d, limits), { errors: [], warnings: [] }, d.name);
  }
});
