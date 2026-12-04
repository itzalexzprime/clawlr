import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barEvents, BEATS_PER_BAR, SECONDS_PER_BEAT } from '../js/audio/score.js';
import { createMusic } from '../js/audio/music.js';

const BAR = BEATS_PER_BAR * SECONDS_PER_BEAT;

test('every bar has chords, bass and a gentle beat, all inside the bar', () => {
  for (let bar = 0; bar < 32; bar++) {
    const events = barEvents(bar);
    for (const kind of ['chord', 'bass', 'kick', 'snare', 'hat']) {
      assert.ok(events.some((e) => e.kind === kind), `bar ${bar} has no ${kind}`);
    }
    for (const e of events) {
      assert.ok(e.beat >= 0 && e.beat < BEATS_PER_BAR, `${e.kind} at ${e.beat}`);
      assert.ok(e.freqs.every((f) => f > 30 && f < 2000), `${e.kind} ${e.freqs}`);
    }
  }
});

test('the chords go round every four bars, and the tune comes and goes', () => {
  const chord = (bar) => barEvents(bar).find((e) => e.kind === 'chord').freqs;
  assert.deepEqual(chord(0), chord(4));
  assert.notDeepEqual(chord(0), chord(1));
  assert.deepEqual(barEvents(3), barEvents(3));
  assert.equal(barEvents(0).some((e) => e.kind === 'melody'), false);
  assert.ok([4, 5, 6, 7].some((b) => barEvents(b).some((e) => e.kind === 'melody')));
});

function harness({ on = true } = {}) {
  const context = { currentTime: 10, state: 'running' };
  const page = { hidden: false };
  const played = [];
  const volumes = [];
  let bands = 0;
  const music = createMusic({
    getContext: () => (context.state === 'none' ? null : context),
    isHidden: () => page.hidden,
    on,
    makeBand: () => {
      bands += 1;
      return { play: (event, when) => played.push({ ...event, when }), setVolume: (v) => volumes.push(v) };
    },
  });
  // Advances the audio clock the way a running page would.
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += 0.1) { context.currentTime += 0.1; music.tick(); }
  };
  return { music, context, page, played, volumes, run, bands: () => bands };
}

test('nothing plays before the first tap has started sound', () => {
  const h = harness();
  h.context.state = 'suspended';
  h.music.tick();
  h.context.state = 'none';
  h.music.tick();
  assert.equal(h.played.length, 0);
  assert.equal(h.bands(), 0);
});

test('bars are queued a little ahead, once each, never in the past', () => {
  const h = harness();
  h.music.tick();
  const first = h.played.length;
  assert.equal(first, barEvents(0).length);
  h.music.tick();
  assert.equal(h.played.length, first);
  h.run(BAR * 3);
  const expected = [0, 1, 2, 3].reduce((n, b) => n + barEvents(b).length, 0);
  assert.equal(h.played.length, expected);
  assert.ok(h.played.every((e) => e.when >= 10));
  assert.equal(h.bands(), 1);
});

test('a hidden page goes quiet and does not burst on return', () => {
  const h = harness();
  h.music.tick();
  const before = h.played.length;
  h.page.hidden = true;
  h.music.tick();
  assert.equal(h.volumes.at(-1), 0);
  h.run(60);
  assert.equal(h.played.length, before);
  h.page.hidden = false;
  h.music.tick();
  assert.ok(h.volumes.at(-1) > 0);
  const back = h.played.slice(before);
  assert.ok(back.length <= barEvents(1).length + barEvents(2).length);
  assert.ok(back.every((e) => e.when >= h.context.currentTime));
});

test('turning music off silences it at once, and on brings it back', () => {
  const h = harness();
  h.music.tick();
  h.music.setOn(false);
  assert.equal(h.volumes.at(-1), 0);
  const count = h.played.length;
  h.run(BAR * 2);
  assert.equal(h.played.length, count);
  h.music.setOn(true);
  assert.ok(h.played.length > count);
  assert.ok(h.volumes.at(-1) > 0);
});

test('music that starts switched off builds nothing', () => {
  const h = harness({ on: false });
  h.run(5);
  assert.equal(h.bands(), 0);
  assert.equal(h.music.on, false);
});
