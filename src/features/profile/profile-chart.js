import { svgElement } from '../../shared/case-motifs.js';

// The same clockwise order is used by the live shape and the readable radar.
export const profileAxes = [
  ['u', 'Уверенность', 83], ['eq', 'EQ', 74], ['sg', 'Гибкость', 69],
  ['tp', 'Креативность', 58], ['sm', 'Стратегия', 71], ['au', 'Аутентичность', 87],
];
const center = 152;
const axisRadius = 129;

export function profilePoint(index, score) {
  const angle = -Math.PI / 2 + index * Math.PI / 3;
  const radius = axisRadius * Math.max(0, Math.min(100, score)) / 100;
  return { x: center + radius * Math.cos(angle), y: center + radius * Math.sin(angle), score };
}

const thermalPalette = [
  [0, 3, 7, 18],
  [.18, 8, 18, 40],
  [.36, 22, 38, 77],
  [.48, 80, 31, 94],
  [.60, 170, 34, 55],
  [.68, 223, 60, 24],
  [.75, 242, 122, 22],
  [.83, 250, 190, 33],
  [.93, 255, 220, 49],
  [1, 255, 230, 76],
];

function heatColor(value) {
  let index = 1;
  while (index < thermalPalette.length - 1 && value > thermalPalette[index][0]) index += 1;
  const [low, r0, g0, b0] = thermalPalette[index - 1];
  const [high, r1, g1, b1] = thermalPalette[index];
  const t = (value - low) / (high - low);
  return [r0 + (r1 - r0) * t, g0 + (g1 - g0) * t, b0 + (b1 - b0) * t];
}

const scoreTemperature = (score) => .18 + .82 * score / 100;
export const profileMetricColor = (score) => `rgb(${heatColor(scoreTemperature(score)).map(Math.round).join(' ')})`;

let chartId = 0;
let demoHeatUrl;

const margin = -36;
const fieldSize = 376;

function smoothstep(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

function heatImage(points) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 400;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const center = points.reduce((mean, point) => ({
    x: mean.x + point.x / points.length,
    y: mean.y + point.y / points.length,
  }), { x: 0, y: 0 });
  const sources = points.map((point) => {
    const dx = center.x - point.x;
    const dy = center.y - point.y;
    const distance = Math.hypot(dx, dy) || 1;
    const radius = 23 + point.score * .045;
    return {
      x: point.x, y: point.y,
      inwardX: dx / distance, inwardY: dy / distance,
      depth: distance * .53, radius,
      // Broad lobes overlap inside the polygon and narrower cores retain the color at each vertex.
      reach: 23 + distance * .23,
      score: point.score,
    };
  });

  const pixels = context.createImageData(canvas.width, canvas.height);
  const step = fieldSize / canvas.width;
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const px = margin + (column + .5) * step;
      const py = margin + (row + .5) * step;
      const x = px;
      const y = py;
      let heat = 0;
      let weight = 0;
      let strength = 0;

      for (const source of sources) {
        const dx = x - source.x;
        const dy = y - source.y;
        const along = dx * source.inwardX + dy * source.inwardY;
        const across = dy * source.inwardX - dx * source.inwardY;
        const core = Math.exp(-.5 * ((along / (source.radius * 1.15)) ** 2 + (across / source.radius) ** 2));
        const lobe = Math.exp(-.5 * (((along - source.depth) / source.reach) ** 2 + (across / (source.radius * .92)) ** 2));
        const temperature = core + .53 * lobe;
        const influence = temperature ** 1.65;
        heat += temperature;
        weight += influence;
        strength += source.score * influence;
      }

      const opacity = smoothstep(.10, 1.05, heat);
      if (opacity === 0) continue;
      const intensity = scoreTemperature(strength / weight);
      const falloff = smoothstep(.29, 1.25, heat);
      const [r, g, b] = heatColor(falloff * intensity);
      const offset = (row * canvas.width + column) * 4;
      pixels.data[offset] = r;
      pixels.data[offset + 1] = g;
      pixels.data[offset + 2] = b;
      pixels.data[offset + 3] = opacity * 245;
    }
  }

  context.putImageData(pixels, 0, 0);
  return canvas.toDataURL();
}

