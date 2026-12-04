import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packFloats, unpackFloats, encodeCreature, decodeCreature } from '../js/storage/codec.js';
import { createStore, memoryBackend, thinReplays, sameBody, newRecord } from '../js/storage/store.js';
import { createPopulation } from '../js/ai/evolution.js';
import { PRESETS } from '../data/presets.js';

const biscuit = PRESETS.biscuit;
const [brain] = createPopulation(biscuit, { size: 1, seed: 1 });

const code = (patch) => {
  const raw = { n: 'x', c: 0, j: [[0, 0, 'joint'], [1, 0, 'joint']], l: [[0, 1, 'bone']], w: '', ...patch };
  return `CLW1.${Buffer.from(JSON.stringify(raw)).toString('base64')}`;
};

test('floats survive a round trip', () => {
  const values = Float32Array.of(0, -1.5, 3.25, 1e-3);
  assert.deepEqual(unpackFloats(packFloats(values)), values);
});

test('a creature code survives a round trip, Cyrillic name included', () => {
  const out = decodeCreature(encodeCreature({ ...biscuit, name: 'Печенька' }, brain));
  assert.equal(out.ok, true);
  assert.equal(out.design.name, 'Печенька');
  assert.deepEqual(out.design.joints, biscuit.joints);
  assert.deepEqual(out.design.links, biscuit.links);
  assert.deepEqual(out.genome, brain);
  assert.notEqual(out.design.id, biscuit.id);
});

test('bad codes are rejected with a message', () => {
  const good = encodeCreature(biscuit, brain);
  const nanBrain = Float32Array.from(brain, (w, i) => (i ? w : NaN));
  const bad = {
    random: 'hello there',
    empty: '',
    truncated: good.slice(0, good.length - 40),
    huge: `CLW1.${'A'.repeat(100001)}`,
    tooManyJoints: code({ j: Array.from({ length: 21 }, (_, i) => [i / 10, 0, 'joint']) }),
    missingJoint: code({ l: [[0, 5, 'bone']] }),
    selfLink: code({ l: [[1, 1, 'bone']] }),
    farJoint: code({ j: [[0, 0, 'joint'], [1e9, 0, 'joint']] }),
    unknownType: code({ j: [[0, 0, 'rocket']], l: [] }),
    nanWeight: encodeCreature(biscuit, nanBrain),
    wrongBrain: encodeCreature(biscuit, brain.slice(3)),
    numberName: code({ n: 7 }),
    nullBody: `CLW1.${Buffer.from('null').toString('base64')}`,
  };
  for (const [label, text] of Object.entries(bad)) {
    const out = decodeCreature(text);
    assert.equal(out.ok, false, label);
    assert.ok(out.error.length > 5, label);
  }
});

test('a long or odd name is cleaned and cut to 20 characters', () => {
  const out = decodeCreature(code({ n: `\u0007<img src=x>${'z'.repeat(50)}` }));
  assert.equal([...out.design.name].length, 20);
  assert.ok(!out.design.name.includes('\u0007'));
});

test('a full storage reports failure without throwing', async () => {
  const backend = memoryBackend();
  backend.db.put = async () => { throw new Error('QuotaExceededError'); };
  backend.local.setItem = () => { throw new Error('QuotaExceededError'); };
  const store = createStore(backend);
  assert.equal((await store.saveCreature(newRecord(biscuit))).ok, false);
  assert.equal(store.saveProgress({ flags: {} }), false);
  assert.equal(store.ok, false);
});

test('storage that cannot even be read still starts empty', async () => {
  const backend = memoryBackend();
  backend.db.getAll = async () => { throw new Error('blocked'); };
  backend.local.getItem = () => { throw new Error('blocked'); };
  const store = createStore(backend);
  assert.deepEqual(await store.listCreatures(), []);
  assert.deepEqual(store.loadProgress(), { flags: {} });
});

test('damaged saved progress is ignored', () => {
  const backend = memoryBackend();
  backend.local.setItem('clawlr.progress', '{"flags":{"meadow":"lots"}}');
  assert.deepEqual(createStore(backend).loadProgress(), { flags: {} });
});

test('the thirty-first creature is refused with a message', async () => {
  const store = createStore(memoryBackend());
  for (let i = 0; i < 30; i++) await store.saveCreature(newRecord({ ...biscuit, id: `c${i}` }));
  const out = await store.saveCreature(newRecord({ ...biscuit, id: 'c30' }));
  assert.equal(out.ok, false);
  assert.match(out.error, /30/);
  assert.equal((await store.saveCreature(newRecord({ ...biscuit, id: 'c0' }))).ok, true);
});

test('replays are thinned to 40, keeping the first and the newest', () => {
  const replays = Array.from({ length: 90 }, (_, i) => ({ gen: i + 1 }));
  const kept = thinReplays(replays);
  assert.equal(kept.length, 40);
  assert.equal(kept[0].gen, 1);
  assert.equal(kept.at(-1).gen, 90);
  assert.equal(replays.length, 90);
});

test('renaming keeps the body; moving a joint does not', () => {
  assert.equal(sameBody(biscuit, { ...biscuit, name: 'B', color: 2 }), true);
  const moved = { ...biscuit, joints: biscuit.joints.map((j, i) => (i ? j : { ...j, x: j.x + 0.1 })) };
  assert.equal(sameBody(biscuit, moved), false);
});
