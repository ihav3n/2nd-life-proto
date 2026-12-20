import { mix } from './math.js';

// A single open contour. Successive sections fan out towards the temples.
const profile = new Path2D(
  'M -4 47 C 50 42 100 71 112 118 ' +
  'C 117 140 104 145 116 163 L 132 186 ' +
  'C 141 198 127 196 119 200 C 116 205 126 210 125 213 ' +
  'Q 125 216 117 218 Q 128 221 121 227 ' +
  'C 111 237 130 252 110 259 C 93 265 76 251 69 271 ' +
  'C 65 298 74 320 88 355',
);

function spectrum(ctx, start, end, colors) {
  const gradient = ctx.createLinearGradient(...start, ...end);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function portrait(cool, resolution) {
  const panel = document.createElement('canvas');
  panel.width = panel.height = resolution;
  const ctx = panel.getContext('2d');
  ctx.scale(resolution / 400, resolution / 400);
  ctx.strokeStyle = spectrum(ctx, [0, 40], [0, 336], cool
    ? ['#6b35ff00', '#6352ff', '#39ccff', '#afffff', '#497aff', '#7139ff00']
    : ['#6b35ff00', '#ab48ff', '#ff526e', '#ffca76', '#ff497c', '#9c3dff00']);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 36; i++) {
    const k = i / 35;
    ctx.save();
    ctx.translate(116 - 113 * k, 215);
    ctx.rotate(.48 * k);
    ctx.scale(1 + .42 * k, 1 + .26 * k);
    ctx.translate(-116, -215);
    ctx.globalAlpha = (.65 + .25 * Math.cos(11 * k)) * (1 - k) ** 1.55;
    ctx.lineWidth = i === 0 ? 1.65 : .8;
    ctx.stroke(profile);
    ctx.globalAlpha *= .075;
    ctx.lineWidth = 12;
    ctx.stroke(profile);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = spectrum(ctx, [10, 0], [100, 0], ['#0000', '#0009', '#000']);
  ctx.fillRect(0, 0, 400, 400);
  return panel;
}

function drawVoice(ctx, state, time) {
  const { closeup, speaker, tension } = state;
  const width = mix(126, 376, closeup);
  const height = mix(44, 131, closeup);
  const center = mix(218, 200, closeup);
  const start = 200 - width / 2;
  const color = spectrum(ctx, [start, 0], [start + width, 0], [
    '#ff925700', '#ff876c', '#ff6fbe', '#c4a0ff', '#6768ff', '#52ceff', '#94ffff00',
  ]);
  const hot = spectrum(ctx, [start, 0], [start + width, 0], [
    '#ff356600', '#ff4660', '#ffa354', '#ff3b56', '#ba39fb00',
  ]);
  const phase = 1.25 * time + 1.2;
  const frequency = mix(20, 10, closeup);
  const spread = mix(1.7, 4.5, closeup);
  const count = 40;
  const samples = Math.ceil(width / 2);
  const shape = [];
  for (let j = 0; j <= samples; j++) {
    const u = j / samples;
    const envelope = Math.sin(Math.PI * u) ** 1.1;
    const accent = Math.exp(-22 * (u - (.17 + .66 * speaker)) ** 2);
    const beat = mix(.45 + .62 * accent, .82 + .18 * accent, closeup);
    shape.push({
      x: start + u * width,
      amplitude: height * envelope * beat,
      phase: u * frequency - mix(6 * speaker, phase, closeup),
      fold: .79 + .21 * Math.cos(6 * u + phase),
      echo: 17 * u + phase,
      peak: 26 * u - 1.65 * phase,
    });
  }
  // One moving surface sampled as fine threads. Turning the voice changes
  // its frequency, the shape of the peaks and the light travelling across it.
  for (let i = 0; i <= count; i++) {
    const strand = i / count - .5;
    ctx.beginPath();
    for (const point of shape) {
      const soft = Math.sin(point.phase + spread * strand) * point.fold
        + .2 * Math.sin(point.echo + 6 * strand);
      const sharp = tension
        ? Math.sin(point.peak + strand * 2.8) ** 3 * (.87 + .26 * strand)
        : 0;
      const y = center + point.amplitude * mix(soft, sharp, tension);
      ctx.lineTo(point.x, y);
    }
    const density = mix(.36, 1, closeup);
    ctx.lineWidth = .85;
    ctx.strokeStyle = color;
    ctx.globalAlpha = density * (.54 + .23 * Math.cos(6.28 * strand)) * (1 - tension);
    ctx.stroke();
    if (tension > 0) {
      ctx.strokeStyle = hot;
      ctx.globalAlpha = .32 * tension;
      ctx.stroke();
    }
    if (i % 4 === 0) {
      ctx.globalAlpha = .08 * density * (1 - .5 * tension);
      ctx.lineWidth = 8;
      ctx.stroke();
    }
  }
}

export function createVoices(resolution) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = resolution;
  // This buffer is read back on every frame for the WebGL texture upload.
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const panels = [portrait(false, resolution), portrait(true, resolution)];
  ctx.scale(resolution / 400, resolution / 400);
  return (state, time) => {
    ctx.clearRect(0, 0, 400, 400);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (state.closeup < 1) {
      panels.forEach((panel, side) => {
        const strength = side === 0 ? 1 - state.speaker : state.speaker;
        ctx.save();
        ctx.globalAlpha = (1 - state.closeup) * (.68 + .32 * strength);
        if (side) {
          ctx.translate(400, 0);
          ctx.scale(-1, 1);
        }
        ctx.translate(-5 + 3 * strength - 115 * state.closeup, 0);
        ctx.drawImage(panel, 0, 0, 400, 400);
        ctx.restore();
      });
    }
    drawVoice(ctx, state, time);
    ctx.restore();
    return canvas;
  };
}
