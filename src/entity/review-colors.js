import { nuanceEmotions } from './emotion-map.js';
import { deriveFeelingAppearance } from './emotion-appearance.js';

export const reviewColorStepMs = 5200;
const stops = ['Shy', 'Elated', 'Hopeful', 'Serene', 'Awed'].map(id =>
  nuanceEmotions.find(emotion => emotion.id === id).nuance);

// Only the pigments change. Keep the dialogue's clock, posture and reactions paused.
function reviewColorFrame(elapsed) {
  const position = elapsed / reviewColorStepMs;
  const step = Math.floor(position);
  const from = stops[step % stops.length];
  const to = stops[(step + 1) % stops.length];
  const t = position - step;
  const weight = t * t * (3 - 2 * t);
  return {
    touch: [0, 0, 100, 0], audio: [0, 0, 0, 0, 0, 0], life: [0, 0, 0, 0],
    behavior: [elapsed / 1000, 0, 0, 0], expressionStrength: [1, 0],
    nuance: from.map((value, i) => value + (to[i] - value) * weight),
  };
}

export function createReviewColors() {
  let start;
  return {
    sample(now) {
      start ??= now;
      return reviewColorFrame(now - start);
    },
    sampleReduced: () => reviewColorFrame(0),
  };
}

export function animateReviewFallback(material) {
  const frames = [...stops, stops[0]].map(nuance => {
    const { low, high } = deriveFeelingAppearance([], [], nuance);
    return {
      color: `oklab(72% ${(low[0] + high[0]) / 2} ${(low[1] + high[1]) / 2})`,
      easing: 'ease-in-out',
    };
  });
  const animation = material.animate(frames, {
    id: 'review-colors',
    duration: stops.length * reviewColorStepMs,
    iterations: Infinity,
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const update = () => {
    if (reduced.matches) {
      animation.pause();
      animation.currentTime = 0;
    } else animation.play();
  };
  update();
  reduced.addEventListener('change', update);
  return () => {
    reduced.removeEventListener('change', update);
    animation.cancel();
  };
}
