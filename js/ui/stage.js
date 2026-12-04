// A canvas that sizes itself, runs the fixed-step loop and reads gestures.
import { createCamera } from './camera.js';
import { createLoop } from './loop.js';
import { watchPointers } from './pointer.js';

export function fitCanvas(canvas) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { g, width, height };
}

// Scale that shows `metres` across the smaller useful side of the canvas.
export const fitScale = (width, height, metres = 4, tall = 2.2) => Math.max(25, Math.min(width / metres, height / tall));

export function createStage(canvas, { update = () => {}, draw, handlers = {} }) {
  const camera = createCamera();
  let framed = false;
  const render = (dt, time) => {
    const { g, width, height } = fitCanvas(canvas);
    if (!width || !height) return;
    camera.resize(width, height);
    if (!framed) {
      camera.scale = fitScale(width, height);
      framed = true;
    }
    draw(g, camera, dt, time);
  };
  const loop = createLoop(update, render);
  const zoom = (center, factor, dx, dy) => {
    camera.zoomAt(center, factor);
    camera.pan(dx, dy);
  };
  const off = watchPointers(canvas, { pinch: zoom, ...handlers });
  loop.start();
  return {
    camera,
    setSpeed: loop.setSpeed,
    destroy() {
      loop.stop();
      off();
    },
  };
}
