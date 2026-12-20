import { clamp, ease, mix } from './math.js';

export const exchangeDuration = 5.2;

export function duet(pos, seconds, time, fullScale) {
  // At rest only the light passes between the speakers. The swipe controls
  // both the union and the subsequent dive, so cancelling retraces the path.
  const call = ease(0, 1.35, seconds) * (1 - ease(1.35, 3.2, seconds));
  const reply = ease(1.8, 3.55, seconds) * (1 - ease(3.55, exchangeDuration, seconds));
  const merge = ease(3, 3.49, pos);
  const depth = clamp((pos - 3.38) / (4 - 3.38)) * (1 - ease(4, 4.85, pos));
  const scale = mix(1, fullScale, ease(.06, 1, depth));
  const zoom = ease(.1, .91, depth);
  const drift = time * .42;
  // The merged radius approximates the combined area of the two small drops.
  function drop(x, y, rx, ry) {
    return [
      mix(x, .5, merge),
      mix(y, .5, merge),
      mix(mix(rx, .25, merge), .57, zoom),
      mix(mix(ry, .255, merge), .59, zoom),
    ];
  }
  const left = drop(.263 + .009 * Math.sin(drift), .435 + .012 * Math.sin(drift - .8), .178, .184);
  const right = drop(.737 + .009 * Math.sin(drift - 1.2), .565 + .012 * Math.sin(drift - 2.1), .173, .176);
  return { left, right, light: [call, reply], merge, depth, scale };
}
