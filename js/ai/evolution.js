// Selection and mutation. Inputs are never changed; new arrays are returned.
import { gaussian, makeRng } from './rng.js';
import { brainShape } from './brain.js';
import { genomeSize } from './net.js';

const ELITES = 3;
const TOURNAMENT = 4;
const MUTATION_RATE = 0.12;
const MUTATION_SIZE = 0.4;
const START_SPREAD = 0.8;

export function mutate(genome, rng) {
  return Float32Array.from(genome, (w) => (rng() < MUTATION_RATE ? w + gaussian(rng) * MUTATION_SIZE : w));
}

export function createPopulation(design, { size, seed, from }) {
  const rng = makeRng(seed);
  const length = genomeSize(brainShape(design));
  return Array.from({ length: size }, (_, i) => {
    if (from) return i === 0 ? Float32Array.from(from) : mutate(from, rng);
    return Float32Array.from({ length }, () => gaussian(rng) * START_SPREAD);
  });
}

export function nextGeneration(genomes, scores, rng) {
  const ranked = genomes
    .map((genome, i) => ({ genome, score: scores[i] }))
    .sort((a, b) => b.score - a.score);
  const pick = () => {
    let best = ranked.length - 1;
    for (let i = 0; i < TOURNAMENT; i++) best = Math.min(best, Math.floor(rng() * ranked.length));
    return ranked[best].genome;
  };
  const elites = ranked.slice(0, ELITES).map((r) => Float32Array.from(r.genome));
  const children = Array.from({ length: genomes.length - elites.length }, () => mutate(pick(), rng));
  return [...elites, ...children];
}
