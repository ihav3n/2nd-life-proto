import { useEffect, useRef, useSyncExternalStore } from 'react';
import Orb from './Orb.tsx';
import profile from '../presets/color-drop-2.json';

export default function DialogueEntity({ model }) {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot, model.getSnapshot);
  const element = useRef(null);

  useEffect(() => model.observeFrames(frame => {
    if (!element.current) return;
    element.current.dataset.frame = String(frame.frame);
    element.current.dataset.clock = frame.time.toFixed(1);
    element.current.dataset.emotion = frame.emotion;
  }), [model]);

  return (
    <div ref={element} className="dialogue-entity"
      data-presence-paused={String(state.paused)} data-target-emotion={state.emotionId}
      data-presence-phase={state.phase} data-frame="0">
      <Orb className="dialogue-orb" size="100%" {...profile.settings} colors={profile.palette}
        lighting={profile.lighting} transition={profile.transition} rotation={profile.rotation}
        reactions={model} clock={model.now} paused={state.paused} />
    </div>
  );
}
