// Turns world metres into screen pixels, follows smoothly, zooms and pans.
const MIN_SCALE = 25;
const MAX_SCALE = 500;

export function createCamera({ x = 0, y = -0.6, scale = 140 } = {}) {
  const camera = { x, y, scale, width: 1, height: 1 };

  camera.resize = (width, height) => {
    camera.width = width;
    camera.height = height;
  };
  camera.toScreen = (p) => ({
    x: (p.x - camera.x) * camera.scale + camera.width / 2,
    y: (p.y - camera.y) * camera.scale + camera.height / 2,
  });
  camera.toWorld = (p) => ({
    x: (p.x - camera.width / 2) / camera.scale + camera.x,
    y: (p.y - camera.height / 2) / camera.scale + camera.y,
  });
  // Eases toward a world point; the rate is independent of frame length.
  camera.follow = (point, seconds) => {
    const k = 1 - Math.exp(-seconds * 4);
    camera.x += (point.x - camera.x) * k;
    camera.y += (point.y - camera.y) * k;
  };
  camera.zoomAt = (screen, factor) => {
    const before = camera.toWorld(screen);
    camera.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, camera.scale * factor));
    const after = camera.toWorld(screen);
    camera.x += before.x - after.x;
    camera.y += before.y - after.y;
  };
  camera.pan = (dx, dy) => {
    camera.x -= dx / camera.scale;
    camera.y -= dy / camera.scale;
  };
  return camera;
}
