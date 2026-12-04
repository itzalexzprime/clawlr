// The ground creatures learn on: a flat start, then small bumps.
import { flatTrack } from '../js/physics/terrain.js';

export const TRAINING_TRACK = Object.freeze(flatTrack(60, 0.03, 7));
