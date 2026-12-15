import { createDialoguePresence } from './entity/dialogue-presence.js';
import profile from './entity/presets/color-drop-2.json';
import { isTestFrame } from './preview/preview-environment.js';

const query = new URLSearchParams(location.search);
const hasPointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const desktop = hasPointer && (query.get('desk') === '1' || matchMedia('(min-width: 860px)').matches);
const devPreview = import.meta.env.DEV && query.has('preview');

if (!query.has('frame') && !query.has('plain') && !devPreview && desktop) {
  import('./preview/desktop-preview.js').then(({ mountDesktopPreview }) => mountDesktopPreview());
} else {
  if (isTestFrame()) document.documentElement.dataset.previewFrame = '';
  const model = createDialoguePresence(profile.personality);
  const receiveDialogue = event => model.setDialogueState(event.detail);
  window.addEventListener('dialogue:state', receiveDialogue);

  // Subscribe before the first role-playing turn is published.
  import('./app/controller.js').then(({ mountApp }) => mountApp(model));

  if (import.meta.hot) import.meta.hot.dispose(() => {
    window.removeEventListener('dialogue:state', receiveDialogue);
  });
}
