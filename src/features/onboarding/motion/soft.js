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

export function softRenderer(canvas, fields, maxResolution) {
  const c = canvas.getContext('2d');
  const s = Math.min(256, maxResolution);
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = s;
  const ctx = buffer.getContext('2d');
  const frame = ctx.createImageData(s, s),
    data = frame.data;
  const { sin, cos, min, max, exp } = Math;
  return (pos, t, state) => {
    if (state.visibility === 1) {
      c.drawImage(state.art, 0, 0, canvas.width, canvas.height);
      return;
    }
    const u = pos - Math.floor(pos);
    const start = max(0, 1 - pos);
    const sunrise = ease(4, 5, pos);
    const shift = sin(u * Math.PI) * (1 - ease(1, 2, pos));
    const { depth, scale } = state;
    const inside = ease(.17, .9, depth);
    const radius = mix(.035, .59, ease(3, 3.85, pos));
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
        if (pos > 3) d = radius - Math.sqrt((h - .5) ** 2 + (v - .5) ** 2);
        if (sunrise) d = mix(d, sample(fields[0], cx, py), sunrise);
        d += .021 * shift;
        const soft = .013 + .010 * start + .015 * shift + .012 * depth;
        const skin = ease(-soft, soft, d);
        const fade = skin + (1 - skin) * exp(-max(0, -d) * 25) * .17;
        const folds = .5 + .5 * sin(10 * cx + 3 * cos(cy * 7 + .81 * t) - t * .63);
        const temp = .5 + .5 * cos(cy * 11 - 8 * cx + 1.2 * sin(t * .95 + cx * 5));
        const red = 100 + 93 * folds + 53 * temp;
        const green = 139 + 67 * folds + 24 * temp;
        const blue = 230 + 25 * temp;
        data[j] = fade * red;
        data[j + 1] = fade * green;
        data[j + 2] = fade * blue;
        if (inside) {
          const lens = scale * (1.92 - 0.92 * depth);
          const X = (h - 0.5) * lens,
            Y = (v - 0.5) * lens;
          const glow = exp(-5 * (X * X + Y * Y));
          let energy = mix(.72, .985, glow);
          for (let i = 0; i < 4; i++) {
            const [C, S, radius] = layers[i];
            const L = C * Y - S * X + 0.12 * cos(3 * (C * X + S * Y) + t * 0.41 + i);
            const H = C * X + S * Y + 0.055 * sin(4.2 * L - t * 0.41 + i);
            const shell = Math.sqrt(0.6561 * H * H + 1.5376 * L * L) - radius;
            const strength = 0.28 + 0.72 * ease(-0.15, 0.4, H);
            const deep = 0.58 * exp(-34 * shell * shell) * strength;
            const light = 0.89 * exp(-144 * (shell + 0.09) ** 2) * strength;
            energy = mix(mix(energy, .19, deep), .98, light);
          }
          const brightness = mix(energy, .862, .86 * ease(.16, 1.12, Y)) ** 2;
          const calm = ease(.19, .81, Y);
          const amount = inside * ease(-.072, .081, d);
          data[j] = mix(data[j], mix(mix(5, 130, brightness), 79, calm), amount);
          data[j + 1] = mix(data[j + 1], mix(mix(82, 222, brightness), 171, calm), amount);
          data[j + 2] = mix(data[j + 2], mix(mix(143, 252, brightness), 219, calm), amount);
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
    if (state.art) {
      c.globalAlpha = state.visibility;
      c.drawImage(state.art, 0, 0, canvas.width, canvas.height);
      c.globalAlpha = 1;
    }
  };
}
