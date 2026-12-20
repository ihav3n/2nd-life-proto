import { size } from './shapes.js';
import { clamp, ease, mix } from './math.js';

// Match the GPU's linearly filtered distance fields in the Canvas renderer.
function sample(field, u, v) {
  const x = clamp(u * size - 0.5, 0, size - 1.001),
    y = clamp(v * size - 0.5, 0, size - 1.001);
  const ix = x | 0,
    iy = y | 0,
    i = ix + iy * size;
  return mix(
    mix(field[i], field[i + 1], x - ix),
    mix(field[i + size], field[i + size + 1], x - ix),
    y - iy,
  );
}

const palettes = [
  [[64, 56, 84], [176, 153, 186], [255, 235, 224]],
  [[36, 64, 107], [130, 166, 209], [224, 245, 255]],
];

function sampleVoice(x, y, voice, t, out) {
  const { body, c, s, sign, side, accent, palette } = voice;
  const dx = x - body[0], dy = y - body[1];
  const u = (c * dx - s * dy) / body[2];
  const v = ((s * dx + c * dy) / body[3] - sign * (.20 * u * u - .10)) * (1 + sign * .24 * u);
  const a = Math.atan2(v, u);
  out.distance = .14 * (1 - Math.sqrt(u * u + v * v) + .039 * Math.cos(3 * a));
  if (out.distance < -.15) {
    out.rgb.fill(0);
    return;
  }
  const wave = .5 + .5 * Math.sin(2.9 * u - 2.1 * v + Math.sin(v * 3.6 + t * .72) + t * .48 + side);
  const fold = v + .21 * Math.sin(2.85 * u + t * .59 + side * 2) + .19;
  const glint = Math.exp(-12 * fold * fold - 1.5 * (u + .13) ** 2);
  const glow = Math.exp(-3 * ((u + .35 - .7 * accent) ** 2 + (v - .27) ** 2));
  const strength = (.36 + .38 * accent) * glint + (.30 + .16 * accent) * glow;
  for (let channel = 0; channel < 3; channel++) {
    out.rgb[channel] = mix(mix(palette[0][channel], palette[1][channel], .25 + .69 * wave), palette[2][channel], strength);
  }
}

export function softRenderer(canvas, fields, maxResolution) {
  const c = canvas.getContext('2d');
  const s = Math.min(256, maxResolution);
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = s;
  const ctx = buffer.getContext('2d');
  const frame = ctx.createImageData(s, s),
    data = frame.data;
  const { sin, cos, min, max, exp } = Math;
  const leftSample = { distance: 0, rgb: [0, 0, 0] };
  const rightSample = { distance: 0, rgb: [0, 0, 0] };
  return (pos, t, state) => {
    const u = pos - Math.floor(pos);
    const start = max(0, 1 - pos);
    const dialog = ease(1, 2, pos);
    const rehearsal = ease(2, 3, pos);
    const sunrise = ease(4, 5, pos);
    const voices = dialog * (1 - sunrise);
    const shift = sin(u * Math.PI);
    const { left, right, light, depth, scale } = state;
    const inside = ease(.17, .9, depth);
    const [leftVoice, rightVoice] = [left, right].map((body, side) => {
      const tilt = side === 0 ? mix(-.38, -.17, rehearsal) : mix(.33, .10, rehearsal);
      const angle = tilt + .11 * sin(t * .62 + 2 * side);
      return { body, c: cos(angle), s: sin(angle), sign: 1 - 2 * side, side, accent: light[side], palette: palettes[side] };
    });
    const layers = Array.from({ length: 4 }, (_, i) => {
      const angle = i * 1.93 + 0.32 * sin(t * 0.25 + i);
      return [cos(angle), sin(angle), 0.27 + 0.092 * i + 0.067 * sin(t * 0.41 + i)];
    });
    for (let y = 0, j = 0; y < s; y++) {
      const v = (y + 0.5) / s;
      const cy = v + sin(t * 0.8 + v * 6) * 0.009;
      const dx = sin(v * 11 + t) * (0.004 + 0.017 * start);
      for (let x = 0; x < s; x++, j += 4) {
        const h = (x + 0.5) / s,
          cx = h + dx,
          py = cy + 0.01 * cos(h * 10 + t);
        let d = pos < 1 ? mix(sample(fields[0], cx, py), sample(fields[1], cx, py), u) : sample(fields[1], cx, py);
        let side = 0;
        if (voices) {
          sampleVoice(cx, py, leftVoice, t, leftSample);
          sampleVoice(cx, py, rightVoice, t, rightSample);
          d = mix(d, max(leftSample.distance, rightSample.distance), dialog);
          side = ease(-.044, .044, rightSample.distance - leftSample.distance);
        }
        if (sunrise) d = mix(d, sample(fields[0], cx, py), sunrise);
        d += .021 * shift * (1 - voices);
        const soft = mix(.013 + .010 * start + .015 * shift, .011 + .012 * depth, voices);
        const skin = ease(-soft, soft, d);
        const fade = skin + (1 - skin) * exp(-max(0, -d) * 25) * .17;
        const folds = .5 + .5 * sin(10 * cx + 3 * cos(cy * 7 + .81 * t) - t * .63);
        const temp = .5 + .5 * cos(cy * 11 - 8 * cx + 1.2 * sin(t * .95 + cx * 5));
        const red = 100 + 93 * folds + 53 * temp;
        const green = 139 + 67 * folds + 24 * temp;
        const blue = 230 + 25 * temp;
        data[j] = fade * mix(red, mix(leftSample.rgb[0], rightSample.rgb[0], side), voices);
        data[j + 1] = fade * mix(green, mix(leftSample.rgb[1], rightSample.rgb[1], side), voices);
        data[j + 2] = fade * mix(blue, mix(leftSample.rgb[2], rightSample.rgb[2], side), voices);
        if (inside) {
          const lens = scale * (1.92 - 0.92 * depth);
          const X = (h - 0.5) * lens,
            Y = (v - 0.5) * lens;
          const glow = exp(-5 * (X * X + Y * Y));
          let R = 184 + 67 * glow,
            G = 227 + 28 * glow;
          for (let i = 0; i < 4; i++) {
            const [C, S, radius] = layers[i];
            const L = C * Y - S * X + 0.12 * cos(3 * (C * X + S * Y) + t * 0.41 + i);
            const H = C * X + S * Y + 0.055 * sin(4.2 * L - t * 0.41 + i);
            const shell = Math.sqrt(0.6561 * H * H + 1.5376 * L * L) - radius;
            const strength = 0.28 + 0.72 * ease(-0.15, 0.4, H);
            const deep = 0.58 * exp(-34 * shell * shell) * strength;
            const light = 0.89 * exp(-144 * (shell + 0.09) ** 2) * strength;
            R = mix(mix(R, 49, deep), 250, light);
            G = mix(mix(G, 161, deep), 255, light);
          }
          const calm = 0.86 * ease(0.16, 1.12, Y),
            amount = inside * ease(-0.072, 0.081, d);
          data[j] = mix(data[j], mix(R, 220, calm), amount);
          data[j + 1] = mix(data[j + 1], mix(G, 239, calm), amount);
          data[j + 2] = mix(data[j + 2], 250, amount);
        }
        if (pos > 2) {
          const edge = ease(0, 0.05 + 0.045 * depth, min(h, 1 - h, v, 1 - v));
          data[j] *= edge;
          data[j + 1] *= edge;
          data[j + 2] *= edge;
        }
        data[j + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
    c.drawImage(buffer, 0, 0, canvas.width, canvas.height);
  };
}
