export function revealSpaceElements(elements, { delay = 0, duration = 320, stagger = 55, distance = 8 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  return [...elements].filter((element) => element?.getClientRects().length).map((element, index) => (
    element.animate([
      { opacity: 0, translate: `0 ${distance}px` },
      { opacity: getComputedStyle(element).opacity, translate: 'none' },
    ], { delay: delay + index * stagger, duration, easing: 'cubic-bezier(.22,.85,.25,1)', fill: 'backwards' })
  ));
}

export function playModeTravel({ material, from, to, targetOpacity, sourceOpacity, destinationArt, immersion, heatmap, onFinish }) {
  const bounds = to.getBoundingClientRect();
  if (!from.width || !bounds.width || !material?.animate) return null;
  const viewScale = bounds.width / to.offsetWidth;
  const x = (from.left + from.width / 2 - (bounds.left + bounds.width / 2)) / viewScale;
  const y = (from.top + from.height / 2 - (bounds.top + bounds.height / 2)) / viewScale;
  const scale = from.width / bounds.width;
  const duration = immersion ? 540 : 460;
  const easing = immersion ? 'cubic-bezier(.16,.76,.32,1)'
    : getComputedStyle(to).getPropertyValue('--dialogue-ease').trim();
  const movement = material.animate([
    { transform: `translate(${x}px, ${y}px) scale(${scale})` },
    { transform: 'none' },
  ], { duration, easing, fill: 'both' });

  const opacity = to.animate([
    { opacity: sourceOpacity }, { opacity: targetOpacity },
  ], { duration, easing, fill: 'both' });
  const animations = [movement, opacity];
  if (destinationArt) {
    const delay = duration * (heatmap ? .36 : .50);
    const handoff = { delay, duration: duration - delay, easing, fill: 'both' };
    animations.push(
      material.animate([{ opacity: 1 }, { opacity: 0 }], handoff),
      destinationArt.animate([{ opacity: 0 }, { opacity: 1 }], handoff),
    );
  }

  function cancel() {
    animations.forEach((animation) => animation.cancel());
  }
  movement.finished.then(() => {
    onFinish();
    cancel();
  }, () => {});
  return { cancel };
}