export function makeProfileChart(metrics) {
  const prefix = `portrait-${chartId++}`;
  const empty = metrics === null;
  const points = profileAxes.map(([key, , sample], index) => profilePoint(index, metrics?.[key] ?? sample));
  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  if (!empty) {
    const heatUrl = metrics ? heatImage(points) : (demoHeatUrl ??= heatImage(points));
    if (heatUrl) svg.append(svgElement('image', {
      href: heatUrl, x: margin, y: margin, width: fieldSize, height: fieldSize, 'data-portrait-field': '',
    }));
  }
  svg.dataset.portraitId = prefix;
  svg.dataset.empty = String(empty);
  const grid = svgElement('g', { stroke: '#fff', 'stroke-width': .65 });
  for (const score of [50, 100]) {
    const ring = profileAxes.map((_, index) => profilePoint(index, score));
    grid.append(svgElement('polygon', {
      points: ring.map(({ x, y }) => `${x},${y}`).join(' '),
      'stroke-opacity': score === 100 ? .35 : .18,
      ...(score === 50 ? { 'stroke-dasharray': '2 3' } : { 'data-portrait-ring': '' }),
    }));
  }
  profileAxes.forEach(([, name], index) => {
    const edge = profilePoint(index, 100);
    const dx = edge.x - center;
    const dy = edge.y - center;
    const x = center + dx * 1.16;
    const y = center + dy * 1.105 + (index === 0 ? -1 : index === 3 ? 9 : 0);
    grid.append(svgElement('line', { x1: center, y1: center, x2: edge.x, y2: edge.y, 'stroke-opacity': .16 }));
    const label = svgElement('text', { x, y, fill: '#b5b3bc', stroke: 'none',
      'text-anchor': Math.abs(dx) < 1 ? 'middle' : dx > 0 ? 'end' : 'start',
      class: 'portrait-axis-label' });
    label.textContent = name.toUpperCase();
    grid.append(label);
  });
  svg.append(grid);
  if (empty) return svg;
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .76, 'stroke-width': .75 });

  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    outline.append(svgElement('line', {
      x1: point.x, y1: point.y, x2: next.x, y2: next.y, 'data-portrait-edge': index,
    }));
  });

  svg.append(outline);
  for (const [index, { x, y }] of points.entries()) {
    svg.append(svgElement('circle', { cx: x, cy: y, r: 3.8, fill: '#fff', 'data-portrait-point': index }));
  }
  return svg;
}

function revealHeat(chart, points, start, step, fade) {
  const heat = chart.querySelector('[data-portrait-field]');
  if (!heat) return [];

  const prefix = chart.dataset.portraitId;
  const id = `${prefix}-reveal`;
  const frame = { x: margin, y: margin, width: fieldSize, height: fieldSize };
  const mask = svgElement('mask', { ...frame, id, maskUnits: 'userSpaceOnUse', 'mask-type': 'alpha' });
  const light = svgElement('radialGradient', { id: `${id}-falloff` });
  for (const [offset, opacity] of [[0, 1], [.35, .9], [1, 0]]) {
    light.append(svgElement('stop', { offset, 'stop-color': '#fff', 'stop-opacity': opacity }));
  }
  const cover = svgElement('rect', { ...frame, fill: '#fff' });
  const spots = points.map((point) => svgElement('circle', {
    cx: point.getAttribute('cx'), cy: point.getAttribute('cy'), r: 118, fill: `url(#${id}-falloff)`,
  }));
  mask.append(...spots, cover);
  const defs = svgElement('defs', {});
  defs.append(light, mask);
  chart.prepend(defs);
  heat.setAttribute('mask', `url(#${id})`);

  const finish = fade(cover, start + (points.length - 1) * step + 45, 240);
  function cleanup() {
    heat.removeAttribute('mask');
    defs.remove();
  }
  finish.finished.then(cleanup, cleanup);
  return [...spots.map((spot, index) => fade(spot, start + index * step, 310)), finish];
}

export function revealProfileChart(chart) {
  const easing = 'cubic-bezier(.22,.85,.25,1)';
  const start = 100;
  const step = 100;
  const edgeDuration = 220;
  const linkStart = start + step * (profileAxes.length - 1) + 145;
  const linkDuration = 220;
  const points = [...chart.querySelectorAll('[data-portrait-point]')];

  function fade(element, delay, duration) {
    return element.animate([{ opacity: 0 }, { opacity: 1 }], { delay, duration, easing, fill: 'both' });
  }

  function trace(edge, index) {
    const length = edge.getTotalLength();
    const dash = `${length} ${length}`;
    return edge.animate([
      { opacity: 0, strokeDasharray: dash, strokeDashoffset: length },
      { offset: .13, opacity: 1 },
      { opacity: 1, strokeDasharray: dash, strokeDashoffset: 0 },
    ], { delay: start + index * step + 45, duration: edgeDuration, easing, fill: 'both' });
  }

  const animations = [
    fade(chart.querySelector('[data-portrait-ring]'), 20, 280),
    ...revealHeat(chart, points, start, step, fade),
    ...[...chart.querySelectorAll('[data-portrait-edge]')].map(trace),
    ...points.map((point, index) => fade(point, start + index * step + 90, 160)),
    ...[...chart.querySelectorAll('[data-portrait-link]')].map((link) => fade(link, linkStart, linkDuration)),
  ];
  return { animations, duration: linkStart + linkDuration };
}
