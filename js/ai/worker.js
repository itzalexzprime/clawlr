// Training off the main thread. Computes one generation per request,
// or keeps going while "fast" is on.
import { createTrainer } from './trainer.js';

let trainer = null;
let runId = 0;
let fast = false;
let queued = false;

function schedule() {
  if (queued) return;
  queued = true;
  // A timeout between generations lets "stop" and "fast" messages arrive.
  setTimeout(() => {
    queued = false;
    try {
      self.postMessage({ type: 'generation', runId, result: trainer.runGeneration() });
      if (fast) schedule();
    } catch (error) {
      self.postMessage({ type: 'error', runId, message: error.message });
    }
  }, 0);
}

self.onmessage = ({ data }) => {
  if (data.type === 'start') {
    runId = data.runId;
    fast = data.fast;
    try {
      trainer = createTrainer(data.config);
    } catch (error) {
      self.postMessage({ type: 'error', runId, message: error.message });
      return;
    }
    schedule();
  } else if (data.runId === runId && trainer) {
    if (data.type === 'fast') fast = data.value;
    if (data.type === 'next' || fast) schedule();
  }
};
