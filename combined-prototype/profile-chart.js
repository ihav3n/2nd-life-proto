import { svgElement } from './case-motifs.js';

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

export function makeProfileChart(metrics) {
  const prefix = `portrait-${chartId++}`;
  const points = axes.map(([key, x, y, reference, color]) => {
    const scale = metrics ? metrics[key] / reference : 1;
    return { x: 152 + (x - 152) * scale, y: 153 + (y - 153) * scale, color };
  });
  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const defs = svgElement('defs');
  const blur = svgElement('filter', { id: `${prefix}-bloom`, x: '-35%', y: '-35%', width: '170%', height: '170%' });
  blur.append(svgElement('feGaussianBlur', { stdDeviation: 8 }));
  defs.append(blur);
  const glow = svgElement('g', { filter: `url(#${prefix}-bloom)` });
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .78, 'stroke-width': .75 });

  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    const coords = { x1: point.x, y1: point.y, x2: next.x, y2: next.y };
    const id = `${prefix}-color-${index}`;
    const gradient = svgElement('linearGradient', { ...coords, id, gradientUnits: 'userSpaceOnUse' });
    gradient.append(svgElement('stop', { 'stop-color': point.color }), svgElement('stop', { offset: 1, 'stop-color': next.color }));
    defs.append(gradient);
    glow.append(svgElement('line', { ...coords, stroke: `url(#${id})`, 'stroke-opacity': .78,
      'stroke-width': 14, 'stroke-linecap': 'round', 'data-portrait-edge': index }));
    outline.append(svgElement('line', { ...coords, 'data-portrait-edge': index }));
  });
  for (const [index, { x, y, color }] of points.entries()) {
    glow.append(svgElement('circle', { cx: x, cy: y, r: 15, fill: color, 'data-portrait-point': index }));
  }
  [[0, 3], [5, 1], [5, 2]].forEach(([from, to]) => {
    outline.append(svgElement('line', {
      x1: points[from].x, y1: points[from].y, x2: points[to].x, y2: points[to].y,
      'stroke-opacity': .46, 'data-portrait-link': '',
    }));
  });
  svg.append(defs, glow, svgElement('circle', { cx: 152, cy: 152, r: 151, stroke: '#fff',
    'stroke-opacity': .43, 'stroke-width': .65, 'data-portrait-ring': '' }), outline);
  for (const [index, { x, y, color }] of points.entries()) {
    svg.append(svgElement('circle', { cx: x, cy: y, r: 4.2, fill: color, stroke: '#fff',
      'stroke-width': 1.2, 'data-portrait-point': index }));
  }
  return svg;
}

export function revealProfileChart(chart) {
  const easing = 'cubic-bezier(.38,0,.34,1)';
  const edgeStart = 180;
  const edgeDuration = 260;
  const stagger = 78;
  const linkStart = edgeStart + stagger * (axes.length - 1) + edgeDuration - 50;
  const linkDuration = 240;

  function trace(element, delay, duration) {
    const length = element.getTotalLength();
    const dash = `${length} ${length}`;
    return element.animate([
      { opacity: 0, strokeDasharray: dash, strokeDashoffset: length },
      { offset: .08, opacity: 1 },
      { opacity: 1, strokeDasharray: dash, strokeDashoffset: 0 },
    ], { delay, duration, easing, fill: 'both' });
  }

  const animations = [
    trace(chart.querySelector('[data-portrait-ring]'), 20, 320),
    ...[...chart.querySelectorAll('[data-portrait-edge]')].map((edge) => (
      trace(edge, edgeStart + Number(edge.dataset.portraitEdge) * stagger, edgeDuration)
    )),
    ...[...chart.querySelectorAll('[data-portrait-point]')].map((point) => point.animate([
      { opacity: 0 }, { opacity: 1 },
    ], { delay: edgeStart + Number(point.dataset.portraitPoint) * stagger, duration: 220, easing, fill: 'both' })),
    ...[...chart.querySelectorAll('[data-portrait-link]')].map((link) => trace(link, linkStart, linkDuration)),
  ];
  return { animations, duration: linkStart + linkDuration };
}
