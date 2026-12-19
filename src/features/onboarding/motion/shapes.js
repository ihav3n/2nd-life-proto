// The shape library is in a 400 × 400 artboard. Interpolate signed distances,
// not image opacity, so the volume can stretch, split and join under the finger.
const drop =
  'M197 74 C282 64 338 122 333 207 C330 292 267 333 196 326 C119 319 64 279 66 195 C67 124 118 81 197 74 Z';
const mind =
  'M118 349 C140 291 124 285 95 253 C74 229 61 198 65 161 C70 95 120 48 195 48 C262 48 301 83 311 135 C316 152 313 161 308 170 Q305 177 327 203 Q338 216 325 219 L311 222 Q308 228 313 235 Q317 242 305 246 Q315 253 307 259 Q300 262 305 277 C308 303 284 304 261 300 Q227 295 233 355 Q184 370 118 349 Z';
const question =
  'M134 46 C191 43 233 77 234 130 C235 185 192 220 137 220 C109 220 103 212 88 223 C79 229 64 234 51 233 Q43 232 49 226 C66 207 69 195 59 181 C48 166 42 150 42 130 C42 83 82 49 134 46 Z';
const response =
  'M271 195 C318 195 355 228 355 272 C355 289 350 303 341 316 C332 330 337 343 349 355 Q356 362 346 362 C329 361 318 355 307 348 C296 341 288 348 268 347 C221 346 187 311 187 270 C187 226 222 195 271 195 Z';
const hexagon =
  'M196 81 L338 140 Q347 144 347 156 L341 260 Q340 270 330 274 L208 323 Q197 328 186 323 L68 272 Q58 268 57 255 L54 145 Q54 134 64 130 L179 80 Q188 77 196 81Z';
export const size = 400;
const paths = [drop, mind, question, response, hexagon];

// Seed subpixel contour points from the path's coverage. Propagate the nearest
// point in two sweeps, always comparing straight-line squared distances.
function distanceField(rgba) {
  const area = size * size;
  const [x0, y0, d] = Array.from({ length: 3 }, () => new Float32Array(area));
  d.fill(area * 2);
  const alpha = i => rgba[4 * i + 3];
  function test(i, x, y, j) {
    if (d[j] >= d[i]) return;
    const dx = x - x0[j],
      dy = y - y0[j],
      dist = dx * dx + dy * dy;
    if (dist < d[i]) {
      d[i] = dist;
      x0[i] = x0[j];
      y0[i] = y0[j];
    }
  }
  for (let y = 1; y < size - 1; y++)
    for (let x = 1; x < size - 1; x++) {
      const i = y * size + x,
        a = alpha(i);
      const dx = alpha(i + 1) - alpha(i - 1),
        dy = alpha(i + size) - alpha(i - size);
      if (!dx && !dy) continue;
      if ((a === 0 || a === 255) && Math.max(Math.abs(dx), Math.abs(dy)) < 128) continue;
      const offset = (0.5 - a / 255) / Math.hypot(dx, dy);
      x0[i] = x + dx * offset;
      y0[i] = y + dy * offset;
      d[i] = (0.5 - a / 255) ** 2;
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (x) test(i, x, y, i - 1);
      if (y) {
        test(i, x, y, i - size);
        if (x) test(i, x, y, i - size - 1);
        if (x < size - 1) test(i, x, y, i - size + 1);
      }
    }
  for (let y = size - 1; y >= 0; y--)
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x;
      if (x < size - 1) test(i, x, y, i + 1);
      if (y < size - 1) {
        test(i, x, y, i + size);
        if (x) test(i, x, y, i + size - 1);
        if (x < size - 1) test(i, x, y, i + size + 1);
      }
    }
  for (let i = 0; i < area; i++) d[i] = (Math.sqrt(d[i]) * (alpha(i) > 127 ? 1 : -1)) / size;
  // Smooth the field, not the finished illustration or its internal folds.
  const tmp = x0;
  tmp[0] = d[0];
  tmp[area - 1] = d[area - 1];
  for (let i = 1; i < area - 1; i++) tmp[i] = (d[i - 1] + 2 * d[i] + d[i + 1]) * 0.25;
  for (let i = size; i < area - size; i++) d[i] = (tmp[i - size] + 2 * tmp[i] + tmp[i + size]) * 0.25;
  return d;
}

export function makeFields() {
  const mask = document.createElement('canvas');
  mask.width = mask.height = size;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  ctx.scale(size / 400, size / 400);
  return paths.map(path => {
    ctx.clearRect(0, 0, 400, 400);
    ctx.fill(new Path2D(path));
    return distanceField(ctx.getImageData(0, 0, size, size).data);
  });
}

// Drift in shallow, offset arcs. Movement never modulates exposure or size.
export function conversation(time) {
  const a = 0.79 * time;
  return [
    -0.01 + 0.01 * Math.sin(a),
    -0.009 + 0.013 * Math.sin(a - 0.86),
    0.01 - 0.011 * Math.sin(a - 1.42),
    0.008 + 0.014 * Math.sin(a - 2.06),
  ];
}
