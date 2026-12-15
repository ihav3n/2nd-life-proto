import { playTypedLine } from './typing.js';
import { fadeAway, fadeIn } from '../visual-fade.js';

export function mountDemoReply({ screen, composer, draft, getExample, snapshot, onSubmit, onLayout }) {
  composer.append(document.getElementById('demo-reply-template').content.cloneNode(true));
  const opener = composer.querySelector('.talk-reply');
  const panel = composer.querySelector('.talk-keyboard-panel');
  const keyboard = composer.querySelector('.talk-keyboard');
  const send = composer.querySelector('.talk-send');
  const line = draft.querySelector('.talk-line');
  const tabs = screen.closest('.space-shell').querySelector('.space-tabs');
  let answer = '';
  let cancelTyping;

  function open() {
    if (!panel.hidden) return;
    const before = snapshot();
    fadeAway(opener, screen);
    screen.setAttribute('data-composing', '');
    tabs.inert = true;
    opener.hidden = true;
    panel.hidden = false;
    draft.hidden = false;
    fadeIn(panel, 225);
    keyboard.focus({ preventScroll: true });
    onLayout('open', before);
  }

  function close(restoreFocus = false, notify = true) {
    if (panel.hidden) return;
    const before = snapshot();
    fadeAway(panel, screen);
    cancelTyping?.();
    cancelTyping = undefined;
    answer = '';
    draft.hidden = true;
    line.textContent = '';
    line.removeAttribute('aria-busy');
    send.disabled = true;
    keyboard.removeAttribute('aria-disabled');
    panel.hidden = true;
    opener.hidden = false;
    screen.removeAttribute('data-composing');
    tabs.inert = false;
    fadeIn(opener);
    if (restoreFocus) opener.focus({ preventScroll: true });
    if (notify) onLayout('close', before);
    return before;
  }

  opener.addEventListener('click', open);
  composer.querySelector('.talk-cancel').addEventListener('click', () => close(true));
  screen.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.preventDefault();
    close(true);
  });
  keyboard.addEventListener('click', () => {
    if (panel.hidden || answer) return;
    const example = getExample();
    if (!example) return;
    answer = example;
    draft.hidden = false;
    keyboard.setAttribute('aria-disabled', 'true');
    cancelTyping = playTypedLine(line, answer, {
      role: 'user',
      maxDuration: 1700,
      onFinish() {
        send.disabled = false;
        if (document.activeElement === keyboard) send.focus({ preventScroll: true });
      },
    });
    onLayout('type');
  });
  send.addEventListener('click', () => {
    if (send.disabled || !answer) return;
    const reply = answer;
    const keepFocus = send.matches(':focus-visible');
    onSubmit(reply, close(false, false));
    if (keepFocus && !opener.closest('[hidden], [inert]')) opener.focus({ preventScroll: true });
  });

  return { open, close };
}
