import { reflectionSky } from '../../../entity/reflection-interior.js';
import { size, conversation } from './shapes.js';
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
  const { sin, cos, abs, min, max, exp } = Math;
  const { base, shadow, highlight, calm } = reflectionSky;
  return (pos, t, state, questionTime) => {
    const k = Math.floor(pos),
      u = pos - k;
    const start = max(0, 1 - pos);
    const dialog = ease(1, 2, pos),
      reply = ease(2, 3, pos);
    const shift = sin(u * Math.PI);
    const [ax, ay, bx, by] = conversation(questionTime);
    const blend = 0.085 + 0.21 * shift;
    const exchange = dialog * (1 - reply);
    const { left, right, ghosts, fx, depth, scale } = state;
    const [hit, trail, join, swap] = fx;
    const inside = ease(0.17, 0.9, depth);
    const contour = (x, y, offset) => {
      const a = Math.atan2(y, x);
      return (
        0.171 *
        (1 -
          Math.sqrt(x * x + y * y) +
          0.08 * sin(3 * a + 0.82 * t + offset) +
          0.06 * cos(2 * a - 0.64 * t - offset))
      );
    };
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
        let d,
          lower = 0,
          side = 0,
          fade = 1,
          glowCenter = 0,
          front = 0,
          cold = 0,
          shine = 0;
        if (pos < 1) d = mix(sample(fields[0], cx, py), sample(fields[1], cx, py), u);
        if (pos >= 1 && pos <= 2) {
          const first = sample(fields[2], cx - ax, py - ay);
          const second = sample(fields[3], cx - bx, py - by);
          lower = ease(-blend, blend, second - first);
          d = max(first, second);
          if (pos < 2) d = mix(sample(fields[1], cx, py), d, u);
        }
        if (pos > 2) {
          const lx = (cx - left[0]) / left[2],
            ly = (py - left[1]) / left[3];
          const rx = (cx - right[0]) / right[2],
            ry = (py - right[1]) / right[3];
          let a = contour(lx, ly, 0.1),
            b = contour(rx, ry, 2.3);
          if (pos < 3) {
            a = mix(sample(fields[2], cx - ax, py - ay), a, reply);
            b = mix(sample(fields[3], cx - bx, py - by), b, reply);
            lower = ease(-blend, blend, b - a);
          }
          d = max(a, b) + 0.046 * join * max(0, 1 - abs(b - a) / 0.145) ** 2;
          if (pos > 4) d = mix(d, sample(fields[0], cx, py), ease(4, 5, pos));
          const sw = 0.026 + 0.108 * join;
          side = ease(-sw, sw, b - a);
          const X = mix(lx, rx, side),
            Y = mix(ly, ry, side);
          const dye = ease(
            0.04,
            0.96,
            swap * 1.66 - 0.32 + 0.23 * sin(3 * Y + X + 0.33 * t) - 0.28 * abs(X),
          );
          cold = mix(side, 1 - side, dye);
          front = 0.5 + 0.5 * sin(3.8 * X - 2.7 * Y + 1.55 * sin(3.1 * Y + 0.67 * t) + 0.55 * t);
          shine = clamp(
            0.42 * exp(-abs(d - 0.012) * 24) +
              0.56 *
                exp(-22 * (Math.sqrt((X + 0.38) ** 2 + Y * Y) - 0.94) ** 2) *
                ease(-0.35, 0.7, X - 0.52 * Y),
          );
          glowCenter =
            0.52 * hit * exp(-169 * (cx - 0.55) ** 2 - 25 * (py - 0.53) ** 2) +
            0.53 * join * exp(-81 * (cx - 0.5) ** 2 - 25 * (py - 0.5) ** 2);
          if (trail && d < 0.02) {
            for (let i = 0; i < 5; i++) {
              const A = Math.sqrt((cx - ghosts[4 * i]) ** 2 + (py - ghosts[4 * i + 1]) ** 2) - 0.17;
              const B = Math.sqrt((cx - ghosts[4 * i + 2]) ** 2 + (py - ghosts[4 * i + 3]) ** 2) - 0.158;
              glowCenter += trail * (0.16 - 0.028 * i) * (exp(-1900 * A * A) + exp(-1900 * B * B));
            }
          }
        }
        d += 0.031 * shift * (1 - reply);
        const soft = mix(
          0.013 + 0.010 * start + 0.015 * shift + 0.006 * dialog + 0.005 * exchange,
          0.018 + 0.012 * depth,
          reply,
        );
        const skin = ease(-soft, soft, d);
        fade *= skin + (1 - skin) * exp(-max(0, -d) * 19) * 0.16;
        const folds = 0.5 + 0.5 * sin(10 * cx + 3 * cos(cy * 7 + 0.81 * t) - t * 0.63);
        const temp = 0.5 + 0.5 * cos(cy * 11 - 8 * cx + 1.2 * sin(t * 0.95 + cx * 5));
        let red = mix(mix(89 + 129 * front, 35 + 33 * front, cold) + 33 * folds, 255 - 73 * cold, shine);
        let green = mix(40 + 61 * front + 35 * temp + 41 * cold, 211 + 23 * cold, shine);
        let blue = mix(85 + 126 * cold + 39 * temp, 196 + 59 * cold, shine);
        if (exchange > 0) {
          const lx =
            ((cx - mix(0.344 + ax, 0.678 + bx, lower)) / mix(0.241, 0.212, lower)) * (1 - 2 * lower);
          const ly = (py - mix(0.332 + ay, 0.678 + by, lower)) / mix(0.218, 0.191, lower);
          const facing = ease(-0.8, 0.85, lx - 0.5 * ly);
          const phase = 0.94 * t + 1.7 * lower;
          const veil = 0.5 + 0.5 * sin(3.1 * lx + 1.55 * ly + 1.4 * sin(phase + 2.3 * ly) + 0.69 * t);
          const arc = Math.sqrt(
            (lx + 0.34 + 0.14 * sin(phase)) ** 2 + (ly - 0.15 + 0.1 * cos(phase)) ** 2,
          );
          const glint = exp(-17 * (arc - 0.91) ** 2) * facing;
          const core = 0.1 + 0.9 * ease(0.002, 0.071, d);
          const lum = 0.26 + 0.3 * folds + 0.32 * veil + 0.18 * facing - 0.045;
          const tint = ease(0.14, 0.76, lum),
            highlight = ease(0.59, 1, lum);
          const light = mix(0.18 + 0.15 * facing, mix(highlight, 1, 0.46 * glint), core);
          const shade = core * (1 - tint);
          const edge = mix(0.72 + 0.19 * facing, 1, core);
          const r = mix(mix(249, 112, lower), mix(111, 42, lower), shade);
          const g = mix(mix(162, 199, lower), mix(65, 82, lower), shade);
          const b = mix(mix(148, 221, lower), mix(102, 134, lower), shade);
          red = mix(edge * mix(r, 255 - 23 * lower, light), red, reply);
          green = mix(edge * mix(g, 243 + 11 * lower, light), green, reply);
          blue = mix(edge * mix(b, 224 + 31 * lower, light), blue, reply);
        }
        const gap = glowCenter * (1 - 0.74 * fade);
        data[j] = gap * 202 + fade * mix(100 + 93 * folds + 53 * temp, red, dialog);
        data[j + 1] = gap * 183 + fade * mix(139 + 67 * folds + 24 * temp, green, dialog);
        data[j + 2] = gap * 255 + fade * mix(230 + 25 * temp, blue, dialog);
        if (inside) {
          const lens = scale * (1.92 - 0.92 * depth);
          const X = (h - 0.5) * lens,
            Y = (v - 0.5) * lens;
          const glow = exp(-5 * (X * X + Y * Y));
          let R = mix(base[0], highlight[0], glow);
          let G = mix(base[1], highlight[1], glow);
          let B = mix(base[2], highlight[2], glow);
          for (let i = 0; i < 4; i++) {
            const [C, S, radius] = layers[i];
            const L = C * Y - S * X + 0.12 * cos(3 * (C * X + S * Y) + t * 0.41 + i);
            const H = C * X + S * Y + 0.055 * sin(4.2 * L - t * 0.41 + i);
            const shell = Math.sqrt(0.6561 * H * H + 1.5376 * L * L) - radius;
            const strength = 0.28 + 0.72 * ease(-0.15, 0.4, H);
            const deep = 0.58 * exp(-34 * shell * shell) * strength;
            const light = 0.89 * exp(-144 * (shell + 0.09) ** 2) * strength;
            R = mix(mix(R, shadow[0], deep), highlight[0], light);
            G = mix(mix(G, shadow[1], deep), highlight[1], light);
            B = mix(mix(B, shadow[2], deep), highlight[2], light);
          }
          const fadeToBase = 0.86 * ease(0.16, 1.12, Y),
            amount = inside * ease(-0.072, 0.081, d);
          data[j] = mix(data[j], mix(R, calm[0], fadeToBase), amount);
          data[j + 1] = mix(data[j + 1], mix(G, calm[1], fadeToBase), amount);
          data[j + 2] = mix(data[j + 2], mix(B, calm[2], fadeToBase), amount);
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
