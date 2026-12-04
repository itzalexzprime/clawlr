// The announcer. {n} is replaced with the creature's name.
const LINES = {
  faceplant: [
    '{n} has chosen to continue on its face.',
    '{n} inspects the ground. Very closely.',
    'A bold new technique from {n}: forehead first.',
    '{n} meets the floor. They have history.',
  ],
  flip: [
    '{n} is upside down and acting like it meant that.',
    'Legs go at the bottom, {n}. Usually.',
    '{n} turns over a new leaf. And then itself.',
    'Breaking: {n} discovers the sky.',
  ],
  backwards: [
    '{n} is making excellent progress, the wrong way.',
    '{n} has remembered something back there.',
    'Reverse gear engaged. Nobody asked {n} for it.',
  ],
  bigAir: [
    '{n} is briefly a bird.',
    'We have lift-off. {n} had not planned the landing.',
    '{n} defies gravity, then apologises to it.',
  ],
  stuck: [
    '{n} is thinking very hard about moving.',
    '{n} has stopped to admire the view. All of it.',
    'Somebody check on {n}.',
  ],
  progress: [
    '{n} went further than ever. Leg three is thrilled.',
    'New personal best for {n}. Style points pending.',
    '{n} is getting the hang of having legs.',
  ],
  plateau: [
    '{n} is practising the same wobble, with feeling.',
    'No new record. {n} blames the floor.',
    '{n} insists this is a rest day.',
  ],
  flag: [
    '{n} reached a flag and would like applause.',
    'One flag for {n}. Zero for the flag.',
  ],
  goal: ['{n} made it all the way. Frankly, we are stunned.'],
  returned: ['A gentle hand puts {n} back at the last flag.', '{n} gets another go. No hard feelings.'],
  other: ['{n} is doing something. We are not sure what.'],
};

export const EVENT_TYPES = Object.keys(LINES);

export function commentFor(event, name, rng) {
  const lines = LINES[event.type] || LINES.other;
  return lines[Math.floor(rng() * lines.length)].replaceAll('{n}', () => name);
}
