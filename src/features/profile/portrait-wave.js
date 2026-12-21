import { heatColor } from './volume/heat-field.js';
import { WaveController, successWaveOptions } from '../../shared/success-wave.js';

// The quiz and the live surface share one clock. The lens clears before
// the camera lands, so the last part of the flight needs no WebGL overlay.
export const sweepDuration = 1280;

export async function prepareWave(stage, question, portrait, origin) {
  const source = { x: stage.clientWidth/2-18, y: stage.clientHeight*origin-18, w: 36, h: 36 };
  const base = successWaveOptions();
  const options = {
    ...base, type: 'center', source,
    palette: {
      colors: [.25,.5,.72,.89].map(heatColor),
      ahead: heatColor(.8), behind: heatColor(.45),
    },
    waveStyle: {
      ...base.waveStyle,
      anticipation: .2, travel: 3.3, easeX1: .29, easeY1: .46, easeX2: .42, easeY2: 1,
      rimFade: 2.15, hairlineFade: 1.92, hairlineOpacity: .18, rimStrength: .19, strength: .5,
      pull: 7, inhale: 16, aberration: .025, particleCount: 10, particleLife: 1.65,
    },
  };
  const wave = WaveController ? new WaveController(stage, question, portrait) : null;
  let lens = false;
  try {
    if (wave) {
      wave.update(options);
      await wave.prepare();
      const { webgl, content, revealed } = wave.debug;
      lens = webgl && content.ready && revealed.ready;
    }
  } catch {
    // A failed snapshot must not block the last answer. Use the mask below.
  }
  if (!lens) releaseLens();

  function draw(time) {
    const progress = time / sweepDuration;
    if (lens) {
      wave.update({ ...options, scrub: progress });
      return;
    }
    // Keep the same outward travel if the lens or its snapshots are unavailable.
    const t = Math.min(1, Math.max(0,(progress-.04)/.72));
    const edge = (1-(1-t)**2)*138-24;
    question.style.maskImage = `radial-gradient(circle farthest-corner at 50% ${origin*100}%, transparent ${edge}%, black ${edge+23}%)`;
  }
  function releaseLens() {
    wave?.destroy();
    portrait.style.opacity = '';
    portrait.style.pointerEvents = '';
    portrait.removeAttribute('aria-hidden');
  }
  return { draw, destroy() { if (lens) releaseLens(); } };
}
