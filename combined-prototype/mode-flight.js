export function revealSpaceElements(elements, { delay = 0, duration = 320, stagger = 55 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  return [...elements].filter((element) => element?.getClientRects().length).map((element, index) => (
    element.animate([
      { opacity: 0, translate: '0 8px' },
      { opacity: getComputedStyle(element).opacity, translate: 'none' },
    ], { delay: delay + index * stagger, duration, easing: 'cubic-bezier(.22,.85,.25,1)', fill: 'backwards' })
  ));
}

function smoothRange(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function playModeFlight({ shell, art, target, enteringPractice, onLand, onCancel }) {
  if (!art?.animate) return null;
  const bounds = art.getBoundingClientRect();
  if (!bounds.width) return null;

  const styles = getComputedStyle(shell);
  const stage = art.closest('.mode-slides');
  const perspective = Number.parseFloat(getComputedStyle(stage).perspective);
  const easing = styles.getPropertyValue('--dialogue-ease').trim();
  const travelEase = styles.getPropertyValue('--space-flight-ease').trim();
  const original = getComputedStyle(art).transform;
  const shellBounds = shell.getBoundingClientRect();
  const originY = shellBounds.top + shellBounds.height * .44;
  const centerY = bounds.top + bounds.height / 2;
  const duration = enteringPractice ? 1650 : 1140;
  const animations = [];

  function animate(element, frames, timing) {
    const animation = element.animate(frames, { fill: 'both', ...timing });
    animations.push(animation);
    return animation;
  }
  function pose(offset, { y = 0, z = 0, yaw = 0, roll = 0, sx = 1, sy = sx, blur = 0 } = {}) {
    return {
      offset,
      transform: `translate3d(0, ${y}px, ${z}px) ${original} rotateY(${yaw}deg) rotate(${roll}deg) scale(${sx}, ${sy})`,
      filter: `blur(${blur}px)`,
      easing: travelEase,
    };
  }

  let layer;
  let frames;
  if (enteringPractice) {
    const glow = target.querySelector('.practice-glow');
    const landing = glow.getBoundingClientRect();
    const lift = landing.top + landing.height / 2 - centerY;
    const relativeY = centerY - originY;
    const sx = landing.width / bounds.width;
    const sy = landing.height / bounds.height;
    frames = Array.from({ length: 25 }, (_, sample) => {
      const t = sample / 24;
      const rise = smoothRange(.12, 1, t);
      const handoff = smoothRange(.76, .97, t);
      const depth = Math.sin(Math.PI * t) ** 2;
      const z = .46 * perspective * depth;
      // Keep the climb continuous in screen space as the perspective widens.
      const y = (relativeY + lift * rise) * (1 - z / perspective) - relativeY;
      return {
        ...pose(t, {
          y, z, yaw: -8 * depth, roll: 4 * depth, blur: 3 * depth,
          sx: 1 + (sx - 1) * rise, sy: 1 + (sy - 1) * rise,
        }),
        easing: 'linear',
        opacity: 1 - handoff,
      };
    });
    animate(glow, frames.map(({ offset, opacity }) => ({ offset, opacity: 1 - opacity })), { duration });
  } else {
    const field = target.querySelector('.reflection-field');
    if (!field) return null;
    layer = field.cloneNode(true);
    layer.classList.add('mode-flight-field');
    shell.append(layer);
    const focalShift = originY - centerY;
    frames = [
      pose(0),
      pose(.24, { z: -.055 * perspective, yaw: 7, roll: -4 }),
      pose(.57, { y: focalShift * .7, z: .49 * perspective, yaw: 3, roll: 1, blur: 1 }),
      pose(.83, { y: focalShift, z: .76 * perspective, roll: 5, blur: 5 }),
      pose(1, { y: focalShift, z: .81 * perspective, roll: 9, blur: 8 }),
    ];
    animate(layer, [
      { opacity: 0, transform: 'scale(1.13)' },
      { offset: .51, opacity: 0, easing: travelEase },
      { offset: .74, opacity: .42, easing },
      { opacity: 1, transform: 'none' },
    ], { duration });
  }

  shell.inert = true;
  const flight = animate(art, frames, { duration });
  for (const element of shell.querySelectorAll('.mode-copy, .mode-enter, .mode-slide[aria-hidden=true] .mode-art')) {
    animate(element, [
      { opacity: getComputedStyle(element).opacity },
      { opacity: 0 },
    ], { duration: 320, easing });
  }
  const tabs = shell.querySelector('.space-tabs');
  if (enteringPractice) animate(tabs, [
    { opacity: 1 },
    { offset: .24, opacity: 0 },
    { offset: .75, opacity: 0, easing },
    { opacity: 1 },
  ], { duration });
  else animate(tabs, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing });

  const selectors = enteringPractice ? ['.home-categories', '.case-carousel']
    : ['.reflection-header', '.reflection-transcript', '.reflection-actions', '.reflection-composer'];
  selectors.forEach((selector, index) => {
    const element = target.querySelector(selector);
    const arrival = (enteringPractice ? .72 : .68) + index * .05;
    animate(element, [
      { opacity: 0, translate: enteringPractice ? '0 16px' : '0 7px' },
      { opacity: 1, translate: 'none' },
    ], { delay: duration * arrival, duration: duration * (1 - arrival), easing });
  });

  function cleanup() {
    animations.forEach((animation) => animation.cancel());
    layer?.remove();
    shell.inert = false;
  }

  flight.finished.then(() => {
    cleanup();
    onLand();
  }, () => {});

  return {
    cancel() {
      cleanup();
      onCancel();
    },
  };
}
