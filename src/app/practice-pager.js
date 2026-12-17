// Keep the two native scroll positions for focus, accessibility and tab travel.
// Once the axis is known, one clock drives the shelf and the fixed artwork.
export function mountPracticePager(screen, scroll, distance, paint) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let drag;
  const keys = new Map([
    ['PageDown', 1], ['End', 1], ['ArrowDown', 1],
    ['PageUp', 0], ['Home', 0], ['ArrowUp', 0],
  ]);
  let wheelDelta = 0;
  let wheelTime = 0;
  let wheelCommitted = false;

  function move(y) {
    const top = Math.max(0, Math.min(distance(), Math.round(y)));
    scroll.scrollTop = top;
    paint(top);
  }

  function settle(target, instant = false, velocity = 0) {
    cancelAnimationFrame(frame);
    const from = scroll.scrollTop;
    const delta = target * distance() - from;
    if (instant || reduced.matches || Math.abs(delta) < 1) {
      move(target * distance());
      return;
    }
    const duration = 190 + 430 * Math.sqrt(Math.abs(delta) / distance());
    const momentum = Math.min(1.9, Math.max(0, velocity * duration / delta));
    const start = performance.now();
    function tick(now) {
      if (screen.hidden) return;
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const rest = 1 - t;
      move(from + delta * (t * t * (3 - 2 * t) + momentum * t * rest * rest));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  screen.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || screen.inert) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
  });
  screen.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = drag.y - event.clientY;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 8) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        drag = null;
        return;
      }
      // Horizontal carousels have relinquished the pointer on this same move.
      screen.setPointerCapture(event.pointerId);
      cancelAnimationFrame(frame);
      drag.active = true;
      drag.from = scroll.scrollTop;
      // Accept a pull down on the landing screen as well as a forward scroll.
      drag.sign = drag.from === 0 && dy < 0 ? -1 : 1;
      drag.delta = 0;
    }
    const delta = dy * drag.sign;
    drag.speed = (delta - drag.delta) / Math.max(1, event.timeStamp - drag.time);
    drag.delta = delta;
    drag.time = event.timeStamp;
    if (!reduced.matches) move(drag.from + delta);
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const gesture = drag;
    drag = null;
    if (!gesture.active) return;
    const { from, delta, speed, time } = gesture;
    const velocity = event.timeStamp - time < 90 ? speed : 0;
    const long = Math.abs(delta) >= Math.min(48, distance() * .085);
    const flick = Math.abs(delta) >= 18 && velocity * Math.sign(delta) > .4;
    const commit = event.type === 'pointerup' && (long || flick);
    const target = commit ? Number(delta > 0) : Math.round(from / distance());
    settle(target, false, velocity);
  }
  screen.addEventListener('pointerup', release);
  screen.addEventListener('pointercancel', release);
  screen.addEventListener('lostpointercapture', event => {
    if (event.target === screen) release(event);
  });
  screen.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    if (event.timeStamp - wheelTime > 140 || wheelDelta * event.deltaY < 0) {
      wheelDelta = 0;
      wheelCommitted = false;
    }
    wheelTime = event.timeStamp;
    wheelDelta += event.deltaY * (event.deltaMode ? 16 : 1);
    if (!wheelCommitted && Math.abs(wheelDelta) >= 24) {
      wheelCommitted = true;
      settle(Number(wheelDelta > 0));
    }
  }, { passive: false });
  scroll.addEventListener('keydown', event => {
    if (keys.has(event.key)) {
      event.preventDefault();
      settle(keys.get(event.key));
    }
  });
  return settle;
}
