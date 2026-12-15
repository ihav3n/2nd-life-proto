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
