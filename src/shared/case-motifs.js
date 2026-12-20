const svgNS = 'http://www.w3.org/2000/svg';

export function svgElement(tag, attributes = {}) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

export function makeCaseMotif(kind) {
  const svg = svgElement('svg', { viewBox: '0 0 160 100', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': .75 });
  const add = (tag, values) => svg.append(svgElement(tag, values));
  const curve = (d) => add('path', { d });
  const ellipse = (cx, cy, rx, ry, angle = 0) => add('ellipse', { cx, cy, rx, ry, transform: `rotate(${angle} ${cx} ${cy})` });
  const node = (cx, cy, r = 2.7) => add('circle', { cx, cy, r, fill: 'currentColor', stroke: 'none' });
  const rings = (count, draw) => Array.from({ length: count }, (_, index) => draw(index));

  switch (kind) {
    case 'eye':
      curve('M24 50 C43 31 62 22 80 22 S117 31 136 50 C117 69 98 78 80 78 S43 69 24 50Z');
      ellipse(80, 50, 18, 19);
      node(80, 50, 5);
      break;
    case 'folds':
      rings(10, (i) => ellipse(44 + i * 8, 50, 30, 35));
      node(14, 50); node(80, 50); node(146, 50);
      break;
    case 'orbit':
      rings(5, (i) => ellipse(80, 50, 10 + i * 7, 6 + i * 6, -31));
      curve('M41 74 121 23'); node(41, 74); node(121, 23); node(80, 50);
      break;
    case 'wave':
      rings(5, (i) => {
        const rise = 24 + i * 7;
        curve(`M24 50 C43 ${50 - rise} 61 ${50 - rise} 80 50 S117 ${50 + rise} 136 50`);
      });
      node(24, 50); node(80, 50); node(136, 50);
      break;
    case 'rings':
      rings(5, (i) => ellipse(80, 70 - i * 4, 7 + i * 6, 8 + i * 8));
      curve('M34 77h92'); node(34, 77); node(80, 77); node(126, 77);
      break;
    case 'address':
      curve('M36 21 H65 A14 14 0 0 1 79 35 V42 A14 14 0 0 1 65 56 H46 L34 65 V56 A14 14 0 0 1 22 42 V35 A14 14 0 0 1 36 21Z');
      curve('M95 44 H124 A14 14 0 0 1 138 58 V65 A14 14 0 0 1 126 79 V88 L114 79 H95 A14 14 0 0 1 81 65 V58 A14 14 0 0 1 95 44Z');
      curve('M36 38.5 H65 M95 61.5 H124');
      break;
    case 'overlap':
      ellipse(62, 50, 30, 29); ellipse(98, 50, 30, 29);
      ellipse(80, 50, 7, 15);
      node(32, 50); node(80, 50); node(128, 50);
      break;
    case 'mesh':
    case 'globe':
      rings(5, (i) => ellipse(80, 50, 9 + i * 5, 33, 26));
      rings(5, (i) => ellipse(80, 35 + i * 7, 25 - Math.abs(i - 2) * 2, 8, -20));
      if (kind === 'globe') { curve('m100 31 25-3'); node(125, 28); }
      break;
    case 'atom':
      [0, 60, -60].forEach((angle) => ellipse(80, 50, 39, 13, angle));
      [[41, 50], [119, 50], [61, 17], [99, 17], [61, 83], [99, 83]].forEach(([x, y]) => node(x, y));
      break;
    case 'pyramid':
      rings(7, (i) => curve(`M80 17L${42 + i * 5} ${79 - i * 2}H${118 - i * 5}Z`));
      node(42, 79); node(118, 79); node(80, 17);
      break;
    case 'grid':
      rings(7, (i) => add('rect', { x: 47 + i * 4, y: 17 + i * 4, width: 66 - i * 8, height: 66 - i * 8 }));
      [[47, 17], [47, 83], [113, 17], [113, 83]].forEach(([x, y]) => { curve(`M80 50 ${x} ${y}`); node(x, y); });
      break;
    case 'hourglass':
      ellipse(80, 18, 35, 7); ellipse(80, 82, 35, 7);
      rings(7, (i) => curve(`M${45 + i * 10} 18 Q80 40 80 50 T${115 - i * 10} 82`));
      node(45, 18); node(115, 18); node(45, 82); node(115, 82);
      break;
  }
  return svg;
}
