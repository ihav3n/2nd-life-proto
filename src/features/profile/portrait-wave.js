import { WaveController } from 'distortion-waves';
import { successWaveOptions } from '../../shared/success-wave.js';

// Float the last answer into the portrait. The controller owns the layers only
// during this handoff. The quiz reuses both panels on the next attempt.
export async function playPortraitWave(screen, questions, result, source) {
  const wave = new WaveController(screen, questions, result);
  try {
    await new Promise(resolve => {
      wave.update({ ...successWaveOptions(), onFinish: resolve });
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
