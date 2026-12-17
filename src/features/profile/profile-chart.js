import { svgElement } from '../../shared/case-motifs.js';
import { thermalSurface } from './profile-thermal.js';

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
const profileMetricColor = (score) => `rgb(${heatColor(scoreTemperature(score)).map(Math.round).join(' ')})`;

export function renderProfileMetrics(list, metrics) {
  for (const value of list.querySelectorAll('[data-metric]')) {
    const score = metrics[value.dataset.metric];
    value.parentElement.style.setProperty('--score', score + '%');
    value.parentElement.style.setProperty('--metric', profileMetricColor(score));
    value.textContent = score + '%';
  }
}

let chartId = 0;
const ramp = new Uint8Array(Array.from({ length: 256 }, (_, i) => heatColor(i / 255).map(Math.round)).flat());

const margin = -36;
const fieldSize = 376;

function smoothstep(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

// Static relief for devices without WebGL2. A single scanline of heights
// gives us both slopes without a second pass through the six sources.
function heatImage(sources) {
  const canvas = document.createElement('canvas');
  const size = 320;
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const pixels = context.createImageData(size, size);
  const above = new Float32Array(size);
  for (let row = 0; row < size; row += 1) {
    const y = (2 * row + 1) / size - 1;
    let left = 0;
    for (let column = 0; column < size; column += 1) {
      const x = (2 * column + 1) / size - 1;
      let density = 0;
      let heat = 0;
      let weight = 0;
      for (let i = 0; i < sources.length; i += 3) {
        const sx = sources[i];
        const sy = sources[i + 1];
        const distanceSquared = (x - sx) ** 2 + (y - sy) ** 2;
        const core = Math.exp(-22 * distanceSquared);
        const bridge = Math.exp(-13 * ((x - .49 * sx) ** 2 + (y - .49 * sy) ** 2));
        const influence = (core * core + .085 * bridge * bridge) / (.012 + distanceSquared);
        density += core + .37 * bridge;
        heat += influence * sources[i + 2];
        weight += influence;
      }
      const score = heat / Math.max(weight, .0001);
      const body = smoothstep(.29, 1.17, density);
      const height = Math.sqrt(Math.max(.002, density - .52)) * .22 + body * .105 * score;
      const dx = (height - left) * size / 2;
      const dy = (height - above[column]) * size / 2;
      above[column] = height;
      left = height;
      if (density < .045) continue;
      const normal = 1 / Math.sqrt(1 + dx * dx + dy * dy);
      const diffuse = Math.max(0, (.48 * dx + .57 * dy + .66) * normal);
      const rim = (1 - normal) ** 2 * (.35 + .55 * diffuse);
      const index = Math.round(scoreTemperature(score * 100) * (.42 + .58 * body) * 255) * 3;
      const offset = (row * size + column) * 4;
      const light = .56 + .58 * diffuse;
      pixels.data[offset] = ramp[index] * light + 133 * rim;
      pixels.data[offset + 1] = ramp[index + 1] * light + 163 * rim;
      pixels.data[offset + 2] = ramp[index + 2] * light + 255 * rim;
      pixels.data[offset + 3] = 90 * smoothstep(.045, .52, density) + 165 * smoothstep(.50, .55, density);
    }
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

export function makeProfileChart(metrics) {
  const prefix = `portrait-${chartId++}`;
  const empty = metrics === null;
  const points = profileAxes.map(([key, , sample], index) => profilePoint(index, metrics?.[key] ?? sample));
  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const chart = document.createElement('div');
  chart.className = 'portrait-model';
  chart.dataset.portraitId = prefix;
  chart.dataset.empty = String(empty);
  const sources = points.flatMap(({ x, y, score }) => [
    (x - center) * 2 / fieldSize, (y - center) * 2 / fieldSize, score / 100,
  ]);
  // Keep the WebGL surface below the SVG. WebKit composites canvas in
  // foreignObject above the axes and ignores its viewBox transform.
  const field = thermalSurface(sources, ramp, () => heatImage(sources));
  field.style.inset = (1 - fieldSize / svg.viewBox.baseVal.width) * 50 + '%';
  chart.append(field, svg);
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
    const x = center + dx * 1.37;
    const y = center + dy * (Math.abs(dx) < 1 ? 1.24 : 1.72) + 4;
    grid.append(svgElement('line', { x1: center, y1: center, x2: edge.x, y2: edge.y, 'stroke-opacity': .16 }));
    const label = svgElement('text', { x, y, fill: '#d9d7df', stroke: '#000', 'stroke-width': 2.5,
      'paint-order': 'stroke', 'stroke-linejoin': 'round',
      'text-anchor': Math.abs(dx) < 1 ? 'middle' : dx > 0 ? 'end' : 'start',
      class: 'portrait-axis-label' });
    label.textContent = name.toUpperCase();
    grid.append(label);
  });
  svg.append(grid);
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .76, 'stroke-width': .75 });

  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    outline.append(svgElement('line', {
      x1: point.x, y1: point.y, x2: next.x, y2: next.y, 'data-portrait-edge': index,
    }));
  });

  svg.append(outline);
  for (const [index, { x, y }] of points.entries()) {
    svg.append(svgElement('circle', { cx: x, cy: y, r: 4.3, fill: '#fff', stroke: '#160c22',
      'stroke-opacity': .48, 'stroke-width': 1.1, 'data-portrait-point': index }));
  }
  return chart;
}

function revealHeat(chart, points, start, step, fade) {
  const svg = chart.querySelector('svg');
  const prefix = chart.dataset.portraitId;
  const id = `${prefix}-reveal`;
  const frame = { x: margin, y: margin, width: fieldSize, height: fieldSize };
  const mask = svgElement('mask', { ...frame, id, maskUnits: 'userSpaceOnUse', 'mask-type': 'luminance' });
  const light = svgElement('radialGradient', { id: `${id}-falloff` });
  for (const [offset, opacity] of [[0, 1], [.35, .9], [1, 0]]) {
    light.append(svgElement('stop', { offset, 'stop-color': '#000', 'stop-opacity': opacity }));
  }
  const cover = svgElement('rect', { ...frame, fill: '#000' });
  const spots = points.map((point) => svgElement('circle', {
    cx: point.getAttribute('cx'), cy: point.getAttribute('cy'), r: 118, fill: `url(#${id}-falloff)`,
  }));
  mask.append(svgElement('rect', { ...frame, fill: '#fff' }), ...spots, cover);
  const defs = svgElement('defs', {});
  defs.append(light, mask);
  const veil = svgElement('rect', { ...frame, fill: '#000', mask: `url(#${id})` });
  svg.prepend(defs, veil);

  const finish = fade(cover, start + (points.length - 1) * step + 45, 240);
  function cleanup() {
    veil.remove();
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
