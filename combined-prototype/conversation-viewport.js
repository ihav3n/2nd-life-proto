export function mountConversationViewport(shell, inputs, layout) {
  const viewport = window.visualViewport;

  function sync() {
    const input = document.activeElement;
    const editing = inputs.includes(input) && !input.closest('[hidden], [inert]');
    const keyboard = editing && viewport && viewport.scale < 1.1 && innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-conversation-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--conversation-height', `${Math.round(viewport.height)}px`);
    else shell.style.removeProperty('--conversation-height');
    layout();
  }

  for (const input of inputs) {
    input.addEventListener('focus', sync);
    input.addEventListener('blur', () => requestAnimationFrame(sync));
  }
  window.addEventListener('resize', sync);
  viewport?.addEventListener('resize', sync);
  return sync;
}
