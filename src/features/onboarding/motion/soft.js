import { practiceMenuAppearance } from '../../../entity/mode-appearance.js';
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

// The Canvas fallback has no volume texture. Approximate the same travelling
// folds and two highlights in the local coordinates of each speech bubble.
function bubbleLight(x, y, depth, time) {
  const { sin, cos, exp } = Math;
  const thickness = Math.sqrt(depth * (2 - depth));
  const dx = sin(.54 * time), dy = cos(.47 * time);
  const u = .5 + .31 * (x + .27 * thickness * dx);
  const v = .5 - .31 * (y + .27 * thickness * dy);
  const fold = .5 + .5 * sin(11 * u - 8 * v + 1.7 * sin(8 * v + time * .66) + 1.6 * sin(7 * u - time * .55) + .46 * time);
  const mist = .5 + .5 * cos(10 * v + 4 * u + sin(8 * u + .69 * time) - .68 * time);
  const phase = .68 * time;
  const warmX = (u - .5) * 2.28 + .38 * cos(phase);
  const warmY = (v - .5) * 2.28 + .39 * sin(phase + .8) + .14 * sin(4 * warmX + phase);
  const coolX = (u - .5) * 2.28 - .39 * sin(phase + .4);
  const coolY = (v - .5) * 2.28 - .42 * cos(phase + .2);
  const flare = exp(-23 * warmX ** 2 - 58 * warmY ** 2);
  const glint = exp(-84 * (coolX ** 2 + coolY ** 2));
  const shade = .58 + .42 * thickness + .18 * (.37 * x + .93 * y);
  const shine = practiceMenuAppearance.settings.highlightBrightness / 100;
  return (.33 + .33 * fold + .31 * mist) * shade + thickness * shine * (.7 * flare + .44 * glint);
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
  return (pos, t, state, questionTime) => {
    const k = Math.floor(pos),
      u = pos - k;
    const start = max(0, 1 - pos);
    const dialog = ease(1, 2, pos),
      reply = ease(2, 3, pos);
    const { intro, mind, question, answer, firstDrop, secondDrop, introSky } = state.palettes;
    const [base, calm, highlight, shadow] = introSky;
    const blendPalette = (from, to, amount) => from.flatMap((color, i) =>
      color.map((channel, j) => mix(channel, to[i][j], amount)));
    const first = blendPalette(question, firstDrop, reply);
    const second = blendPalette(answer, secondDrop, reply);
    const opening = blendPalette(intro, mind, min(1, pos));
    const edit = mix(Number(state.palettes.introEdited), Number(state.palettes.mindEdited), min(1, pos));
    const shift = sin(u * Math.PI);
    const [ax, ay, bx, by] = conversation(questionTime);
    const blend = 0.085 + 0.21 * shift;
    const focused = dialog * (1 - ease(3, 4, pos));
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
        let d, side = 0, dropX = 0, dropY = 0, glowCenter = 0;
        if (pos < 1) d = mix(sample(fields[0], cx, py), sample(fields[1], cx, py), u);
        if (pos >= 1 && pos <= 2) {
          const leftField = sample(fields[2], cx - ax, py - ay);
          const rightField = sample(fields[3], cx - bx, py - by);
          side = ease(-blend, blend, rightField - leftField);
          d = max(leftField, rightField);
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
          }
          d = max(a, b) + 0.046 * join * max(0, 1 - abs(b - a) / 0.145) ** 2;
          if (pos > 4) d = mix(d, sample(fields[0], cx, py), ease(4, 5, pos));
          const width = mix(blend, .026 + .108 * join, reply);
          side = ease(-width, width, b - a);
          dropX = mix(lx, rx, side);
          dropY = mix(ly, ry, side);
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
        const feather = mix(.013 + .010 * start + .015 * shift + .006 * dialog, .018 + .012 * depth, reply);
        const soft = mix(feather, max(.028 * mix(.21, .171, reply), .75 / s), focused);
        const skin = ease(-soft, soft, d);
        const fade = skin + (1 - skin) * exp(-max(0, -d) * 19) * .16;
        const folds = .5 + .5 * sin(10 * cx + 3 * cos(cy * 7 + .81 * t) - t * .63);
        const temp = .5 + .5 * cos(cy * 11 - 8 * cx + 1.2 * sin(t * .95 + cx * 5));
        let tone = 0, tint = folds, glint = temp, shimmer = 0;
        if (dialog > 0 && d > -.2 && inside < 1) {
          const radius = mix(.218, .191, side);
          const lx = (cx - mix(.344 + ax, .678 + bx, side)) / mix(.241, .212, side);
          const ly = (py - mix(.332 + ay, .678 + by, side)) / radius;
          const X = mix(lx, dropX, reply), Y = mix(ly, dropY, reply);
          const dye = ease(.04, .96, swap * 1.66 - .32 + .23 * sin(3 * Y + X + .33 * t) - .28 * abs(X));
          tone = mix(side, 1 - side, dye * reply);
          const thickness = clamp(d / mix(radius, .171, reply));
          const lum = bubbleLight(X * (1 - 2 * side), -Y, thickness, t + 2.1 * side);
          tint = ease(.18, .74, lum);
          glint = ease(.73, 1.26, lum);
          shimmer = .55 * temp * (1 - folds);
        }
        const gap = glowCenter * (1 - .74 * fade);
        for (let channel = 0; channel < 3; channel++) {
          let color = channel === 0 ? 100 + 93 * folds + 53 * temp
            : channel === 1 ? 139 + 67 * folds + 24 * temp : 230 + 25 * temp;
          if (edit && dialog < 1) {
            const pigment = mix(opening[channel], opening[channel + 3], temp * .55);
            const body = mix(opening[channel + 9], pigment, .65 + .35 * folds);
            color = mix(color, mix(body, opening[channel + 6], .45 * folds + .15 * temp), edit);
          }
          if (dialog > 0) {
            const main = mix(first[channel], second[channel], tone);
            const sheen = mix(first[channel + 3], second[channel + 3], tone);
            const light = mix(first[channel + 6], second[channel + 6], tone);
            const dark = mix(first[channel + 9], second[channel + 9], tone);
            const bubble = mix(dark, mix(main, sheen, shimmer), tint);
            color = mix(color, mix(bubble, light, glint), dialog);
          }
          data[j + channel] = gap * [202, 183, 255][channel] + fade * color;
        }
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
