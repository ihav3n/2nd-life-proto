import { clamp, ease, mix } from './math.js';
import { cubicBezier } from '../../../shared/cubic-bezier.js';

const glide = cubicBezier(.32, 0, .24, 1);

export function duet(position, seconds, time, fullScale) {
  const closeup = ease(2, 3, position);
  const depth = clamp(position - 3) * (1 - ease(4, 4.85, position));
  const scale = mix(1, fullScale, ease(.06, 1, depth));
  const visibility = ease(1, 2, position) * (1 - ease(3, 3.78, position));
  const attack = ease(0, .48, seconds);
  const calm = glide(clamp((seconds - 1) / 2.8));
  return {
    visibility, closeup, depth, scale,
    tension: closeup * attack * (1 - calm),
    speaker: .5 - .5 * Math.cos(time * 1.45),
  };
}
