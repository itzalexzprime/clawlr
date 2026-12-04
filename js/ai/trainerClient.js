// The page's side of the training worker. Late messages from old runs are dropped.
export function createTrainerClient(makeWorker, { onGeneration, onError }) {
  let worker = null;
  let runId = 0;

  const stop = () => {
    runId += 1;
    worker?.terminate();
    worker = null;
  };

  const start = (config, fast = false) => {
    stop();
    const mine = runId;
    worker = makeWorker();
    worker.onmessage = ({ data }) => {
      if (mine !== runId || data.runId !== mine) return;
      if (data.type === 'generation') onGeneration(data.result);
      else if (data.type === 'error') onError(data.message);
    };
    worker.onerror = (event) => {
      if (mine === runId) onError(event.message || 'The training worker stopped.');
    };
    worker.postMessage({ type: 'start', runId: mine, config, fast });
  };

  const send = (message) => worker?.postMessage({ ...message, runId });

  return {
    start,
    stop,
    next: () => send({ type: 'next' }),
    setFast: (value) => send({ type: 'fast', value }),
  };
}
