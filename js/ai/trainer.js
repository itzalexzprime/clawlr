// The training loop, independent of the browser so tests can run it too.
import { buildTerrain } from '../physics/terrain.js';
import { evaluate } from './evaluate.js';
import { createPopulation, nextGeneration } from './evolution.js';
import { makeRng } from './rng.js';

export function createTrainer({ design, size, seed, segments, x = 0, from }) {
  const terrain = buildTerrain(segments);
  const rng = makeRng(seed + 1);
  let genomes = createPopulation(design, { size, seed, from });
  let generation = 0;

  const runGeneration = () => {
    const results = genomes.map((genome) => evaluate(design, genome, { terrain, x }));
    const scores = results.map((r) => r.score);
    const order = scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a]);
    const best = order[0];
    generation += 1;
    const summary = {
      generation,
      best: { genome: Float32Array.from(genomes[best]), score: scores[best] },
      mean: scores.reduce((a, b) => a + b, 0) / scores.length,
      leaders: order.slice(0, 4).map((i) => Float32Array.from(genomes[i])),
      events: results[best].events,
    };
    genomes = nextGeneration(genomes, scores, rng);
    return summary;
  };

  return { runGeneration };
}
