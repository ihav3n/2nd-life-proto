import { motionTime } from '../../../preview/preview-tuning.js';
import { ease } from '../../onboarding/motion/math.js';
import { profileAxes } from '../profile-axes.js';
import { drawRelief } from './relief.js';
import { observeProfileSettings } from './observe-settings.js';
import { createTerrain } from './terrain.js';

// A sample relief for both invitations, independent of answers or saved scores.
const heights = [64, 84, 46, 32, 71, 39];
export const previewAxes = profileAxes.map(([key, name], i) => [key, name, heights[i]]);

export function mountPreview(canvas) {
  const context = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let terrain;
  let frame;
  let w, h;
  let last = 0;
  let phase = 0;
  const invitation = canvas.closest('#quiz-offer');
  let started;
  let duration;
  let settingsOpen = false;

  function draw(now) {
    if (now - last >= 32 || !last) {
      if (last) phase += Math.min(80, now - last) / 1000;
      last = now;
      const progress = started === undefined || reduced.matches ? 1 : (now - started) / duration;
      const trace = ease(0, .45, progress);
      const fill = ease(.51, 1, progress);
      const yaw = -.16 + .18 * Math.sin(phase * .43);
      const pitch = .68 + .055 * Math.sin(phase * .57);
      drawRelief(context, terrain, {
        w, h, cx: w / 2, cy: h * .43, scale: w * .48,
        c: Math.cos(yaw), s: Math.sin(yaw), tilt: Math.sin(pitch), lift: Math.cos(pitch),
        near: 0, zoom: 0, trace, fill,
      }, phase, 1, false);
    }
    if (!reduced.matches && !settingsOpen) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h || document.hidden) {
      if (!w || !h) started = undefined;
      terrain = undefined;
      return;
    }
    if (invitation && started === undefined) {
      // The card slides in after the last onboarding swipe. Start the line
      // when the chart's own entrance begins, including shortened swipes.
      const entrance = canvas.parentElement.getAnimations()[0];
      const delay = entrance?.effect.getTiming().delay ?? 0;
      started = performance.now() + delay;
      duration = motionTime('intro', 1560);
    }
    terrain ??= createTerrain(previewAxes, { transparent: true });
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(performance.now());
  }

  const observer = new ResizeObserver(sync);
  observer.observe(canvas);
  const stopWatchingSettings = observeProfileSettings(canvas, open => {
    settingsOpen = open;
    cancelAnimationFrame(frame);
    if (!open && terrain && !document.hidden && !reduced.matches) {
      last = 0;
      frame = requestAnimationFrame(draw);
    }
  });
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    stopWatchingSettings();
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
  };
}
