import { svgElement } from './case-motifs.js';

let chartId = 0;

export function makeProfileChart(metrics) {
  const prefix = `portrait-${chartId++}`;
  const axes = [
    ['u', 152, 26, 83, '#f34c9c'], ['eq', 285, 150, 88, '#748dff'], ['sg', 201, 244, 69, '#f9eb64'],
    ['tp', 137, 238, 58, '#ff9290'], ['sm', 61, 210, 71, '#ff669e'], ['au', 20, 124, 89, '#fc449d'],
  ];
  const points = axes.map(([key, x, y, reference, color]) => {
    const scale = metrics ? metrics[key] / reference : 1;
    return [152 + (x - 152) * scale, 153 + (y - 153) * scale, color];
  });
  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const defs = svgElement('defs');
  const blur = svgElement('filter', { id: `${prefix}-bloom`, x: '-25%', y: '-25%', width: '150%', height: '150%' });
  blur.append(svgElement('feGaussianBlur', { stdDeviation: '7.5' }));
  defs.append(blur);
  const glow = svgElement('g', { filter: `url(#${prefix}-bloom)` });
  points.forEach(([x, y, color], index) => {
    const id = `${prefix}-color-${index}`;
    const gradient = svgElement('linearGradient', { id, x1: '152', y1: '153', x2: x, y2: y, gradientUnits: 'userSpaceOnUse' });
    gradient.append(svgElement('stop', { 'stop-color': '#e8ed5e' }), svgElement('stop', { offset: '1', 'stop-color': color }));
    defs.append(gradient);
    glow.append(svgElement('line', { x1: 152, y1: 153, x2: x, y2: y, stroke: `url(#${id})`, 'stroke-width': 25, 'stroke-linecap': 'round', 'data-portrait-ray': '' }));
    glow.append(svgElement('circle', { cx: x, cy: y, r: 29, fill: color, 'data-portrait-point': index }));
  });
  svg.append(defs, glow, svgElement('circle', { cx: 152, cy: 152, r: 151, stroke: '#fff', 'stroke-opacity': .43, 'stroke-width': .65, 'data-portrait-ring': '' }));
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .76, 'stroke-width': .6 });
  outline.append(svgElement('polygon', { points: points.map(([x, y]) => `${x},${y}`).join(' '), 'data-portrait-link': '' }));
  [[0, 3], [5, 1], [5, 2]].forEach(([from, to]) => {
    outline.append(svgElement('line', { x1: points[from][0], y1: points[from][1], x2: points[to][0], y2: points[to][1], 'data-portrait-link': '' }));
  });
  svg.append(outline, ...points.map(([x, y], index) => svgElement('circle', { cx: x, cy: y, r: 4.2, fill: '#fff', 'data-portrait-point': index })));
  return svg;
}

export function revealProfileChart(chart) {
  const easing = 'cubic-bezier(.38,0,.34,1)';
  const rayStart = 385;
  const rayDuration = 475;
  const stagger = 55;
  const rays = [...chart.querySelectorAll('[data-portrait-ray]')];
  const linkStart = rayStart + stagger * (rays.length - 1) + rayDuration - 75;
  const linkDuration = 350;

  function trace(element, delay, duration) {
    const length = element.getTotalLength();
    const dash = `${length} ${length}`;
    return element.animate([
      { opacity: 0, strokeDasharray: dash, strokeDashoffset: length },
      { offset: .08, opacity: 1 },
      { opacity: 1, strokeDasharray: dash, strokeDashoffset: 0 },
    ], { delay, duration, easing, fill: 'both' });
  }

  const seed = svgElement('circle', { cx: 152, cy: 153, r: 4, fill: '#e8ed5e' });
  chart.append(seed);
  const seedMotion = seed.animate([
    { opacity: 0 }, { offset: .36, opacity: .9 }, { offset: .7, opacity: .75 }, { opacity: 0 },
  ], { delay: 205, duration: 620, easing, fill: 'both' });
  seedMotion.finished.then(() => seed.remove(), () => seed.remove());

  const animations = [
    trace(chart.querySelector('[data-portrait-ring]'), 30, 410),
    seedMotion,
    ...rays.map((ray, index) => trace(ray, rayStart + index * stagger, rayDuration)),
    ...[...chart.querySelectorAll('[data-portrait-point]')].map((point) => point.animate([
      { opacity: 0 }, { opacity: 1 },
    ], { delay: rayStart + Number(point.dataset.portraitPoint) * stagger + rayDuration - 110, duration: 260, easing, fill: 'both' })),
    ...[...chart.querySelectorAll('[data-portrait-link]')].map((link) => trace(link, linkStart, linkDuration)),
  ];
  return { animations, duration: linkStart + linkDuration };
}
