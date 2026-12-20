import { clamp, ease, mix } from './math.js';

export const exchangeDuration = 5.2;

export function duet(pos, seconds, time, fullScale) {
  // The speakers stay apart. A broad band of light rises in each in turn.
  const call = ease(0, 1.35, seconds) * (1 - ease(1.35, 3.2, seconds));
  const reply = ease(1.8, 3.55, seconds) * (1 - ease(3.55, exchangeDuration, seconds));
  const depth = clamp(pos - 3) * (1 - ease(4, 4.85, pos));
  const center = ease(3, 3.59, pos);
  const scale = mix(1, fullScale, ease(.06, 1, depth));
  const zoom = ease(.1, .91, depth);
  const drift = time * .42;
  const left = [
    mix(.263 + .009 * Math.sin(drift), .5, center),
    mix(.435 + .012 * Math.sin(drift - .8), .5, center),
    mix(.178, .57, zoom),
    mix(.184, .59, zoom),
  ];
  const right = [
    .737 + .009 * Math.sin(drift - 1.2) + .64 * center,
    .565 + .012 * Math.sin(drift - 2.1),
    .173, .176,
  ];
  return { left, right, light: [call, reply], depth, scale };
}
