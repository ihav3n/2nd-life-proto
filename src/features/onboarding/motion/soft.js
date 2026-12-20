import { size, conversation, speechOutlines } from './shapes.js';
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

function bubbleLight(x, y, t) {
  const fold = Math.sin(2.6 * y + 1.1 * Math.sin(2.1 * x + t * .56) + t * .65);
  const veil = Math.cos(1.7 * x - 1.8 * y + .47 * t);
  return .55 + .25 * fold + .20 * veil;
}

export function softRenderer(canvas, fields, maxResolution) {
  const c = canvas.getContext('2d');
  const s = Math.min(256, maxResolution);
  const outlines = speechOutlines();
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = s;
  const ctx = buffer.getContext('2d');
  const frame = ctx.createImageData(s, s),
    data = frame.data;
  const { sin, cos, min, max, exp } = Math;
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
    const blend = mix(.085, .04, reply);
    const speech = dialog * (1 - reply);
    const warp = 1 - speech;
    const focused = dialog * (1 - ease(3, 4, pos));
    const { left, right, light, merge, depth, scale } = state;
    const colorMix = ease(0, .55, merge);
    const inside = ease(0.17, 0.9, depth);
    const contour = (x, y, offset) => {
      const a = Math.atan2(y, x);
      return (
        0.171 *
        (1 -
          Math.sqrt(x * x + y * y) +
          .052 * sin(3 * a + .39 * t + offset) +
          .043 * cos(2 * a - .78 * (.39 * t + offset)) +
          .018 * sin(5 * a - .66 * (.39 * t + offset)))
      );
    };
    const layers = Array.from({ length: 4 }, (_, i) => {
      const angle = i * 1.93 + 0.32 * sin(t * 0.25 + i);
      return [cos(angle), sin(angle), 0.27 + 0.092 * i + 0.067 * sin(t * 0.41 + i)];
    });
    for (let y = 0, j = 0; y < s; y++) {
      const v = (y + 0.5) / s;
      const cy = v + sin(t * 0.8 + v * 6) * 0.009 * warp;
      const dx = sin(v * 11 + t) * (0.004 + 0.017 * start) * warp;
      for (let x = 0; x < s; x++, j += 4) {
        const h = (x + 0.5) / s,
          cx = h + dx,
          py = cy + 0.01 * cos(h * 10 + t) * warp;
        let d, side = 0, dropX = 0, dropY = 0;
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
            b = contour(rx, ry, mix(2.3, .1, merge));
          if (pos < 3) {
            a = mix(sample(fields[2], cx - ax, py - ay), a, reply);
            b = mix(sample(fields[3], cx - bx, py - by), b, reply);
          }
          const bridge = max(0, 1 - Math.abs(a - b) / .115);
          d = max(a, b) + .115 * bridge * bridge * merge * (1 - merge);
          if (pos > 4) d = mix(d, sample(fields[0], cx, py), ease(4, 5, pos));
          side = mix(ease(-blend, blend, b - a), ease(-.26, .26, h - .5 + .26 * (v - .5)), colorMix);
          dropX = mix(lx, rx, side);
          dropY = mix(ly, ry, side);
        }
        d += .031 * shift * (1 - dialog);
        const feather = mix(.013 + .010 * start + .015 * shift + .006 * dialog, .018 + .012 * depth, reply);
        const soft = mix(feather, max(.028 * mix(.21, .171, reply), .75 / s), focused);
        const edgeWidth = mix(soft, .55 / s, dialog * (1 - reply));
        const skin = ease(-edgeWidth, edgeWidth, d);
        const fade = pos === 2 ? exp(-max(0, -d - .008) * 19)
          : skin + (1 - skin) * exp(-max(0, -d) * 19) * .16;
        const folds = .5 + .5 * sin(10 * cx + 3 * cos(cy * 7 + .81 * t) - t * .63);
        const temp = .5 + .5 * cos(cy * 11 - 8 * cx + 1.2 * sin(t * .95 + cx * 5));
        let tint = folds, glint = temp, shimmer = 0, shine = 0;
        if (dialog > 0 && d > -.2 && inside < 1) {
          const radius = mix(.218, .191, side);
          const lx = (cx - mix(.344 + ax, .678 + bx, side)) / mix(.241, .212, side);
          const ly = (py - mix(.332 + ay, .678 + by, side)) / radius;
          const X = mix(lx, dropX, reply), Y = mix(ly, dropY, reply);
          const time = t * .55 + 2.1 * side;
          const angle = .86 + .28 * sin(.48 * time) - 1.4 * side;
          const u = X * cos(angle) - Y * sin(angle);
          const v = X * sin(angle) + Y * cos(angle);
          const grazing = ease(.32, 1.02, X * .78 - Y * .52 + .2 * sin(time + Y * 2));
          const lum = bubbleLight(u, v, time) + .15 * reply * mix(light[0], light[1], side) + .24 * grazing;
          tint = ease(.18, .75, lum);
          glint = ease(.65, 1.08, lum);
          shimmer = temp;
          if (speech > 0) {
            const offset = -.075 + .018 * sin(.65 * t + side * 2.4);
            const inner = mix(sample(fields[2], cx + offset - ax, py + .052 - ay),
              sample(fields[3], cx + offset - bx, py + .052 - by), side);
            const ribbon = v + .64 * u + .22 * sin(2.4 * u + .67 * time) - .18 * sin(.71 * time);
            const reflection = exp(-19 * ribbon * ribbon - 1.5 * (u + .12) ** 2);
            shine = speech * (reflection * (.24 + .52 * tint)
              + exp(-44 * Math.abs(inner)) * (.32 + .34 * grazing));
          }
        }
        for (let channel = 0; channel < 3; channel++) {
          let color = channel === 0 ? 100 + 93 * folds + 53 * temp
            : channel === 1 ? 139 + 67 * folds + 24 * temp : 230 + 25 * temp;
          if (edit && dialog < 1) {
            const pigment = mix(opening[channel], opening[channel + 3], temp * .55);
            const body = mix(opening[channel + 9], pigment, .65 + .35 * folds);
            color = mix(color, mix(body, opening[channel + 6], .45 * folds + .15 * temp), edit);
          }
          if (dialog > 0) {
            const main = mix(first[channel], second[channel], side);
            const sheen = mix(first[channel + 3], second[channel + 3], side);
            const light = mix(first[channel + 6], second[channel + 6], side);
            const dark = mix(first[channel + 9], second[channel + 9], side);
            const bubble = mix(dark, mix(main, sheen, shimmer), tint);
            color = mix(color, mix(bubble, light, glint), dialog);
            const lit = color + light * shine;
            color = lit <= 212 ? lit : max(color, 212 + 43 * (1 - exp(-(lit - 212) / 43)));
          }
          data[j + channel] = fade * color;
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
    if (pos === 2) {
      // Only the light needs the low-resolution buffer. At rest clip the
      // foreground with the source paths so the tails stay crisp on retina.
      c.fillStyle = 'black';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.globalAlpha = .25;
      c.drawImage(buffer, 0, 0, canvas.width, canvas.height);
      c.globalAlpha = 1;
      const mask = new Path2D();
      const scale = canvas.width / 400;
      mask.addPath(outlines[0], { a: scale, d: scale, e: ax * canvas.width, f: ay * canvas.height });
      mask.addPath(outlines[1], { a: scale, d: scale, e: bx * canvas.width, f: by * canvas.height });
      c.save();
      c.clip(mask);
      c.drawImage(buffer, 0, 0, canvas.width, canvas.height);
      c.restore();
    } else c.drawImage(buffer, 0, 0, canvas.width, canvas.height);
  };
}
