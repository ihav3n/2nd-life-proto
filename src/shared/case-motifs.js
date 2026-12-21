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
      curve('M33 84 C57 76 55 71 51 59 C49 53 43 47 43 35 C43 19 57 10 72 10 C88 10 98 19 98 33 C98 38 105 45 105 47 Q105 49 99 49 Q98 52 100 54 L96 56 Q100 58 98 59 C95 61 101 70 91 70 Q85 70 78 68 Q76 79 89 85');
      curve('M64 42 C56 34 52 49 63 53 M87 54 Q89 57 96 56');
      curve('M76 39 Q83 45 91 39');
      curve('M114 49 Q119 56 114 63');
      curve('M122 43 Q132 56 122 69');
      break;
    case 'birds': {
      const bird = svgElement('g');
      bird.append(
        svgElement('path', { d: 'M34 40 C37 23 58 24 63 39 Q67 51 76 63 C50 74 30 64 34 40Z' }),
        svgElement('path', { d: 'M35 37 L24 43 L34 45 M48 66 V75 M55 67 V75 M44 48 Q47 61 63 59' }),
        svgElement('circle', { cx: 43, cy: 38, r: 2.2, fill: 'currentColor', stroke: 'none' }),
      );
      const other = bird.cloneNode(true);
      other.setAttribute('transform', 'translate(160 0) scale(-1 1)');
      svg.append(bird, other);
      curve('M18 73 Q80 79 142 73');
      break;
    }
    case 'calendar':
      curve('M58 22 H46 Q41 22 41 27 V80 H97 Q119 75 119 53 V27 Q119 22 114 22 H102 M61 22 H99');
      curve('M41 37 H119 M95 80 Q102 74 101 63 Q111 64 119 55');
      curve('M52 22 C50 9 60 9 60 22 V28 M92 22 C90 9 100 9 100 22 V28');
      node(60, 28, 2); node(100, 28, 2);
      curve('M69 48 L87 66 M87 48 L69 66');
      break;
    case 'soup':
      ellipse(80, 48, 44, 7);
      curve('M36 48 Q42 70 66 76 V80 Q80 84 94 80 V76 Q118 70 124 48');
      curve('M66 76 Q80 80 94 76');
      curve('M64 36 C55 27 72 25 64 16');
      curve('M80 32 C71 22 88 20 80 10');
      curve('M96 36 C87 27 104 25 96 16');
      break;
    case 'evening':
      curve('M83 15 A32 32 0 1 0 110 61 A32 32 0 0 1 83 15Z');
      curve('M105 21 Q105 32 94 32 Q105 32 105 43 Q105 32 116 32 Q105 32 105 21Z');
      node(122, 48, 2); node(43, 25, 1.7); node(91, 48, 1.5);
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
