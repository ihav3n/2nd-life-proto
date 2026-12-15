import { svgElement } from './case-motifs.js';

export function makeProfileChart() {
  const points = [
    [152, 26, '#f34c9c'], [285, 150, '#748dff'], [201, 244, '#f9eb64'],
    [137, 238, '#ff9290'], [61, 210, '#ff669e'], [20, 124, '#fc449d'],
  ];
  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const defs = svgElement('defs');
  const blur = svgElement('filter', { id: 'profile-bloom', x: '-25%', y: '-25%', width: '150%', height: '150%' });
  blur.append(svgElement('feGaussianBlur', { stdDeviation: '7.5' }));
  defs.append(blur);
  const glow = svgElement('g', { filter: 'url(#profile-bloom)' });
  points.forEach(([x, y, color], index) => {
    const id = `profile-color-${index}`;
    const gradient = svgElement('linearGradient', { id, x1: '152', y1: '153', x2: x, y2: y, gradientUnits: 'userSpaceOnUse' });
    gradient.append(svgElement('stop', { 'stop-color': '#e8ed5e' }), svgElement('stop', { offset: '1', 'stop-color': color }));
    defs.append(gradient);
    glow.append(svgElement('line', { x1: 152, y1: 153, x2: x, y2: y, stroke: `url(#${id})`, 'stroke-width': 25, 'stroke-linecap': 'round' }));
    glow.append(svgElement('circle', { cx: x, cy: y, r: 29, fill: color }));
  });
  svg.append(defs, glow, svgElement('circle', { cx: 152, cy: 152, r: 151, stroke: '#fff', 'stroke-opacity': .43, 'stroke-width': .65 }));
  const outline = svgElement('g', { stroke: '#fff', 'stroke-opacity': .76, 'stroke-width': .6 });
  outline.append(svgElement('polygon', { points: points.map(([x, y]) => `${x},${y}`).join(' ') }));
  [[0, 3], [5, 1], [5, 2]].forEach(([from, to]) => {
    outline.append(svgElement('line', { x1: points[from][0], y1: points[from][1], x2: points[to][0], y2: points[to][1] }));
  });
  svg.append(outline, ...points.map(([x, y]) => svgElement('circle', { cx: x, cy: y, r: 4.2, fill: '#fff' })));
  return svg;
}
