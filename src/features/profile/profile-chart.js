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

export function renderProfileMetrics(list, metrics) {
  for (const value of list.querySelectorAll('[data-metric]')) {
    const score = metrics[value.dataset.metric];
    value.parentElement.style.setProperty('--score', score + '%');
    value.textContent = score + '%';
  }
}

// Results move between the quiz, the transition layer and the profile.
// Keep the current frame through a synchronous reparent, dispose on removal.
function createField(points) {
  if (!customElements.get('emsi-thermal')) {
    customElements.define('emsi-thermal', class extends HTMLElement {
      async connectedCallback() {
        const { mountDrop } = await import('./profile-thermal.js');
        if (this.isConnected) this.dispose ??= mountDrop(this, this.points);
      }
      disconnectedCallback() {
        queueMicrotask(() => {
          if (this.isConnected) return;
          this.dispose?.();
          this.dispose = null;
        });
      }
    });
  }
  const field = document.createElement('emsi-thermal');
  field.points = points;
  field.style.inset = '0';
  return field;
}

export function makeProfileChart(metrics) {
  const points = profileAxes.map(([key, , sample], index) =>
    profilePoint(index, metrics ? metrics[key] : sample));
  const chart = document.createElement('div');
  chart.className = 'portrait-model';
  chart.style.aspectRatio = '1';
  chart.dataset.empty = String(!metrics);

  // Canvas clipping and the SVG share the exact same vertices, even on WebKit.
  const size = metrics ? 364 : 274;
  const origin = center - size / 2;
  const fraction = value => (value - origin) / size;
  const field = createField(points.map(({ x, y, score }) => ({
    x: fraction(x), y: fraction(y), score: score / 100,
  })));
  field.style.clipPath = `polygon(${field.points.map(({ x, y }) => `${x * 100}% ${y * 100}%`).join(', ')})`;
  const svg = svgElement('svg', { viewBox: `${origin} ${origin} ${size} ${size}`, fill: 'none' });
  const polygon = vertices => vertices.map(({ x, y }) => `${x},${y}`).join(' ');
  const grid = svgElement('g', { stroke: '#fff', 'stroke-width': .9 });
  for (const score of [50, 100]) {
    const ring = profileAxes.map((_, index) => profilePoint(index, score));
    grid.append(svgElement('polygon', {
      points: polygon(ring), 'stroke-opacity': score === 100 ? .27 : .16,
      ...(score === 50 ? { 'stroke-dasharray': '2 3' } : { 'data-portrait-ring': '' }),
    }));
  }
  profileAxes.forEach(([, name], index) => {
    const edge = profilePoint(index, 100);
    grid.append(svgElement('line', {
      x1: center, y1: center, x2: edge.x, y2: edge.y, 'stroke-opacity': .16,
    }));
    if (!metrics) return;
    const dx = edge.x - center;
    const dy = edge.y - center;
    const vertical = Math.abs(dx) < 1;
    // The two upper labels need a little more clearance from the slopes.
    const column = dx > 0 ? center + 96 : origin + 8;
    const inset = dy < 0 ? Math.sign(dx) * 7 : 0;
    const label = svgElement('text', {
      x: vertical ? center : column + inset,
      y: center + Math.sign(dy) * (vertical ? 160 : 128) + 4,
      fill: 'var(--quiet)', stroke: 'none', class: 'portrait-axis-label',
      'text-anchor': vertical ? 'middle' : 'start',
    });
    label.textContent = name;
    grid.append(label);
  });
  svg.append(grid, svgElement('polygon', {
    points: polygon(points), 'data-portrait-outline': '',
    stroke: '#fff', 'stroke-width': 1, 'stroke-opacity': .42, 'stroke-linejoin': 'round',
  }));
  for (const [index, { x, y }] of points.entries()) {
    svg.append(svgElement('circle', {
      cx: x, cy: y, r: 4.3, fill: '#fff', stroke: '#090c15', 'stroke-width': 1.1,
      'stroke-opacity': .55, 'data-portrait-point': index,
    }));
  }
  chart.append(field, svg);
  return chart;
}

export function revealProfileChart(chart, start = 0) {
  const animations = [];
  function fade(element, delay, duration) {
    animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: start + delay, duration, easing: 'ease-out', fill: 'backwards',
    }));
  }
  fade(chart.querySelector('emsi-thermal'), 0, 620);
  fade(chart.querySelector('svg'), 120, 440);
  chart.querySelectorAll('[data-portrait-point]').forEach((point, index) => fade(point, 220 + index * 75, 280));
  return animations;
}
