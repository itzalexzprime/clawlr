// One gesture reader for mouse, finger and pen: tap, drag, pinch and wheel.
const SLOP = 8; // pixels a press may wobble and still count as a tap

export function watchPointers(canvas, handlers) {
  const down = new Map(); // pointerId -> latest position
  let mode = 'idle'; // idle | press | drag | pinch | done
  let origin = null;
  let spread = 0;

  const at = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const pair = () => {
    const [a, b] = [...down.values()];
    return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, size: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
  };
  let center = null;

  const onDown = (e) => {
    if (e.button > 0) return;
    // A new first finger means any pointer still listed lost its "up" event.
    if (e.isPrimary && down.size) {
      if (mode === 'drag') handlers.dragEnd?.(origin, true);
      down.clear();
    }
    canvas.setPointerCapture?.(e.pointerId);
    down.set(e.pointerId, at(e));
    if (down.size === 1) {
      mode = 'press';
      origin = at(e);
    } else if (down.size === 2) {
      if (mode === 'drag') handlers.dragEnd?.(origin, true);
      mode = 'pinch';
      ({ center, size: spread } = pair());
    }
  };

  const onMove = (e) => {
    if (!down.has(e.pointerId)) {
      handlers.hover?.(at(e));
      return;
    }
    const p = at(e);
    down.set(e.pointerId, p);
    if (mode === 'pinch' && down.size >= 2) {
      const now = pair();
      handlers.pinch?.(now.center, now.size / spread, now.center.x - center.x, now.center.y - center.y);
      ({ center, size: spread } = now);
    } else if (mode === 'press' && Math.hypot(p.x - origin.x, p.y - origin.y) > SLOP) {
      mode = 'drag';
      handlers.dragStart?.(origin);
      handlers.drag?.(p);
    } else if (mode === 'drag') {
      handlers.drag?.(p);
    }
  };

  const finish = (e, cancelled) => {
    if (!down.has(e.pointerId)) return;
    down.delete(e.pointerId);
    if (mode === 'drag') handlers.dragEnd?.(at(e), cancelled);
    if (mode === 'press' && !cancelled) handlers.tap?.(at(e));
    mode = down.size ? 'done' : 'idle';
  };

  const listeners = {
    pointerdown: onDown,
    pointermove: onMove,
    pointerup: (e) => finish(e, false),
    pointercancel: (e) => finish(e, true),
    lostpointercapture: (e) => finish(e, true),
    wheel: (e) => {
      e.preventDefault();
      handlers.pinch?.(at(e), Math.exp(-e.deltaY * 0.0015), 0, 0);
    },
    contextmenu: (e) => e.preventDefault(),
  };
  Object.entries(listeners).forEach(([type, fn]) => canvas.addEventListener(type, fn, { passive: false }));
  return () => Object.entries(listeners).forEach(([type, fn]) => canvas.removeEventListener(type, fn));
}
