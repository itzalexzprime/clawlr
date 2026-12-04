// Little synthesised sounds. Nothing plays until the first tap, as browsers require.
const SOUNDS = {
  tap: [[520, 0.04, 'triangle']],
  step: [[110, 0.05, 'sine']],
  flag: [[523, 0.1, 'triangle'], [784, 0.18, 'triangle']],
  unlock: [[392, 0.09, 'square'], [523, 0.09, 'square'], [659, 0.09, 'square'], [784, 0.2, 'square']],
  badge: [[659, 0.1, 'sine'], [988, 0.25, 'sine']],
  flop: [[300, 0.12, 'sawtooth'], [180, 0.3, 'sawtooth']],
  boing: [[200, 0.06, 'sine'], [420, 0.12, 'sine']],
};

export function createSfx({ muted = false } = {}) {
  let context = null;
  let silent = muted;

  const unlock = () => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!context && Audio) context = new Audio();
    context?.resume?.().catch(() => {});
  };

  const note = (frequency, seconds, type, start) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(type === 'sine' ? 0.12 : 0.05, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + seconds);
  };

  const play = (name) => {
    if (silent || !context || context.state !== 'running') return;
    let at = context.currentTime;
    (SOUNDS[name] || []).forEach(([frequency, seconds, type]) => {
      note(frequency, seconds, type, at);
      at += seconds * 0.8;
    });
  };

  return {
    unlock,
    play,
    get context() { return context; }, // shared with the music
    get muted() { return silent; },
    setMuted(value) { silent = value; },
  };
}
