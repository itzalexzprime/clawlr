import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrainerClient } from '../js/ai/trainerClient.js';

function harness() {
  const workers = [];
  const seen = { generations: [], errors: [] };
  const client = createTrainerClient(() => {
    const worker = { sent: [], terminated: false, postMessage: (m) => worker.sent.push(m), terminate: () => { worker.terminated = true; } };
    workers.push(worker);
    return worker;
  }, { onGeneration: (r) => seen.generations.push(r), onError: (m) => seen.errors.push(m) });
  const reply = (worker, message) => worker.onmessage({ data: message });
  return { client, workers, seen, reply };
}

test('start, next and fast reach the worker with the run id', () => {
  const { client, workers } = harness();
  client.start({ size: 4 });
  client.next();
  client.setFast(true);
  const [start, next, fast] = workers[0].sent;
  assert.equal(start.type, 'start');
  assert.deepEqual(start.config, { size: 4 });
  assert.equal(next.runId, start.runId);
  assert.equal(fast.value, true);
});

test('messages from an earlier run are ignored', () => {
  const { client, workers, seen, reply } = harness();
  client.start({});
  const oldId = workers[0].sent[0].runId;
  client.start({});
  assert.equal(workers[0].terminated, true);
  reply(workers[0], { type: 'generation', runId: oldId, result: 'old' });
  reply(workers[1], { type: 'generation', runId: oldId, result: 'stale' });
  reply(workers[1], { type: 'generation', runId: workers[1].sent[0].runId, result: 'new' });
  assert.deepEqual(seen.generations, ['new']);
});

test('stop ends the worker and silences it', () => {
  const { client, workers, seen, reply } = harness();
  client.start({});
  const { runId } = workers[0].sent[0];
  client.stop();
  assert.equal(workers[0].terminated, true);
  reply(workers[0], { type: 'generation', runId, result: 'late' });
  client.next();
  client.stop();
  assert.deepEqual(seen.generations, []);
  assert.equal(workers[0].sent.length, 1);
});

test('worker failures reach onError', () => {
  const { client, workers, seen, reply } = harness();
  client.start({});
  reply(workers[0], { type: 'error', runId: workers[0].sent[0].runId, message: 'boom' });
  workers[0].onerror({ message: 'crash' });
  assert.deepEqual(seen.errors, ['boom', 'crash']);
});
