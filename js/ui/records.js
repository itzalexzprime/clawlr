// Reading saved creature records.
import { unpackFloats } from '../storage/codec.js';
import { brainShape } from '../ai/brain.js';
import { genomeSize } from '../ai/net.js';

// The record's brain, or null if it has none or it no longer fits the body.
export function genomeOf(record, packed = record?.brain) {
  if (!packed) return null;
  try {
    const genome = unpackFloats(packed);
    return genome.length === genomeSize(brainShape(record.design)) ? genome : null;
  } catch {
    return null;
  }
}
