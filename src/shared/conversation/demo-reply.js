import { playTypedLine } from './typing.js';
import { fadeAway, fadeIn } from '../visual-fade.js';

function mountNativeReply({ screen, form, snapshot, onSubmit }) {
  const input = form.querySelector('textarea');
  const send = form.querySelector('.talk-send');
  const viewport = window.visualViewport;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  let settle;
  let inset = 0;
  let release;

  function stopTracking() {
    viewport?.removeEventListener('resize', scheduleViewport);
    viewport?.removeEventListener('scroll', scheduleViewport);
    clearTimeout(settle);
    cancelAnimationFrame(frame);
    frame = undefined;
    inset = 0;
    screen.removeAttribute('data-talk-keyboard');
    screen.style.removeProperty('--talk-viewport-top');
    screen.style.removeProperty('--talk-viewport-bottom');
  }

  function updateViewport() {
    frame = undefined;
    const bounds = screen.getBoundingClientRect();
    const covered = viewport.scale === 1 ? Math.max(0, bounds.height - viewport.height) : 0;
    // Safari can report the final height before it resets the scroll offset.
    const top = Math.min(covered, Math.max(0, viewport.offsetTop - bounds.top));
    const keyboard = covered > 60;
    const previous = inset;
    inset = keyboard ? covered : 0;
    screen.toggleAttribute('data-talk-keyboard', keyboard);
    screen.style.setProperty('--talk-viewport-top', top + 'px');
    screen.style.setProperty('--talk-viewport-bottom', (covered - top) + 'px');

    // Follow interactive changes directly. Ease only a discontinuous release,
    // compensating the pan immediately so the header stays under the safe area.
    if (keyboard) release?.cancel();
    if (previous > 90 && !keyboard && !reducedMotion.matches && !screen.hidden) {
      const style = getComputedStyle(screen);
      release = screen.animate([
        { paddingTop: '10px', paddingBottom: (previous + 10) + 'px' },
        { paddingTop: style.paddingTop, paddingBottom: style.paddingBottom },
      ], { duration: 230, easing: style.getPropertyValue('--dialogue-ease').trim() });
    }
    if (!keyboard && document.activeElement !== input) stopTracking();
  }

  function scheduleViewport() {
    frame ??= requestAnimationFrame(updateViewport);
  }

  input.addEventListener('focus', () => {
    if (!viewport) return;
    clearTimeout(settle);
    viewport.addEventListener('resize', scheduleViewport);
    viewport.addEventListener('scroll', scheduleViewport);
    scheduleViewport();
  });
  input.addEventListener('blur', () => {
    if (!viewport) return;
    // Blur precedes the keyboard closing. Keep observing until it settles.
    scheduleViewport();
    settle = setTimeout(stopTracking, 700);
  });

  function focusInput() {
    input.focus({ preventScroll: true });
  }

  function clear() {
    input.value = '';
    input.style.removeProperty('height');
    send.disabled = true;
  }

  input.addEventListener('input', () => {
    send.disabled = !input.value.trim();
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  });
  send.addEventListener('pointerdown', event => event.preventDefault());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const answer = input.value.trim();
    if (!answer || send.disabled || form.closest('[hidden], [inert]')) return;
    clear();
    onSubmit(answer, snapshot());
    if (form.closest('[hidden], [inert]')) input.blur();
    else focusInput();
  });

  return {
    focusInput,
    close() {
      input.blur();
      stopTracking();
      release?.cancel();
      clear();
    },
  };
}

export function mountDemoReply({ screen, composer, draft, getExample, snapshot, onSubmit, onLayout }) {
  const form = composer.querySelector('.talk-native');
  if (form) return mountNativeReply({ screen, form, snapshot, onSubmit });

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

  return { open, close, focusInput() {} };
}
