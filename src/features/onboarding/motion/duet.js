import { clamp, ease, mix } from './math.js';

// Drive the whole first take, including its folds of light, from one playhead.
// The afterimages are samples of the exact same path, independent of frame rate.
function firstTake(seconds) {
  const rewind = clamp((seconds - 1.36) / 0.97);
  const t = Math.min(seconds, 1.05) * (1 - mix(rewind, ease(0, 1, rewind), 0.35));
  const wind = ease(0, 0.3, t),
    dart = ease(0.29, 0.63, t);
  const hit = ease(0.49, 0.61, t) * (1 - ease(0.61, 0.81, t));
  const bounce = 1 - (1 - clamp((t - 0.61) / 0.44)) ** 3;
  const push = 1 - (1 - clamp((t - 0.59) / 0.49)) ** 3;
  const stretch = Math.sin(Math.PI * dart);
  return {
    phase: t,
    hit,
    left: [
      0.263 - 0.046 * wind + 0.226 * dart - 0.157 * bounce,
      0.436 - 0.018 * wind + 0.084 * dart - 0.062 * bounce,
      0.176 + 0.032 * stretch - 0.038 * hit,
      0.184 - 0.028 * stretch + 0.041 * hit,
    ],
    right: [
      0.695 + 0.126 * push,
      0.553 + 0.087 * push,
      0.171 - 0.031 * hit - 0.019 * push,
      0.176 + 0.035 * hit - 0.014 * push,
    ],
  };
}

export function duet(pos, seconds, time, fullScale) {
  const take = firstTake(seconds);
  const { left, right, hit } = take;
  const trail = ease(1.36, 1.64, seconds) * (1 - ease(2.07, 2.39, seconds));
  const ghosts = [];
  for (let i = 1; i <= 5; i++) {
    const s = trail ? firstTake(seconds - 0.052 * i) : take;
    ghosts.push(s.left[0], s.left[1], s.right[0], s.right[1]);
  }
  const meet = ease(2.42, 3.42, seconds);
  const part = ease(4, 5.16, seconds);
  const join = ease(2.85, 3.47, seconds) * (1 - ease(4.03, 4.96, seconds));
  const swap = ease(3.18, 4.34, seconds);
  const phase = take.phase + Math.max(0, seconds - 2.33);
  left[0] += 0.105 * meet - 0.099 * part;
  left[1] += 0.068 * meet - 0.092 * part + 0.016 * part * Math.sin(phase * 1.35);
  right[0] -= 0.061 * meet - 0.102 * part;
  right[1] -= 0.058 * meet - 0.094 * part + 0.013 * part * Math.sin(phase * 1.35 + 0.8);

  // Move the lens onto the first speaker before crossing its surface.
  const depth = clamp(pos - 3) * (1 - ease(4, 4.85, pos));
  const center = ease(3, 3.59, pos);
  const scale = mix(1, fullScale, ease(0.06, 1, depth));
  const zoom = ease(0.1, 0.91, depth);
  left[0] = mix(left[0], 0.5, center);
  left[1] = mix(left[1], 0.5, center);
  left[2] = mix(left[2], 0.57, zoom);
  left[3] = mix(left[3], 0.59, zoom);
  right[0] += 0.46 * center;
  const fx = [
    hit * (1 - center),
    trail * (1 - center),
    join * (1 - center),
    mix(swap, 1, ease(3, 3.55, pos)),
  ];
  const local = time + (phase - seconds) * ease(2, 3, pos);
  return { left, right, ghosts, fx, depth, scale, local };
}
