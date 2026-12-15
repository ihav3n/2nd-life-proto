import { createRoot } from 'react-dom/client';
import Orb from './Orb.tsx';
import preset from '../presets/color-drop-2.json';

export function createModeArtwork() {
  let material;
  let root;
  let currentMode;

  return function placeArtwork(anchor, mode) {
    if (!material) {
      material = document.createElement('span');
      material.className = 'mode-material';
      material.setAttribute('aria-hidden', 'true');
      root = createRoot(material);
    }
    if (material.parentElement !== anchor) anchor.append(material);
    if (currentMode !== mode) {
      currentMode = mode;
      material.dataset.mode = mode.id;
      mode.colors.forEach((color, index) => material.style.setProperty(`--orb-color-${index + 1}`, color));
      root.render(<Orb size="100%" {...preset.settings} colors={mode.colors} lighting={preset.lighting}
        transition={{ ...preset.transition, duration: .46 }} rotation={preset.rotation} />);
    }
    return material;
  };
}
