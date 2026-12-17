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
  const points = profileAxes.map(([key, , sample], index) => {
    const score = metrics?.[key] ?? sample;
    const color = score < 40 ? '#538fff' : score < 70 ? '#ff7968' : '#ffd275';
    return { ...profilePoint(index, score), color };
  });
  const chart = document.createElement('div');
  chart.className = 'portrait-model';
  chart.style.aspectRatio = '1';
  chart.dataset.empty = String(!metrics);
  const field = createField(points);
  chart.append(field);
  if (!metrics) {
    field.style.inset = '-13%';
    return chart;
  }

  const svg = svgElement('svg', { viewBox: '-14 -14 332 332', fill: 'none' });
  const grid = svgElement('g', { stroke: '#fff', 'stroke-width': .8, 'stroke-opacity': .24 });
  grid.append(svgElement('circle', { cx: center, cy: center, r: axisRadius, 'stroke-dasharray': '1 5' }));
  profileAxes.forEach(([, name], index) => {
    const edge = profilePoint(index, 100);
    const dx = edge.x - center;
    const dy = edge.y - center;
    const vertical = Math.abs(dx) < 1;
    grid.append(svgElement('line', { x1: center, y1: center, x2: edge.x, y2: edge.y }));
    const label = svgElement('text', {
      x: center + dx * 1.4, y: center + dy * (vertical ? 1.2 : 1.77) + 4,
      fill: '#d9d7df', stroke: 'none', class: 'portrait-axis-label',
      'text-anchor': vertical ? 'middle' : dx > 0 ? 'end' : 'start',
    });
    label.textContent = name;
    grid.append(label);
  });
  svg.append(grid, svgElement('polygon', {
    points: points.map(({ x, y }) => `${x},${y}`).join(' '),
    stroke: '#fff', 'stroke-width': 1.1, 'stroke-opacity': .75,
  }));
  for (const [index, { x, y, color }] of points.entries()) {
    svg.append(svgElement('circle', {
      cx: x, cy: y, r: 4.4, fill: color, stroke: '#090c15', 'stroke-width': 1.4,
      'data-portrait-point': index,
    }));
  }
  chart.append(svg);
  return chart;
}

export function revealProfileChart(chart) {
  const animations = [];
  function fade(element, delay, duration) {
    animations.push(element.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay, duration, easing: 'ease-out', fill: 'backwards',
    }));
  }
  fade(chart.querySelector('emsi-thermal'), 0, 460);
  fade(chart.querySelector('svg'), 100, 320);
  chart.querySelectorAll('[data-portrait-point]').forEach((point, index) => fade(point, 180 + index * 55, 180));
  return animations;
}
