const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const rubberband = (distance, dimension, constant = 0.55) => (
  (distance * dimension * constant) / (dimension + constant * Math.abs(distance))
);

const SPRING_STIFFNESS = 205;
const SPRING_DAMPING = 26;
const DRAG_THRESHOLD = 8;

export function createCardCarousel({
  stage,
  keyboardTarget = stage,
  getCount,
  paint,
  onChange,
  onMovingChange,
  onInput,
  getTappedIndex,
  getWidth,
  glideDuration = 0,
  wheel = false,
  lockAxis = false,
}) {
  if (!stage || typeof getCount !== 'function' || typeof paint !== 'function') {
    throw new TypeError('createCardCarousel requires stage, getCount, and paint.');
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let phase = 0;
  let speed = 0;
  let raf = 0;
  let glideTarget = null;
  let moving = false;
  let pointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerStartPhase = 0;
  let pointerLastX = 0;
  let pointerLastTime = 0;
  let releaseVelocity = 0;
  let pointerMoved = false;
  let axisRejected = false;
  let pointerTapIndex;
  let wheelAccumulation = 0;
  let wheelLocked = false;
  let wheelTimer = 0;

  const count = () => Math.max(0, Number(getCount()) || 0);
  const width = () => Math.max(1, Number(getWidth?.()) || stage.clientWidth || 1);
  const setMoving = (value) => {
    if (moving === value) return;
    moving = value;
    onMovingChange?.(value);
  };
  const paintCurrent = () => paint(index, phase);

  function stopMotion() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    glideTarget = null;
  }

  function finishAt(targetIndex) {
    const nextIndex = clamp(targetIndex, 0, Math.max(0, count() - 1));
    const changed = nextIndex !== index;
    index = nextIndex;
    phase = 0;
    speed = 0;
    raf = 0;
    glideTarget = null;
    if (changed) onChange?.(index);
    paintCurrent();
    setMoving(false);
  }

  function glideTo(targetIndex, target, initialSpeed) {
    const from = phase;
    const delta = target - from;
    const distance = Math.abs(delta);
    if (distance < .001) {
      finishAt(targetIndex);
      return;
    }

    const duration = Math.max(330, glideDuration * Math.min(1, distance) ** .72 * (target === 0 ? .65 : 1));
    const velocityFactor = delta * 1000 / duration;
    const momentum = clamp(initialSpeed / velocityFactor, 0, .95);
    const start = performance.now();
    glideTarget = targetIndex;

    const frame = (now) => {
      const t = clamp((now - start) / duration, 0, 1);
      if (t === 1) {
        finishAt(targetIndex);
        return;
      }
      const rest = 1 - t;
      const ease = t ** 3 * (t * (6 * t - 15) + 10);
      // Carry some release velocity without letting a flick skip the middle of the move.
      phase = from + delta * (ease + momentum * t * rest ** 4);
      speed = velocityFactor * (30 * t ** 2 * rest ** 2 + momentum * rest ** 3 * (1 - 5 * t));
      paintCurrent();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function animateTo(targetPhase, initialSpeed = 0, deliberate = false) {
    const targetIndex = clamp(index + targetPhase, 0, Math.max(0, count() - 1));
    if (glideTarget === targetIndex && !reducedMotion.matches) return;
    stopMotion();
    const target = targetIndex - index;
    if (reducedMotion.matches || Math.abs(target - phase) < 0.001 && Math.abs(initialSpeed) < 0.02) {
      finishAt(targetIndex);
      return;
    }

    setMoving(true);
    if (glideDuration > 0) {
      glideTo(targetIndex, target, initialSpeed);
      return;
    }
    let value = phase;
    let velocity = initialSpeed;
    let previousTime = 0;
    const stiffness = deliberate ? 150 : SPRING_STIFFNESS;
    const damping = deliberate ? 22 : SPRING_DAMPING;

    const frame = (time) => {
      const dt = previousTime ? Math.min((time - previousTime) / 1000, 0.032) : 1 / 60;
      previousTime = time;
      const acceleration = -stiffness * (value - target) - damping * velocity;
      velocity += acceleration * dt;
      value += velocity * dt;
      phase = value;
      speed = velocity;
      paintCurrent();

      if (Math.abs(value - target) < 0.001 && Math.abs(velocity) < 0.02) {
        finishAt(targetIndex);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function moveBy(direction, { deliberate = false } = {}) {
    const step = Math.sign(direction);
    const nextIndex = clamp(index + step, 0, count() - 1);
    if (!step || count() < 2 || nextIndex === index) return;
    onInput?.();
    setMoving(true);
    animateTo(nextIndex - index, 0, deliberate);
  }

  function reset(nextIndex = 0) {
    stopMotion();
    endPointer(true, null, true);
    clearTimeout(wheelTimer);
    wheelTimer = 0;
    wheelLocked = false;
    wheelAccumulation = 0;
    const boundedIndex = clamp(Number(nextIndex) || 0, 0, Math.max(0, count() - 1));
    const changed = boundedIndex !== index;
    index = boundedIndex;
    phase = 0;
    speed = 0;
    if (changed) onChange?.(index);
    paintCurrent();
    setMoving(false);
  }

  function cancel() {
    stopMotion();
    endPointer(true, null, true);
    clearTimeout(wheelTimer);
    wheelTimer = 0;
    wheelLocked = false;
    wheelAccumulation = 0;
    phase = 0;
    speed = 0;
    paintCurrent();
    setMoving(false);
  }

  function beginPointer(event) {
    if (pointerId !== null || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (count() < 2) return;
    pointerId = event.pointerId;
    pointerStartX = pointerLastX = event.clientX;
    pointerStartY = event.clientY;
    pointerStartPhase = phase;
    pointerLastTime = performance.now();
    releaseVelocity = speed;
    pointerMoved = false;
    axisRejected = false;
    pointerTapIndex = getTappedIndex?.(event);
    stopMotion();
    onInput?.();
    setMoving(true);
    try { stage.setPointerCapture(event.pointerId); }
    catch { /* Pointer capture may be unavailable for synthetic events. */ }
  }

  function movePointer(event) {
    if (event.pointerId !== pointerId || pointerId === null || axisRejected) return;
    const dx = event.clientX - pointerStartX;
    const dy = event.clientY - pointerStartY;
    if (lockAxis && !pointerMoved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        axisRejected = true;
        endPointer(true);
        return;
      }
    }
    if (Math.abs(dx) <= DRAG_THRESHOLD && !pointerMoved) return;
    pointerMoved = true;
    event.preventDefault?.();
    const now = performance.now();
    const rawPhase = pointerStartPhase - dx / width();
    const minPhase = index === 0 ? 0 : -1;
    const maxPhase = index >= count() - 1 ? 0 : 1;
    if (rawPhase < minPhase) phase = minPhase + rubberband(rawPhase - minPhase, 1);
    else if (rawPhase > maxPhase) phase = maxPhase + rubberband(rawPhase - maxPhase, 1);
    else phase = rawPhase;
    releaseVelocity = -(event.clientX - pointerLastX) / Math.max(1, now - pointerLastTime) * 1000 / width();
    pointerLastX = event.clientX;
    pointerLastTime = now;
    speed = releaseVelocity;
    if (!reducedMotion.matches) paintCurrent();
  }

  function endPointer(cancelled = false, event = null, discard = false) {
    if (pointerId === null) return;
    const endedPointerId = pointerId;
    pointerId = null;
    if (stage.hasPointerCapture?.(endedPointerId)) {
      try { stage.releasePointerCapture(endedPointerId); }
      catch { /* Capture may already have been released by the browser. */ }
    }
    if (cancelled) {
      pointerTapIndex = undefined;
      if (!discard) animateTo(0);
      return;
    }

    if (!pointerMoved && Number.isInteger(pointerTapIndex) && pointerTapIndex !== index) {
      const target = clamp(index + Math.sign(pointerTapIndex - index), 0, count() - 1);
      pointerTapIndex = undefined;
      if (target !== index) animateTo(target - index);
      else animateTo(0);
      return;
    }

    const endX = Number.isFinite(event?.clientX) ? event.clientX : pointerLastX;
    const releaseTime = performance.now();
    if (Math.abs(endX - pointerLastX) > 0.5) {
      releaseVelocity = -(endX - pointerLastX) / Math.max(1, releaseTime - pointerLastTime) * 1000 / width();
    } else if (releaseTime - pointerLastTime > 100) {
      releaseVelocity = 0;
    }
    pointerTapIndex = undefined;
    const clampedVelocity = clamp(releaseVelocity, -2.5, 2.5);
    const projected = reducedMotion.matches
      ? pointerStartPhase - (endX - pointerStartX) / width()
      : phase + clampedVelocity * 0.16;
    let direction = 0;
    const draggedFraction = Math.abs(endX - pointerStartX) / width();
    if (draggedFraction > 0.22 || Math.abs(clampedVelocity) > 0.62) {
      direction = Math.sign(projected || -(endX - pointerStartX));
    } else if (Math.abs(projected) >= 0.5) {
      direction = Math.sign(projected);
    }
    if (cancelled) direction = 0;
    const target = clamp(index + direction, 0, count() - 1);
    animateTo(target - index, direction ? clampedVelocity : 0);
  }

  function handlePointerEnd(event, cancelled = false) {
    if (event.pointerId !== pointerId || pointerId === null) return;
    if (cancelled) endPointer(true);
    else endPointer(false, event);
  }

  function handleKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (clamp(index + direction, 0, count() - 1) === index) return;
    event.preventDefault();
    moveBy(direction);
  }

  function handleWheel(event) {
    if (!wheel || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 1) return;
    wheelAccumulation += event.deltaX;
    if (!wheelLocked && Math.abs(wheelAccumulation) >= 28) {
      const direction = Math.sign(wheelAccumulation);
      wheelAccumulation = 0;
      wheelLocked = true;
      moveBy(direction);
      event.preventDefault();
    }
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => {
      wheelLocked = false;
      wheelAccumulation = 0;
    }, 180);
  }

  stage.addEventListener('pointerdown', beginPointer);
  stage.addEventListener('pointermove', movePointer);
  stage.addEventListener('pointerup', handlePointerEnd);
  stage.addEventListener('pointercancel', (event) => handlePointerEnd(event, true));
  stage.addEventListener('lostpointercapture', (event) => handlePointerEnd(event, true));
  keyboardTarget?.addEventListener('keydown', handleKeyDown);
  if (wheel) stage.addEventListener('wheel', handleWheel, { passive: false });

  return {
    getIndex: () => index,
    moveBy,
    reset,
    cancel,
    repaint: paintCurrent,
  };
}
