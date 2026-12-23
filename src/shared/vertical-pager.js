import { catalogDuration, catalogEasing, motionTime } from '../preview/preview-tuning.js';

// Keep the two native scroll positions for focus, accessibility and tab travel.
// Once the axis is known, one clock drives the shelf and the fixed artwork.
export function mountVerticalPager(screen, scroll, distance, paint, {
  signal, ignoreSelector, allowPullDown = false,
} = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let destination;
  let drag;
  const keys = new Map([
    ['PageDown', 1], ['End', 1], ['ArrowDown', 1],
    ['PageUp', 0], ['Home', 0], ['ArrowUp', 0],
  ]);
  let wheelDelta = 0;
  let wheelTime = 0;
  let wheelCommitted = false;

  function stopFrame() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function endPaging() {
    destination = undefined;
    screen.removeAttribute('data-paging');
  }

  function move(y) {
    const top = Math.max(0, Math.min(distance(), Math.round(y)));
    if (scroll.scrollTop === top) return;
    scroll.scrollTop = top;
    paint(top);
  }

  function settle(target, instant = false, velocity = 0) {
    stopFrame();
    const from = scroll.scrollTop;
    const delta = target * distance() - from;
    if (instant || reduced.matches || Math.abs(delta) < 1) {
      move(target * distance());
      endPaging();
      return;
    }
    destination = target;
    screen.setAttribute('data-paging', '');
    const fraction = Math.sqrt(Math.abs(delta) / distance());
    const duration = motionTime('catalog') * (140 + 300 * fraction) / catalogDuration.default;
    const momentum = Math.min(1.9, Math.max(0, velocity * duration / delta));
    const easing = catalogEasing() ?? (t => t * t * (3 - 2 * t) + momentum * t * (1 - t) ** 2);
    const start = performance.now();
    function tick(now) {
      frame = 0;
      if (screen.hidden) { endPaging(); return; }
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      move(from + delta * easing(t));
      if (t < 1) frame = requestAnimationFrame(tick);
      else endPaging();
    }
    frame = requestAnimationFrame(tick);
  }

  signal?.addEventListener('abort', () => {
    stopFrame();
    endPaging();
  }, { once: true });

  screen.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || screen.inert ||
      (ignoreSelector && event.target.closest(ignoreSelector))) return;
    // Grab the position already on screen before deciding the gesture axis.
    const resume = destination;
    stopFrame();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp,
      from: scroll.scrollTop, resume };
  }, { signal });
  screen.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = drag.y - event.clientY;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= 8) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        const { resume } = drag;
        drag = null;
        if (resume !== undefined) settle(resume);
        return;
      }
      // Horizontal carousels have relinquished the pointer on this same move.
      screen.setPointerCapture(event.pointerId);
      drag.active = true;
      screen.setAttribute('data-paging', '');
      // Accept a pull down on the landing screen as well as a forward scroll.
      drag.sign = allowPullDown && drag.from === 0 && dy < 0 ? -1 : 1;
      drag.delta = 0;
    }
    const delta = dy * drag.sign;
    drag.speed = (delta - drag.delta) / Math.max(1, event.timeStamp - drag.time);
    drag.delta = delta;
    drag.time = event.timeStamp;
    if (!reduced.matches && !frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (drag?.active) move(drag.from + drag.delta);
      });
    }
  }, { signal });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const gesture = drag;
    drag = null;
    if (!gesture.active) {
      if (gesture.resume !== undefined) settle(gesture.resume);
      return;
    }
    stopFrame();
    if (!reduced.matches) move(gesture.from + gesture.delta);
    const { from, delta, speed, time } = gesture;
    const velocity = event.timeStamp - time < 90 ? speed : 0;
    const long = Math.abs(delta) >= Math.min(48, distance() * .085);
    const flick = Math.abs(delta) >= 18 && velocity * Math.sign(delta) > .4;
    const commit = event.type === 'pointerup' && (long || flick);
    const target = commit ? Number(delta > 0) : gesture.resume ?? Math.round(from / distance());
    settle(target, false, velocity);
  }
  screen.addEventListener('pointerup', release, { signal });
  screen.addEventListener('pointercancel', release, { signal });
  screen.addEventListener('lostpointercapture', event => {
    if (event.target === screen) release(event);
  }, { signal });
  screen.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) ||
      (ignoreSelector && event.target.closest(ignoreSelector))) return;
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
  }, { passive: false, signal });
  scroll.addEventListener('keydown', event => {
    if (keys.has(event.key)) {
      event.preventDefault();
      settle(keys.get(event.key));
    }
  }, { signal });
  return settle;
}
