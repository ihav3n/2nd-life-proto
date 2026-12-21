import { playTypedLine } from './typing.js';
import { fadeAway, fadeIn } from '../visual-fade.js';

// Count a hard break as a short line. Measuring wrapped lines would repeatedly
// grow and shrink the type at a wrap boundary.
function sizeReply(field, text) {
  const breaks = text.match(/\n/g)?.length ?? 0;
  const shrink = Math.min(1, Math.max(0, (text.length + breaks * 18 - 14) / 100));
  field.style.setProperty('--answer-shrink', shrink);
}

function mountNativeReply({ screen, form, draft, snapshot, onSubmit }) {
  const input = form.querySelector('textarea');
  const send = form.querySelector('.talk-send');
  const controls = screen.querySelector('.talk-header, #reflection-archive-open');
  const live = screen.querySelector('.talk-live');
  const autoSize = CSS.supports('field-sizing: content');
  const viewport = window.visualViewport;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  let settle;
  let afterPan;
  let afterFocus;
  let draftFrame;
  let inset = 0;
  let release;

  // Both layers start at the centre of the form. Move their shared centre
  // between the controls, then offset each by half the other layer's height.
  // Only translations depend on these measurements, so wrapping stays stable.
  const layout = new ResizeObserver(() => {
    const bounds = form.getBoundingClientRect();
    const top = controls.hidden ? bounds.top : controls.getBoundingClientRect().bottom;
    const bottom = send.getBoundingClientRect().top;
    const center = (top + bottom - bounds.top - bounds.bottom) / 2;
    const prompt = live.getBoundingClientRect().height;
    const answer = input.getBoundingClientRect().height;
    screen.style.setProperty('--prompt-shift', (center - answer / 2) + 'px');
    screen.style.setProperty('--answer-shift', (center + prompt / 2) + 'px');
  });

  function stopLayout() {
    layout.disconnect();
    screen.style.removeProperty('--prompt-shift');
    screen.style.removeProperty('--answer-shift');
  }

  function stopTracking() {
    stopLayout();
    for (const target of [viewport, window]) {
      target?.removeEventListener('resize', followViewport);
      target?.removeEventListener('scroll', followViewport);
    }
    clearTimeout(afterPan);
    clearTimeout(afterFocus);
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
    // A fractional page scale can round slightly above one at native zoom.
    const covered = viewport.scale <= 1.01 ? Math.max(0, bounds.height - viewport.height) : 0;
    // Safari can report the final height before it resets the scroll offset.
    const top = Math.min(covered, Math.max(0, viewport.offsetTop - bounds.top));
    const keyboard = covered > 60;
    const previous = inset;
    inset = keyboard ? covered : 0;
    screen.toggleAttribute('data-talk-keyboard', keyboard);
    screen.style.setProperty('--talk-viewport-top', top + 'px');
    screen.style.setProperty('--talk-viewport-bottom', (covered - top) + 'px');
    if (keyboard && !previous) {
      for (const node of [form, controls, send, live, input]) layout.observe(node);
    } else if (!keyboard && previous) stopLayout();

    // Follow interactive changes directly. Ease only a discontinuous release,
    // compensating the pan immediately so the header stays under the safe area.
    if (keyboard) release?.cancel();
    if (inset > previous) revealEnd();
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

  // WebKit can finish panning the page after the last viewport event.
  // Read once more when the pan settles, including a refocus with no resize.
  function followViewport() {
    scheduleViewport();
    clearTimeout(afterPan);
    afterPan = setTimeout(scheduleViewport, 160);
  }

  input.addEventListener('focus', () => {
    if (!viewport) return;
    clearTimeout(settle);
    clearTimeout(afterFocus);
    for (const target of [viewport, window]) {
      target.addEventListener('resize', followViewport);
      target.addEventListener('scroll', followViewport, { passive: true });
    }
    followViewport();
    afterFocus = setTimeout(scheduleViewport, 500);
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

  // WebKit can lose the last line after reflow. Preserve mid-draft selections.
  function revealEnd() {
    if (document.activeElement === input && input.value && input.selectionStart === input.value.length) {
      input.scrollTop = input.scrollHeight;
    }
  }

  function clear() {
    cancelAnimationFrame(draftFrame);
    input.value = '';
    input.style.removeProperty('--answer-shrink');
    input.style.removeProperty('height');
  }

  function fitDraft() {
    if (viewport && document.activeElement === input) scheduleViewport();
    sizeReply(input, input.value);
    if (!autoSize) {
      input.style.height = 'auto';
      input.style.height = input.scrollHeight + 'px';
    }
    cancelAnimationFrame(draftFrame);
    draftFrame = requestAnimationFrame(revealEnd);
  }

  input.addEventListener('input', fitDraft);
  send.addEventListener('pointerdown', event => event.preventDefault());
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (screen.dataset.phase !== 'user' || form.closest('[hidden], [inert]')) return;
    const answer = input.value.trim();
    if (!answer) {
      clear();
      focusInput();
      return;
    }
    const before = snapshot({ draft, input });
    clear();
    onSubmit(answer, before);
    if (form.closest('[hidden], [inert]')) input.blur();
    else focusInput();
  });

  return {
    focusInput,
    setDraft(text) {
      input.value = text;
      input.setSelectionRange(text.length, text.length);
      fitDraft();
    },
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
  if (form) return mountNativeReply({ screen, form, draft, snapshot, onSubmit });

  const opener = composer.querySelector('.talk-reply');
  const panel = composer.querySelector('.talk-keyboard-panel');
  const keyboard = composer.querySelector('.talk-keyboard');
  const send = composer.querySelector('.talk-send');
  const line = draft.querySelector('.talk-line');
  if (panel.dataset.placeholder) line.dataset.placeholder = panel.dataset.placeholder;
  const tabs = screen.closest('.space-shell').querySelector('.space-tabs');
  let answer = '';
  let cancelTyping;
  let outgoing;

  function open() {
    if (!panel.hidden) return;
    const before = snapshot();
    outgoing?.();
    outgoing = fadeAway(opener, screen);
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
    outgoing?.();
    outgoing = fadeAway(panel, screen);
    cancelTyping?.();
    cancelTyping = undefined;
    answer = '';
    send.textContent = 'Вставить пример';
    draft.hidden = true;
    line.removeAttribute('contenteditable');
    line.removeAttribute('role');
    line.removeAttribute('aria-label');
    line.textContent = '';
    line.style.removeProperty('--answer-shrink');
    line.removeAttribute('aria-busy');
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

  line.addEventListener('input', () => sizeReply(line, line.innerText));
  opener.addEventListener('click', open);
  // The stand hides its tabs while the mock keyboard is open.
  screen.querySelector('.talk-scroll').addEventListener('click', event => {
    if (!answer && !draft.contains(event.target)) close(true);
  });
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
    send.textContent = 'Отправить';
    draft.hidden = false;
    keyboard.setAttribute('aria-disabled', 'true');
    cancelTyping = playTypedLine(line, answer, {
      role: 'user',
      maxDuration: 1700,
      onProgress: text => sizeReply(line, text),
      onFinish() {
        sizeReply(line, answer);
        if (document.activeElement === keyboard) send.focus({ preventScroll: true });
      },
    });
  });
  send.addEventListener('click', () => {
    if (!answer) {
      keyboard.click();
      return;
    }
    const reply = line.isContentEditable ? line.innerText.trim() : answer;
    if (!reply) {
      line.focus({ preventScroll: true });
      return;
    }
    const keepFocus = send.matches(':focus-visible');
    onSubmit(reply, close(false, false));
    if (keepFocus && !opener.closest('[hidden], [inert]')) opener.focus({ preventScroll: true });
  });

  return {
    open,
    close,
    focusInput() {},
    setDraft(text) {
      open();
      cancelTyping?.();
      cancelTyping = undefined;
      answer = text;
      line.removeAttribute('aria-busy');
      // A starter needs a real caret even with the stand's simulated keyboard.
      line.contentEditable = 'plaintext-only';
      line.setAttribute('role', 'textbox');
      line.setAttribute('aria-label', 'Ваш ответ');
      line.textContent = text;
      keyboard.setAttribute('aria-disabled', 'true');
      send.textContent = 'Отправить';
      sizeReply(line, text);
      line.focus({ preventScroll: true });
      window.getSelection().collapse(line.firstChild, text.length);
    },
  };
}
