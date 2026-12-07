import { createRoot } from 'react-dom/client';
import DialogueEntity from './DialogueEntity.jsx';
import AiResponseBeam from './AiResponseBeam.jsx';
import { createDialoguePresence } from './dialogue-presence.js';
import profile from '../presets/color-drop-2.json';

const model = createDialoguePresence(profile.personality);
const receiveDialogue = event => model.setDialogueState(event.detail);
window.addEventListener('dialogue:state', receiveDialogue);
const root = createRoot(document.getElementById('presence'));
root.render(<DialogueEntity model={model} />);
const aiResponseBeamRoot = createRoot(document.getElementById('ai-response-beam-root'));
aiResponseBeamRoot.render(<AiResponseBeam />);

// Subscribe before the first role-playing turn is published.
import('../app.js');

if (import.meta.hot) import.meta.hot.dispose(() => {
  window.removeEventListener('dialogue:state', receiveDialogue);
  root.unmount();
  aiResponseBeamRoot.unmount();
});
