import { createRoot } from 'react-dom/client';
import Orb, { rgbToOklab } from './Orb.tsx';
import preset from '../presets/color-drop-2.json';

const silhouettes = {
  profile: [ -32, .90, .82, 49, 51, 66, 34, 61, 64, 36, 39 ],
  practice: [ -16, 1.07, .96, 53, 47, 44, 56, 41, 37, 63, 59 ],
  reflection: [ 12, .94, 1.13, 43, 57, 47, 53, 61, 45, 55, 39 ],
};
const mix = (from, to, progress) => from.map((value, index) => value + (to[index] - value) * progress);

function interpolate(from, to, progress) {
  return {
    palette: mix(from.palette, to.palette, progress),
    colors: mix(from.colors, to.colors, progress),
    silhouette: mix(from.silhouette, to.silhouette, progress),
  };
}

export function createModeArtwork() {
  const poses = new WeakMap();
  const paletteLab = new Float32Array(12);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let material;
  let current;
  let target;
  let frame = 0;

  function pose(mode) {
    if (!poses.has(mode)) {
      const colors = mode.colors.map((hex) => {
        const value = Number.parseInt(hex.slice(1), 16);
        return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
      });
      poses.set(mode, {
        palette: colors.flatMap(rgbToOklab),
        colors: colors.flat(),
        silhouette: silhouettes[mode.id],
      });
    }
    return poses.get(mode);
  }

  function paint(value) {
    current = value;
    paletteLab.set(value.palette);
    const [angle, x, y, ...radii] = value.silhouette;
    const horizontal = radii.slice(0, 4).map((radius) => radius + '%').join(' ');
    const vertical = radii.slice(4).map((radius) => radius + '%').join(' ');
    material.style.setProperty('--orb-shape', `rotate(${angle}deg) scale(${x}, ${y})`);
    material.style.setProperty('--orb-outline', `${horizontal} / ${vertical}`);
    for (let index = 0; index < 4; index += 1) {
      const color = value.colors.slice(index * 3, index * 3 + 3).map(Math.round);
      material.style.setProperty(`--orb-color-${index + 1}`, `rgb(${color.join(' ')})`);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  return function placeArtwork(anchor, mode, blend) {
    if (!material) {
      material = document.createElement('span');
      material.className = 'mode-material';
      material.setAttribute('aria-hidden', 'true');
      createRoot(material).render(<Orb size="100%" {...preset.settings} paletteLab={paletteLab}
        lighting={preset.lighting} rotation={preset.rotation} />);
    }
    if (material.parentElement !== anchor) anchor.append(material);

    if (blend) {
      stop();
      const { to, progress } = blend;
      target = progress === 0 ? mode : progress === 1 ? to : null;
      material.dataset.mode = (progress < .5 ? mode : to).id;
      paint(interpolate(pose(mode), pose(to), progress));
    } else if (target !== mode) {
      stop();
      material.dataset.mode = mode.id;
      target = mode;
      const next = pose(mode);
      if (!current || reduceMotion.matches) {
        paint(next);
      } else {
        const from = current;
        const start = performance.now();
        const tick = (now) => {
          const time = Math.min(1, (now - start) / 460);
          paint(interpolate(from, next, time * time * (3 - 2 * time)));
          frame = time < 1 ? requestAnimationFrame(tick) : 0;
        };
        frame = requestAnimationFrame(tick);
      }
    }
    return material;
  };
}
