import { createEntityReactions } from './entity-reactions.js';
import { emotionCatalog } from './emotion-map.js';

const emotionIds = new Set(emotionCatalog.map(emotion => emotion.id));

export const dialogueEmotions = {
  neutral: 'Neutral',
  uncertain: 'Conflicted',
  sadness: 'Sad',
  irritation: 'Irritated',
  trust: 'Trusting',
};

// One logical clock freezes shader phase, rotation and expression together.
export function createDialoguePresence(personality, wallClock = () => performance.now()) {
  const reactions = createEntityReactions();
  reactions.reset(personality);
  reactions.configure({ ...personality, emotionPreview: 'Neutral' });
  let state = { phase: 'speaking', turn: 0, paused: false, emotionId: 'Neutral', generation: 0, session: 0 };
  let logicalTime = 0;
  let previousWallTime = wallClock();
  let cachedFrame = null;
  let previewEmotion = '';
  let frames = 0;
  const listeners = new Set();
  const frameListeners = new Set();
  const configureEmotion = () => reactions.configure({ ...personality, emotionPreview: previewEmotion || state.emotionId });

  const now = () => {
    const wall = wallClock();
    const elapsed = Math.max(0, wall - previousWallTime);
    previousWallTime = Math.max(previousWallTime, wall);
    if (!state.paused) logicalTime += elapsed;
    return logicalTime;
  };

  function sampleFrame(time, settleEmotion) {
    if (state.paused && cachedFrame) return cachedFrame;
    cachedFrame = reactions.sample(time, settleEmotion);
    frames += 1;
    frameListeners.forEach(listener => listener({ frame: frames, time, emotion: reactions.getEmotion() }));
    return cachedFrame;
  }

  return {
    now,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot() { return state; },
    observeFrames(listener) { frameListeners.add(listener); return () => frameListeners.delete(listener); },
    setDialogueState(detail) {
      now();
      const session = detail.session ?? state.session;
      const restarted = session !== state.session || (detail.phase === 'speaking' && detail.turn === 0 && (state.turn > 0 || state.phase === 'review'));
      if (restarted || detail.phase === 'idle') { reactions.reset(personality); cachedFrame = null; }
      state = {
        phase: detail.phase,
        turn: detail.turn,
        paused: Boolean(detail.paused || detail.phase === 'review'),
        emotionId: emotionIds.has(detail.emotionId) ? detail.emotionId : dialogueEmotions[detail.emotion] || 'Neutral',
        generation: state.generation + Number(restarted),
        session,
      };
      configureEmotion();
      listeners.forEach(listener => listener());
    },
    setPreviewEmotion(id) {
      const next = emotionIds.has(id) ? id : '';
      if (next === previewEmotion) return;
      previewEmotion = next;
      cachedFrame = null;
      configureEmotion();
    },
    sample: (time = now()) => sampleFrame(time, false),
    sampleReduced: (time = now()) => sampleFrame(time, true),
    tap(x, y) { return !state.paused && reactions.tap(x, y, now()); },
    press(x, y) { return !state.paused && reactions.press(x, y, now()); },
    move(x, y) { if (!state.paused) reactions.move(x, y); },
    release() { reactions.release(); },
    getEmotion() { return reactions.getEmotion(); },
    getFrameCount() { return frames; },
  };
}
