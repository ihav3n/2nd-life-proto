// Start the live content during the upward sweep. The rim fades until 2.3s.
export const successRevealDelay = 1180;
const bufferDpr = Number(import.meta.env.VITE_MAX_BUFFER_DPR);
export let WaveController;
let preload;

export function preloadSuccessWave() {
  preload ??= import('distortion-waves').then(module => {
    WaveController = module.WaveController;
  }, () => {
    // The local fade is still available if the optional effect fails to load.
    preload = undefined;
  });
}

export function successWaveOptions() {
  return {
    type: 'vertical',
    prewarm: false,
    live: false,
    resolution: Math.min(devicePixelRatio, bufferDpr > 0 ? bufferDpr : 1.25, 1.25),
    palette: {
      colors: [[74, 114, 232], [168, 136, 231], [255, 111, 104], [255, 186, 93]],
      ahead: [255, 189, 126],
      behind: [111, 139, 234],
    },
    waveStyle: {
      anticipation: .24, travel: 2.48, linger: 0, rimFade: 2.06,
      easeX1: .28, easeY1: .55, easeX2: .36, easeY2: 1,
      hairlineLinger: .08, hairlineFade: 1.72, hairlineOpacity: .32,
      particleCount: 24, particleLife: 1.8, strength: .78,
      pull: 12, inhale: 27, rimStrength: .58, aberration: .28,
    },
  };
}
