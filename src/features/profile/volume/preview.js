import { profileAxes } from '../profile-chart.js';
import { drawRelief } from './relief.js';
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

  function draw(now) {
    if (now - last >= 32 || !last) {
      if (last) phase += Math.min(80, now - last) / 1000;
      last = now;
      const yaw = -.16 + .18 * Math.sin(phase * .43);
      const pitch = .68 + .055 * Math.sin(phase * .57);
      drawRelief(context, terrain, {
        w, h, cx: w / 2, cy: h * .43, scale: w * .48,
        c: Math.cos(yaw), s: Math.sin(yaw), tilt: Math.sin(pitch), lift: Math.cos(pitch),
        near: 0, zoom: 0,
      }, phase, 1, false);
    }
    if (!reduced.matches) frame = requestAnimationFrame(draw);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h || document.hidden) {
      terrain = undefined;
      return;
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
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
  };
}
