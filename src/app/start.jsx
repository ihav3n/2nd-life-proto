import { createRoot } from 'react-dom/client';
import { createDialoguePresence } from '../entity/dialogue-presence.js';
import profile from '../entity/presets/color-drop-2.json';
import { App } from './App.jsx';
import { mountApp } from './controller.js';

export function start(container) {
  const model = createDialoguePresence(profile.personality);
  let route;
  const navigate = destination => route(destination);
  const receiveDialogue = event => model.setDialogueState(event.detail);

  // The existing scene controllers run once per document, after React commits all panels.
  function connect(shell) {
    if (!shell) return;
    window.addEventListener('dialogue:state', receiveDialogue);
    // Tab can enter from outside the shell. Virtual keyboard input should
    // not bring back focus outlines when a touch opens a dialog.
    const pointer = () => shell.setAttribute('data-pointer-navigation', '');
    const keyboard = event => {
      if (event.key === 'Tab' || event.key.startsWith('Arrow') || event.key.startsWith('Page')) {
        shell.removeAttribute('data-pointer-navigation');
      }
    };
    if (matchMedia('(pointer: coarse)').matches) pointer();
    shell.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    route = mountApp(model);
    return () => {
      window.removeEventListener('dialogue:state', receiveDialogue);
      shell.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }

  createRoot(container).render(<App onMount={connect} navigate={navigate} />);
}
