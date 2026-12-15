import { svgElement } from './case-motifs.js';

// The axis order determines both the outline and how the color travels during reveal.
const axes = [
  ['u', 152, 26, 83, '#ff54a2'],
  ['eq', 285, 150, 88, '#7896ff'],
  ['sg', 201, 244, 69, '#f4da57'],
  ['tp', 137, 238, 58, '#ff885f'],
  ['sm', 61, 210, 71, '#5dd5b5'],
  ['au', 20, 124, 89, '#ba83fb'],
];
const palette = new Map(axes.map(([key, , , , color]) => [key, color]));
export const profileMetricColor = (key) => palette.get(key);

let chartId = 0;

const chords = [[0, 3], [5, 1], [5, 2]];
// Each patch leans along one of the visible connections. Different spreads leave space between them.
const heatDirections = [
  { toward: 3, spread: .26 },
  { toward: 5, spread: .13 },
  { toward: 5, spread: .38 },
  { toward: 0, spread: .28 },
  { toward: 3, spread: .30 },
  { toward: 2, spread: .24 },
];

function makeHeatPatch(point, anchor, spread, index, paint) {
  const shape = svgElement('g', {
    'data-portrait-patch': index,
    'data-x': point.x,
    'data-y': point.y,
    fill: paint,
  });
  const dx = anchor.x - point.x;
  const dy = anchor.y - point.y;
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;
  const radius = 30 + point.score * .14;
  const x = point.x + dx * spread;
  const y = point.y + dy * spread;
  const shoulder = Math.min(63, radius * 1.05 + Math.hypot(dx, dy) * spread * .32);
  shape.append(
    svgElement('ellipse', {
      cx: x, cy: y, rx: shoulder, ry: radius * .9, opacity: .60,
      transform: `rotate(${angle} ${x} ${y})`,
    }),
    svgElement('ellipse', {
      cx: point.x, cy: point.y, rx: radius * 1.13, ry: radius * .85,
      transform: `rotate(${angle} ${point.x} ${point.y})`,
    }),
  );
  return shape;
}

export function makeProfileChart(metrics) {
  const prefix = `portrait-${chartId++}`;
  const points = axes.map(([key, x, y, reference, color]) => {
    const score = metrics?.[key] ?? reference;
    return {
      x: 152 + (x - 152) * score / reference,
      y: 153 + (y - 153) * score / reference,
      color,
      score,
    };
  });

  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const defs = svgElement('defs');
  const heat = svgElement('g', {});
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .76, 'stroke-width': .75 });

  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    const id = `${prefix}-heat-${index}`;
    const gradient = svgElement('radialGradient', { id });
    gradient.append(...[
      [0, .88], [.24, .81], [.54, .51], [.78, .14], [1, 0],
    ].map(([offset, opacity]) => svgElement('stop', {
      offset, 'stop-color': point.color, 'stop-opacity': opacity,
    })));
    defs.append(gradient);
    const { toward, spread } = heatDirections[index];
    heat.append(makeHeatPatch(point, points[toward], spread, index, `url(#${id})`));
    outline.append(svgElement('line', {
      x1: point.x, y1: point.y, x2: next.x, y2: next.y, 'data-portrait-edge': index,
    }));
  });

  for (const [from, to] of chords) {
    outline.append(svgElement('line', {
      x1: points[from].x, y1: points[from].y, x2: points[to].x, y2: points[to].y,
      'stroke-opacity': .38, 'data-portrait-link': '',
    }));
  }
  svg.append(defs, heat, svgElement('circle', {
    cx: 152, cy: 152, r: 151, stroke: '#fff', 'stroke-opacity': .32,
    'stroke-width': .65, 'data-portrait-ring': '',
  }), outline);
  for (const [index, { x, y }] of points.entries()) {
    svg.append(svgElement('circle', { cx: x, cy: y, r: 3.8, fill: '#fff', 'data-portrait-point': index }));
  }
  return svg;
}

export function revealProfileChart(chart) {
  const easing = 'cubic-bezier(.22,.85,.25,1)';
  const start = 100;
  const step = 100;
  const patchDuration = 340;
  const edgeDuration = 220;
  const linkStart = start + step * (axes.length - 1) + 145;
  const linkDuration = 220;
  const patches = [...chart.querySelectorAll('[data-portrait-patch]')];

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
    ...patches.map((patch, index) => {
      if (index === 0) return fade(patch, start, patchDuration);
      const previous = patches[index - 1];
      const dx = (Number(previous.dataset.x) - Number(patch.dataset.x)) * .38;
      const dy = (Number(previous.dataset.y) - Number(patch.dataset.y)) * .38;
      return patch.animate([
        { opacity: 0, transform: `translate(${dx}px, ${dy}px)` },
        { opacity: 1, transform: 'none' },
      ], { delay: start + index * step, duration: patchDuration, easing, fill: 'both' });
    }),
    ...[...chart.querySelectorAll('[data-portrait-edge]')].map(trace),
    ...[...chart.querySelectorAll('[data-portrait-point]')].map((point, index) => fade(point, start + index * step + 90, 160)),
    ...[...chart.querySelectorAll('[data-portrait-link]')].map((link) => fade(link, linkStart, linkDuration)),
  ];
  return { animations, duration: Math.max(linkStart + linkDuration, start + (axes.length - 1) * step + patchDuration) };
}
