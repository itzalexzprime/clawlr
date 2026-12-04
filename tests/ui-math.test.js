import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCamera } from '../js/ui/camera.js';
import { createStepper } from '../js/ui/loop.js';
import { watchPointers } from '../js/ui/pointer.js';
import { DT } from '../js/physics/constants.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('toWorld undoes toScreen', () => {
  const camera = createCamera();
  camera.resize(800, 400);
  camera.pan(35, -12);
  const p = camera.toWorld(camera.toScreen({ x: 2.5, y: -1 }));
  close(p.x, 2.5);
  close(p.y, -1);
});

test('zooming keeps the point under the finger still', () => {
  const camera = createCamera();
  camera.resize(800, 400);
  const finger = { x: 130, y: 300 };
  const before = camera.toWorld(finger);
  camera.zoomAt(finger, 1.8);
  const after = camera.toWorld(finger);
  close(before.x, after.x);
  close(before.y, after.y);
});

test('a thirty second gap is not simulated all at once', () => {
  const stepper = createStepper();
  assert.ok(stepper.advance(30, 1) <= Math.ceil(0.1 / DT));
  assert.equal(createStepper().advance(0.05, 4), Math.round(0.2 / DT));
  assert.equal(createStepper().advance(-1, 1), 0);
});

// A minimal stand-in for a canvas element that records listeners.
function fakeCanvas() {
  const listeners = {};
  return {
    addEventListener: (type, fn) => { listeners[type] = fn; },
    removeEventListener: (type) => { delete listeners[type]; },
    setPointerCapture: () => {},
    getBoundingClientRect: () => ({ left: 10, top: 20 }),
    send: (type, pointerId, x = 0, y = 0) => listeners[type]?.({ pointerId, clientX: x + 10, clientY: y + 20, button: 0, preventDefault: () => {} }),
    listeners,
  };
}

const record = (canvas) => {
  const log = [];
  const off = watchPointers(canvas, {
    tap: (p) => log.push(['tap', p.x, p.y]),
    dragStart: () => log.push(['start']),
    drag: (p) => log.push(['drag', p.x]),
    dragEnd: (p, cancelled) => log.push(['end', cancelled]),
    pinch: (c, factor) => log.push(['pinch', Number(factor.toFixed(2))]),
  });
  return { log, off };
};

test('a short press is a tap; a moved press is a drag', () => {
  const canvas = fakeCanvas();
  const { log } = record(canvas);
  canvas.send('pointerdown', 1, 5, 5);
  canvas.send('pointerup', 1, 6, 5);
  canvas.send('pointerdown', 1, 0, 0);
  canvas.send('pointermove', 1, 50, 0);
  canvas.send('pointerup', 1, 50, 0);
  assert.deepEqual(log, [['tap', 6, 5], ['start'], ['drag', 50], ['end', false]]);
});

test('a second finger cancels the drag and pinches; lifting leaves nothing stuck', () => {
  const canvas = fakeCanvas();
  const { log } = record(canvas);
  canvas.send('pointerdown', 1, 0, 0);
  canvas.send('pointermove', 1, 40, 0);
  canvas.send('pointerdown', 2, 100, 0);
  canvas.send('pointermove', 2, 160, 0);
  canvas.send('pointerup', 2, 160, 0);
  canvas.send('pointermove', 1, 80, 0);
  canvas.send('pointerup', 1, 80, 0);
  assert.deepEqual(log, [['start'], ['drag', 40], ['end', true], ['pinch', 2]]);
  canvas.send('pointerdown', 3, 1, 1);
  canvas.send('pointerup', 3, 1, 1);
  assert.deepEqual(log.at(-1), ['tap', 1, 1]);
});

test('a cancelled pointer ends the drag; off removes every listener', () => {
  const canvas = fakeCanvas();
  const { log, off } = record(canvas);
  canvas.send('pointerdown', 1, 0, 0);
  canvas.send('pointermove', 1, 30, 0);
  canvas.send('pointercancel', 1, 30, 0);
  assert.deepEqual(log.at(-1), ['end', true]);
  off();
  assert.deepEqual(Object.keys(canvas.listeners), []);
});
