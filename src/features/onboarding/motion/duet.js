import { clamp, ease, mix } from './math.js';
import { cubicBezier } from '../../../shared/cubic-bezier.js';

const glide = cubicBezier(.32, 0, .24, 1);
const reach = (from, to, seconds) => glide(clamp((seconds - from) / (to - from)));

export function duet(position, seconds, time, fullScale) {
  const rehearsal = ease(2, 3, position);
  // A phrase builds, pauses, and makes room for the second voice.
  const call = reach(.18, 1.15, seconds) * (1 - reach(1.7, 2.65, seconds));
  const answer = reach(1.9, 3.2, seconds) * (1 - reach(3.7, 5.2, seconds));
  const exchange = reach(2.4, 4.2, seconds);
  const a = time * .67;
  const left = [
    mix(.317, .286, rehearsal) + .038 * call + .019 * exchange + .012 * Math.sin(a),
    mix(.357, .443, rehearsal) + .020 * call + .010 * exchange + .013 * Math.sin(a - .8),
    mix(.197, .173, rehearsal) + .018 * call, .121 + .013 * call,
  ];
  const right = [
    mix(.682, .714, rehearsal) - .038 * answer - .018 * exchange + .012 * Math.sin(a - 1.4),
    mix(.635, .562, rehearsal) - .023 * answer - .010 * exchange + .013 * Math.sin(a - 2.1),
    mix(.185, .165, rehearsal) + .017 * answer, .119 + .013 * answer,
  ];

  // The fifth card crosses the near surface into the existing blue space.
  const depth = clamp(position - 3) * (1 - ease(4, 4.85, position));
  const center = ease(3, 3.59, position);
  const scale = mix(1, fullScale, ease(.06, 1, depth));
  const zoom = ease(.1, .91, depth);
  left[0] = mix(left[0], .5, center);
  left[1] = mix(left[1], .5, center);
  left[2] = mix(left[2], .57, zoom);
  left[3] = mix(left[3], .59, zoom);
  right[0] += .46 * center;
  return { left, right, light: [call * (1 - center), answer * (1 - center)], depth, scale };
}
