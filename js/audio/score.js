// "Rainy afternoon": what is played, bar by bar. No sound is made here.
import { makeRng } from '../ai/rng.js';

export const BEATS_PER_BAR = 4;
export const SECONDS_PER_BEAT = 60 / 72;

// Fmaj7, Em7, Dm7, Cmaj7, round and round.
const CHORDS = [
  [174.61, 220, 261.63, 329.63],
  [164.81, 196, 246.94, 293.66],
  [146.83, 174.61, 220, 261.63],
  [130.81, 164.81, 196, 246.94],
];
const TUNE_NOTES = [523.25, 587.33, 659.25, 783.99, 880]; // a gentle five-note scale
const TUNE_BEATS = [0.5, 1.5, 2, 3, 3.5];
const SWING = 0.08; // off-beats arrive a touch late

const note = (kind, beat, freqs, beats = 0.5) => ({ kind, beat, freqs, beats });

function drums() {
  const hats = Array.from({ length: BEATS_PER_BAR * 2 }, (_, i) => note('hat', i / 2 + (i % 2 ? SWING : 0), []));
  return [note('kick', 0, []), note('kick', 2.5, []), note('snare', 1, []), note('snare', 3, []), ...hats];
}

// A few quiet notes, only on every other round of the chords.
function tune(bar) {
  if (Math.floor(bar / CHORDS.length) % 2 === 0) return [];
  const rng = makeRng(bar + 1);
  return TUNE_BEATS.filter(() => rng() < 0.45)
    .map((beat) => note('melody', beat, [TUNE_NOTES[Math.floor(rng() * TUNE_NOTES.length)]], 1));
}

export function barEvents(bar) {
  const chord = CHORDS[bar % CHORDS.length];
  const bass = [chord[0] / 2];
  return [
    note('chord', 0, chord, 2.4),
    note('chord', 2.5, chord, 1.4),
    note('bass', 0, bass, 2),
    note('bass', 2.5, bass, 1.2),
    ...drums(),
    ...tune(bar),
  ];
}
