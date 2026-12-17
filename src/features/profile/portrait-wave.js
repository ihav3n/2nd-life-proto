import { WaveController } from 'distortion-waves';

// Start the live heading as the wave sweeps upward. The rim fades until 2.3s.
export const portraitRevealDelay = 1180;

// Float the last answer into the portrait. The controller owns the layers only
// during this handoff. The quiz reuses both panels on the next attempt.
export async function playPortraitWave(screen, questions, result, source) {
  const wave = new WaveController(screen, questions, result);
  try {
    await new Promise(resolve => {
      wave.update({
        type: 'vertical',
        prewarm: false,
        live: false,
        resolution: Math.min(devicePixelRatio, 1.25),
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
        onFinish: resolve,
      });
      wave.play({ source });
    });
  } finally {
    wave.destroy();
    for (const panel of [questions, result]) {
      panel.style.removeProperty('opacity');
      panel.style.removeProperty('pointer-events');
      panel.removeAttribute('aria-hidden');
      panel.inert = false;
    }
  }
}
