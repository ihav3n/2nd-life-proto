import { WaveController } from 'distortion-waves';
import { successWaveOptions } from '../../shared/success-wave.js';

// The stage stays full-screen while the keyboard recedes. Draw light over
// the live orb without sampling the form or freezing the WebGL animation.
export function playSignupWave(stage, anchor) {
  const wave = new WaveController(stage, anchor);
  wave.update({
    ...successWaveOptions(),
    capture: false,
    onFinish: () => wave.destroy(),
  });
  // Use the library's bottom action origin, independent of the keyboard.
  wave.play();
  return () => wave.destroy();
}
