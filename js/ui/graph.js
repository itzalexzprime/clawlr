// Best and typical distance for each generation.
import { fitCanvas } from './stage.js';

export function drawGraph(canvas, history) {
  const { g, width, height } = fitCanvas(canvas);
  if (!width) return;
  g.clearRect(0, 0, width, height);
  const top = Math.max(1, ...history.map((h) => h.best));
  const x = (i) => 4 + (i / Math.max(1, history.length - 1)) * (width - 8);
  const y = (v) => height - 16 - (Math.max(0, v) / top) * (height - 30);
  g.strokeStyle = 'rgba(31,42,74,.25)';
  g.lineWidth = 1;
  g.strokeRect(0.5, 0.5, width - 1, height - 15);
  [['mean', '#1f3a93', 2], ['best', '#d6402b', 3]].forEach(([key, color, size]) => {
    g.strokeStyle = color;
    g.lineWidth = size;
    g.lineJoin = 'round';
    g.beginPath();
    history.forEach((h, i) => (i ? g.lineTo(x(i), y(h[key])) : g.moveTo(x(i), y(h[key]))));
    g.stroke();
  });
  g.fillStyle = '#1f2a4a';
  g.font = '12px sans-serif';
  g.fillText(`${top.toFixed(1)} m`, 5, 12);
  g.fillText('red: best, blue: typical', 2, height - 2);
}
