import { createRoot } from 'react-dom/client';
import { createDialoguePresence } from '../entity/dialogue-presence.js';
import profile from '../entity/presets/color-drop-2.json';
import { App } from './App.jsx';
import { mountApp } from './controller.js';

export function start(container) {
  const model = createDialoguePresence(profile.personality);
  const receiveDialogue = event => model.setDialogueState(event.detail);

  // The existing scene controllers run once per document, after React commits all panels.
  function connect(shell) {
    if (!shell) return;
    window.addEventListener('dialogue:state', receiveDialogue);
    mountApp(model);
    return () => window.removeEventListener('dialogue:state', receiveDialogue);
  }

  createRoot(container).render(<App onMount={connect} />);
}
