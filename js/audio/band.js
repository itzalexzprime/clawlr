// The instruments, all synthesised: soft keys, bass, brushed drums and rain hiss.
import { SECONDS_PER_BEAT } from './score.js';
import { makeRng } from '../ai/rng.js';

// Two seconds of noise. With `crackle`, a few record-like ticks are added.
function noiseBuffer(context, crackle) {
  const rng = makeRng(crackle ? 2 : 1);
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (rng() * 2 - 1) * (crackle ? 0.25 : 1);
    if (crackle && rng() < 0.0002) data[i] = rng() < 0.5 ? 1 : -1;
  }
  return buffer;
}

// Connects a chain of audio nodes and returns the first one.
const chain = (...nodes) => {
  nodes.reduce((from, to) => from.connect(to));
  return nodes[0];
};

function filter(context, type, frequency) {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  return node;
}

// A volume that rises to `peak` and fades away again.
function envelope(context, when, peak, attack, length) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(peak, when + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  return gain;
}

export function createBand(context) {
  const master = context.createGain();
  master.gain.value = 0;
  chain(master, filter(context, 'lowpass', 4200), context.destination);

  const tone = (type, freq, when, peak, attack, length, glideTo) => {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, when + length);
    chain(osc, envelope(context, when, peak, attack, length), master);
    osc.start(when);
    osc.stop(when + length + 0.05);
  };

  const noise = noiseBuffer(context, false);
  const brush = (type, freq, when, peak, length) => {
    const source = context.createBufferSource();
    source.buffer = noise;
    chain(source, filter(context, type, freq), envelope(context, when, peak, 0.005, length), master);
    source.start(when);
    source.stop(when + length + 0.05);
  };

  // The rain: a quiet loop that never stops while the music is on.
  const rain = context.createBufferSource();
  rain.buffer = noiseBuffer(context, true);
  rain.loop = true;
  const rainLevel = context.createGain();
  rainLevel.gain.value = 0.045;
  chain(rain, filter(context, 'lowpass', 2600), rainLevel, master);
  rain.start();

  const voices = {
    chord: (e, when, length) => e.freqs.forEach((f, i) => tone('triangle', f * (i % 2 ? 1.003 : 0.997), when + i * 0.018, 0.07, 0.06, length)),
    bass: (e, when, length) => tone('sine', e.freqs[0], when, 0.22, 0.03, length),
    melody: (e, when, length) => tone('sine', e.freqs[0], when, 0.07, 0.04, length * 1.3),
    kick: (e, when) => tone('sine', 115, when, 0.3, 0.005, 0.22, 45),
    snare: (e, when) => brush('bandpass', 1700, when, 0.09, 0.18),
    hat: (e, when) => brush('highpass', 6500, when, 0.03, 0.05),
  };

  return {
    play(event, when) {
      voices[event.kind](event, when, event.beats * SECONDS_PER_BEAT);
    },
    setVolume(value) {
      master.gain.setTargetAtTime(value, context.currentTime, 0.1);
    },
  };
}
