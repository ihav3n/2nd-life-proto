import { WaveController } from 'distortion-waves';

// The stage stays full-screen while the keyboard recedes. Draw light over
// the live orb without sampling the form or freezing the WebGL animation.
export function playSignupWave(stage, anchor) {
  const wave = new WaveController(stage, anchor);
  wave.update({
    type: 'center',
    capture: false,
    prewarm: false,
    resolution: Math.min(devicePixelRatio, 1.25),
    palette: {
      colors: [[57, 128, 235], [42, 187, 211], [54, 208, 167], [172, 245, 206]],
      ahead: [90, 160, 238],
      behind: [92, 232, 177],
    },
    waveStyle: {
      anticipation: .24, travel: 1.8, rimFade: 1.5, linger: 0,
      hairlineOpacity: .18, hairlineLinger: .08, hairlineFade: 1.4,
      particleCount: 12, particleLife: 1.5, rimStrength: .35, strength: .64,
    },
    onFinish: () => wave.destroy(),
  });
  wave.play({ source: { x: stage.clientWidth / 2 - 16, y: stage.clientHeight / 4 - 16, w: 32, h: 32 } });
  return () => wave.destroy();
}
