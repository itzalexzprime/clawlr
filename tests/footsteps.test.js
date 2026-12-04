import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFootsteps } from '../js/audio/footsteps.js';

const sim = (time, ...contact) => ({ time, contact: Uint8Array.from(contact) });

test('a foot newly touching the ground makes one step sound', () => {
  const played = [];
  const walk = createFootsteps((name) => played.push(name));
  walk(sim(0, 0, 0));
  walk(sim(0.1, 1, 0));
  walk(sim(0.2, 1, 0));
  assert.deepEqual(played, ['step']);
});

test('chattering feet are not a drum roll, and a new creature starts afresh', () => {
  const played = [];
  const walk = createFootsteps((name) => played.push(name));
  walk(sim(0, 0));
  for (let i = 1; i <= 100; i++) walk(sim(i * 0.01, i % 2));
  assert.ok(played.length <= 6, `${played.length}`);
  const before = played.length;
  walk(sim(0.01, 0));
  walk(sim(0.4, 1));
  assert.equal(played.length, before + 1);
});
