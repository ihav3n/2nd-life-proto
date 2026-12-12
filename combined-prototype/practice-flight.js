import { toCameraSpace } from './onboarding-camera.js';

const duration = 1350;
const mix = (from, to, amount) => from + (to - from) * amount;

function smooth(start, end, value) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t ** 3 * (t * (6 * t - 15) + 10);
}

function createRoute(initial, perspective) {
  return (progress) => {
    // Pull in toward the particle field, pass the card and follow the turn into the case.
    const side = -perspective * .50 * smooth(0, .86, progress);
    const forward = perspective * 1.48 * smooth(.08, 1, progress);
    const yaw = initial.yaw + .29 * smooth(.02, .66, progress);
    return {
      x: initial.x + side * initial.cos - forward * initial.sin,
      y: initial.y - perspective * .064 * smooth(.10, .90, progress),
      z: initial.z - side * initial.sin - forward * initial.cos,
      depth: Math.max(perspective * .19, initial.depth - forward),
      yaw,
      sin: Math.sin(yaw),
      cos: Math.cos(yaw),
    };
  };
}

export function playPracticeFlight({ presence, origin, perspective, initial, onFrame, onLand }) {
  if (!presence) return null;
  const rect = presence.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const originalTransform = presence.style.transform;
  const originalOpacity = presence.style.opacity;
  const destination = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  const route = createRoute(initial.camera, perspective);
  const landing = route(1);
  const landingDepth = 1.16 * perspective;
  const x = (destination.x - origin.x) * landingDepth / perspective;
  const y = (destination.y - origin.y) * landingDepth / perspective;
  // Put the real case subject in world space so it lands at its existing layout position.
  const subject = {
    x: landing.x + x * landing.cos - landingDepth * landing.sin,
    y: landing.y + y,
    z: landing.z - x * landing.sin - landingDepth * landing.cos,
  };
  let frame = 0;

  function finishWhenHidden() {
    if (document.hidden) onLand();
  }

  function cleanup() {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', finishWhenHidden);
    presence.style.transform = originalTransform;
    presence.style.opacity = originalOpacity;
  }

  function render(progress) {
    const camera = route(progress);
    const shift = initial.verticalShift * (1 - smooth(0, .78, progress));
    const target = toCameraSpace(subject, camera);
    const scale = perspective / target.depth;
    const dx = origin.x + target.x * scale - destination.x;
    const dy = origin.y + (target.y + shift) * scale - destination.y;
    presence.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(${landingDepth / target.depth})`;
    presence.style.opacity = String(smooth(.025, .62, progress));

    const light = mix(initial.camera.sharedSpace, .83, smooth(0, .40, progress));
    const visibility = 1 - smooth(.58, .99, progress);
    const targetDepth = mix(initial.targetDepth, target.depth, smooth(.13, .56, progress));
    onFrame(camera, { progress, shift, light, visibility, targetDepth });
  }

  try { render(0); } catch {
    cleanup();
    return null;
  }

  const started = performance.now();
  const tick = (now) => {
    const progress = Math.min(1, (now - started) / duration);
    try { render(progress); } catch { onLand(); return; }
    if (progress < 1) frame = requestAnimationFrame(tick);
    else onLand();
  };
  document.addEventListener('visibilitychange', finishWhenHidden);
  frame = requestAnimationFrame(tick);
  return { cleanup, duration };
}
