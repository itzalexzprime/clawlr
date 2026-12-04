// The ground creatures learn on: a flat start, then small bumps.
import { flatTrack } from '../js/physics/terrain.js';
import { WORLDS } from './worlds.js';

export const TRAINING_TRACK = Object.freeze(flatTrack(60, 0.03, 7));

// The ground something was learned on: a world by id, otherwise the flat track.
export const segmentsFor = (worldId) => WORLDS.find((w) => w.id === worldId)?.segments || TRAINING_TRACK;
