const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const wrap = (value, length) => ((value % length) + length) % length;

export function wrapCarouselOffset(offset, length) {
  return wrap(offset + length / 2, length) - length / 2;
}

const rubberband = (distance, dimension, constant = 0.55) => (
  (distance * dimension * constant) / (dimension + constant * Math.abs(distance))
);

const SPRING_STIFFNESS = 205;
const SPRING_DAMPING = 26;
const DRAG_THRESHOLD = 8;

export function createCardCarousel({
  stage,
  gestureSurfaces = [stage],
  keyboardTarget = stage,
  getCount,
  paint,
  onChange,
  onSettle,
  onMovingChange,
  onInput,
  canStartPointer,
  nativeTapSelector,
  getTappedIndex,
  onTap,
  onSwipeUp,
  getWidth,
  getDragDuration,
  glideDuration = 0,
  glideEasing,
  animateGlide,
  wheel = false,
  lockAxis = false,
  multiStep = false,
  loop = false,
  commitDistance,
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
  let glide;
  let moving = false;
  let pointerId = null;
  let pointerSurface;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerStartPhase = 0;
  let pointerLastX = 0;
  let pointerLastTime = 0;
  let releaseVelocity = 0;
  let pointerMoved = false;
  let verticalDrag = false;
  let pointerTapIndex;
  let pointerTapTarget;
  let nativeTap = false;
  let wheelAccumulation = 0;
  let wheelLocked = false;
  let wheelTimer = 0;

  const count = () => Math.max(0, Number(getCount()) || 0);
  const bounded = (value) => clamp(value, 0, Math.max(0, count() - 1));
  const isLooping = () => loop && count() > 1;
  const selectedIndex = (value) => isLooping() ? wrap(value, count()) : bounded(value);
  const travelTo = (offset) => isLooping() ? offset : bounded(index + offset) - index;
  const width = () => Math.max(1, Number(getWidth?.(pointerSurface)) || stage.clientWidth || 1);
  const setMoving = (value) => {
    if (moving === value) return;
    moving = value;
    onMovingChange?.(value);
  };
  const paintCurrent = () => paint(index, phase);

  function stopMotion() {
    if (glide) {
      // A new gesture picks up exactly where the composited animation is.
      const { animations, sample, duration } = glide;
      sample(clamp((animations[0].currentTime ?? 0) / duration, 0, 1));
      animations.forEach(animation => animation.cancel());
      glide = null;
      paintCurrent();
    }
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    glideTarget = null;
  }

  function finishAt(targetIndex) {
    const nextIndex = selectedIndex(targetIndex);
    const changed = nextIndex !== index;
    index = nextIndex;
    phase = 0;
    speed = 0;
    raf = 0;
    glideTarget = null;
    if (changed) onChange?.(index);
    paintCurrent();
    setMoving(false);
    onSettle?.(nextIndex, changed);
  }

  function glideTo(targetIndex, target, initialSpeed, travelDuration) {
    const from = phase;
    const delta = target - from;
    const distance = Math.abs(delta);
    if (distance < .001) {
      finishAt(targetIndex);
      return;
    }

    const travel = Math.min(1, distance) ** (animateGlide ? .5 : .72);
    const duration = travelDuration * Math.max(.35, travel * (target === 0 ? .65 : 1));
    const velocityFactor = delta * 1000 / duration;
    const momentum = clamp(initialSpeed / velocityFactor, 0, animateGlide ? 2 : 2.6);
    const start = performance.now();
    glideTarget = targetIndex;

    const easing = glideEasing?.(index, targetIndex, from);
    const progress = easing ?? (t => t * t * (3 - 2 * t) + momentum * t * (1 - t) ** 2);
    const position = t => from + delta * progress(t);
    function sample(t) {
      phase = position(t);
      if (easing) {
        const step = Math.min(.001, 1 - t);
        speed = step > 0 ? velocityFactor * (progress(t + step) - progress(t)) / step : 0;
      } else {
        speed = velocityFactor * (1 - t) * (6 * t + momentum * (1 - 3 * t));
      }
    }
    const animations = animateGlide?.(index, position, duration);
    if (animations?.length) {
      glide = { animations, sample, duration };
      animations[0].onfinish = () => {
        if (glide?.animations !== animations) return;
        glide = null;
        animations.forEach(animation => animation.cancel());
        finishAt(targetIndex);
      };
      return;
    }

    const frame = (now) => {
      const t = clamp((now - start) / duration, 0, 1);
      if (t === 1) {
        finishAt(targetIndex);
        return;
      }
      sample(t);
      paintCurrent();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function animateTo(targetPhase, initialSpeed = 0, deliberate = false, travelDuration = glideDuration) {
    const target = travelTo(targetPhase);
    const targetIndex = index + target;
    if (glideTarget === targetIndex && !reducedMotion.matches) return;
    stopMotion();
    if (reducedMotion.matches || Math.abs(target - phase) < 0.001 && Math.abs(initialSpeed) < 0.02) {
      finishAt(targetIndex);
      return;
    }

    setMoving(true);
    const duration = typeof travelDuration === 'function' ? travelDuration(index, targetIndex) : travelDuration;
    if (duration > 0) {
      glideTo(targetIndex, target, initialSpeed, duration);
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
    const step = travelTo(Math.sign(direction));
    if (!step || count() < 2) return;
    onInput?.();
    setMoving(true);
    animateTo(step, 0, deliberate);
  }

  function moveTo(nextIndex, travelDuration) {
    if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= count()) return;
    if (nextIndex === index && Math.abs(phase) < .001) return;
    onInput?.('programmatic');
    const offset = nextIndex - index;
    animateTo(isLooping() ? wrapCarouselOffset(offset, count()) : offset, speed, false, travelDuration);
  }

  function reset(nextIndex = 0) {
    stopMotion();
    endPointer(true, null, true);
    clearTimeout(wheelTimer);
    wheelTimer = 0;
    wheelLocked = false;
    wheelAccumulation = 0;
    const boundedIndex = selectedIndex(Number(nextIndex) || 0);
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
    if (count() < 2 || canStartPointer?.(event) === false) return;
    stopMotion();
    pointerId = event.pointerId;
    pointerSurface = event.currentTarget;
    pointerStartX = pointerLastX = event.clientX;
    pointerStartY = event.clientY;
    pointerStartPhase = phase;
    pointerLastTime = performance.now();
    releaseVelocity = speed;
    pointerMoved = false;
    verticalDrag = false;
    pointerTapIndex = getTappedIndex?.(event);
    pointerTapTarget = event.target;
    nativeTap = Boolean(nativeTapSelector && event.target.closest(nativeTapSelector));
    onInput?.();
    setMoving(true);
    if (!nativeTap) capturePointer(event.pointerId);
  }

  function capturePointer(id) {
    try { pointerSurface.setPointerCapture(id); }
    catch { /* Pointer capture may be unavailable for synthetic events. */ }
  }

  function movePointer(event) {
    if (event.pointerId !== pointerId || pointerId === null || verticalDrag) return;
    const dx = event.clientX - pointerStartX;
    const dy = event.clientY - pointerStartY;
    if (lockAxis && !pointerMoved) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        if (onSwipeUp) verticalDrag = true;
        else endPointer(true);
        return;
      }
    }
    if (Math.abs(dx) <= DRAG_THRESHOLD && !pointerMoved) return;
    if (!pointerMoved && nativeTap) capturePointer(event.pointerId);
    pointerMoved = true;
    event.preventDefault?.();
    const now = performance.now();
    const rawPhase = pointerStartPhase - dx / width();
    const minPhase = multiStep ? -index : Math.max(-1, -index);
    const lastOffset = count() - 1 - index;
    const maxPhase = multiStep ? lastOffset : Math.min(1, lastOffset);
    if (isLooping()) phase = rawPhase;
    else if (rawPhase < minPhase) phase = minPhase + rubberband(rawPhase - minPhase, 1);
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
    const surface = pointerSurface;
    const gestureWidth = width();
    const duration = getDragDuration?.(surface);
    pointerSurface = undefined;
    const tapTarget = pointerTapTarget;
    pointerTapTarget = undefined;
    const useNativeTap = nativeTap;
    nativeTap = false;
    if (surface.hasPointerCapture?.(endedPointerId)) {
      try { surface.releasePointerCapture(endedPointerId); }
      catch { /* Capture may already have been released by the browser. */ }
    }
    if (cancelled) {
      pointerTapIndex = undefined;
      if (!discard) animateTo(0, 0, false, duration);
      return;
    }

    if (verticalDrag) {
      pointerTapIndex = undefined;
      const distance = pointerStartY - event.clientY;
      if (distance >= 48 && distance > Math.abs(event.clientX - pointerStartX) && Math.abs(phase) < .04) {
        finishAt(index);
        onSwipeUp(tapTarget);
      } else {
        animateTo(0, 0, false, duration);
      }
      return;
    }

    if (!pointerMoved && useNativeTap) {
      pointerTapIndex = undefined;
      animateTo(0, 0, false, duration);
      return;
    }

    if (!pointerMoved && Number.isInteger(pointerTapIndex) && pointerTapIndex !== index) {
      const step = Math.sign(pointerTapIndex - index);
      pointerTapIndex = undefined;
      animateTo(step, 0, false, duration);
      return;
    }

    if (!pointerMoved && onTap && event
      && Math.hypot(event.clientX - pointerStartX, event.clientY - pointerStartY) <= DRAG_THRESHOLD) {
      pointerTapIndex = undefined;
      animateTo(0, 0, false, duration);
      onTap(tapTarget);
      return;
    }

    const endX = Number.isFinite(event?.clientX) ? event.clientX : pointerLastX;
    const releaseTime = performance.now();
    if (Math.abs(endX - pointerLastX) > 0.5) {
      releaseVelocity = -(endX - pointerLastX) / Math.max(1, releaseTime - pointerLastTime) * 1000 / gestureWidth;
    } else if (releaseTime - pointerLastTime > 100) {
      releaseVelocity = 0;
    }
    pointerTapIndex = undefined;
    const clampedVelocity = clamp(releaseVelocity, -2.5, 2.5);
    const releasePosition = pointerStartPhase - (endX - pointerStartX) / gestureWidth;
    if (commitDistance !== undefined) {
      // A reverse gesture settles from its final position, even if the last movement was fast.
      const distance = Math.abs(releasePosition);
      const direction = distance >= commitDistance ? Math.sign(releasePosition) : 0;
      const target = direction && multiStep ? Math.round(releasePosition) || direction : direction;
      animateTo(target, clampedVelocity, false, duration);
      return;
    }
    // Catching a turning card and pulling it back to centre should not fling
    // the loop straight past the original card to its other neighbour.
    if (isLooping() && Math.abs(pointerStartPhase) > .12 && Math.abs(releasePosition) < .12) {
      animateTo(0, 0, false, duration);
      return;
    }
    const projected = reducedMotion.matches ? releasePosition : phase + clampedVelocity * 0.16;
    let direction = 0;
    const draggedFraction = Math.abs(endX - pointerStartX) / gestureWidth;
    if (draggedFraction > 0.22 || Math.abs(clampedVelocity) > 0.62) {
      direction = Math.sign(projected || -(endX - pointerStartX));
    } else if (Math.abs(projected) >= 0.5) {
      direction = Math.sign(projected);
    }
    const target = multiStep || isLooping() ? Math.round(projected) || direction : direction;
    animateTo(target, target ? clampedVelocity : 0, false, duration);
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
    if (!travelTo(direction)) return;
    event.preventDefault();
    moveBy(direction);
  }

  function handleWheel(event) {
    if (count() < 2 || event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 1) return;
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

  gestureSurfaces.forEach((surface) => {
    surface.addEventListener('pointerdown', beginPointer);
    surface.addEventListener('pointermove', movePointer);
    surface.addEventListener('pointerup', handlePointerEnd);
    surface.addEventListener('pointercancel', (event) => handlePointerEnd(event, true));
    surface.addEventListener('lostpointercapture', (event) => {
      if (event.target === surface) handlePointerEnd(event, true);
    });
    if (wheel) surface.addEventListener('wheel', handleWheel, { passive: false });
  });
  if (nativeTapSelector) {
    const cancelOutside = (event) => {
      if (nativeTap && pointerSurface && !pointerSurface.contains(event.target)) handlePointerEnd(event, true);
    };
    document.addEventListener('pointerup', cancelOutside);
    document.addEventListener('pointercancel', cancelOutside);
  }
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    if (glideTarget !== null) {
      const target = glideTarget;
      stopMotion();
      finishAt(target);
    } else if (pointerId !== null) {
      cancel();
    }
  });
  keyboardTarget?.addEventListener('keydown', handleKeyDown);

  return {
    getIndex: () => index,
    moveBy,
    moveTo,
    reset,
    cancel,
    repaint: paintCurrent,
  };
}
