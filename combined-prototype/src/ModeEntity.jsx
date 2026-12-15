import { createRoot } from 'react-dom/client';
import Orb from './Orb.tsx';
import { createCloudView } from './cloud-rotation.js';
import preset from '../presets/color-drop-2.json';

export function mountModeEntity(element, { colors, pose = [0, 0] }) {
  const root = createRoot(element);
  const view = createCloudView();
  view.turn(...pose);
  return {
    paint(paused) {
      root.render(
        <Orb size="100%" {...preset.settings} colors={colors} lighting={preset.lighting}
          transition={preset.transition} rotation={preset.rotation} view={view} paused={paused} />,
      );
    },
    dispose() { root.unmount(); },
  };
}

export function createModeArtwork() {
  const materials = new Map();

  return function placeArtwork(anchor, mode) {
    let material = materials.get(mode.id);
    if (!material) {
      material = document.createElement('span');
      material.className = 'mode-material';
      material.style.setProperty('--entity-fallback', mode.fallback);
      material.setAttribute('aria-hidden', 'true');
      anchor.append(material);
      mountModeEntity(material, mode).paint(false);
      materials.set(mode.id, material);
    } else if (material.parentElement !== anchor) {
      anchor.append(material);
    }
    return material;
  };
}
