import { motionTime } from '../preview/preview-tuning.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

export function fadeIn(element, duration = 200) {
  if (!reducedMotion.matches) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: motionTime('fade', duration), easing: 'ease-out' });
}

// Keep the last painted pose while the live element leaves the layout immediately.
export function fadeAway(element, scene, duration = 190) {
  if (reducedMotion.matches || element.hidden || !element.getClientRects().length) return;
  const rect = element.getBoundingClientRect();
  const origin = scene.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  if (!width || !height) return;
  const copy = element.cloneNode(true);
  copy.removeAttribute('id');
  copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  Object.assign(copy.style, {
    position: 'absolute',
    inset: 'auto',
    left: `${rect.left + (rect.width - width) / 2 - origin.left}px`,
    top: `${rect.top + (rect.height - height) / 2 - origin.top}px`,
    width: `${width}px`,
    height: `${height}px`,
    margin: '0',
    transform: 'none',
    transformOrigin: 'center',
    scale: `${rect.width / width} ${rect.height / height}`,
    pointerEvents: 'none',
    zIndex: '4',
  });
  scene.append(copy);
  const fade = copy.animate([
    { opacity: getComputedStyle(element).opacity },
    { opacity: 0 },
  ], { duration: motionTime('fade', duration), easing: 'ease-out', fill: 'both' });
  fade.finished.then(() => copy.remove(), () => copy.remove());
  return () => {
    fade.cancel();
    copy.remove();
  };
}
