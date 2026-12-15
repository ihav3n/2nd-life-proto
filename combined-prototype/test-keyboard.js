import { isTestFrame } from './preview-environment.js';

const rows = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'];

export function mountTestKeyboard(shell, fields, onLayout) {
  if (!isTestFrame() && !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const keyboard = document.createElement('div');
  keyboard.className = 'test-keyboard';
  keyboard.setAttribute('role', 'group');
  keyboard.setAttribute('aria-label', 'Тестовая клавиатура');
  keyboard.hidden = true;
  let active;
  let shifted = false;

  function key(label, value, wide = false, name = label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.dataset.key = value;
    button.setAttribute('aria-label', name);
    if (wide) button.className = 'test-key-wide';
    return button;
  }

  for (const [index, letters] of rows.entries()) {
    const row = document.createElement('div');
    if (index === rows.length - 1) row.append(key('⇧', 'shift', false, 'Заглавные буквы'));
    for (const letter of letters) row.append(key(letter, letter));
    if (index === rows.length - 1) row.append(key('⌫', 'delete', false, 'Удалить букву'));
    keyboard.append(row);
  }
  const commands = document.createElement('div');
  commands.append(key('ё', 'ё'), key(',', ','), key('Пробел', ' ', true), key('.', '.'), key('Готово', 'done', false, 'Скрыть клавиатуру'));
  keyboard.append(commands);
  const letters = [...keyboard.querySelectorAll('button')].filter(n => /^[а-яё]$/u.test(n.dataset.key));

  function setShift(value) {
    shifted = value;
    keyboard.querySelector('[data-key="shift"]').setAttribute('aria-pressed', String(value));
    for (const button of letters) button.textContent = value ? button.dataset.key.toUpperCase() : button.dataset.key;
  }

  function show(input) {
    active = input;
    input.closest('.talk-dock').append(keyboard);
    keyboard.hidden = false;
    shell.dataset.testKeyboard = '';
    setShift(false);
    onLayout();
  }

  function hide() {
    active = undefined;
    keyboard.hidden = true;
    delete shell.dataset.testKeyboard;
    onLayout();
  }

  for (const field of fields) {
    field.inputMode = 'none';
    field.addEventListener('focus', () => show(field));
  }
  shell.addEventListener('focusout', () => {
    requestAnimationFrame(() => {
      if (active && document.activeElement !== active && !keyboard.contains(document.activeElement)) hide();
    });
  });
  keyboard.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button')) event.preventDefault();
  });
  keyboard.addEventListener('click', (event) => {
    const pressed = event.target.closest('button')?.dataset.key;
    if (pressed === undefined || !active) return;
    if (pressed === 'shift') { setShift(!shifted); return; }
    if (pressed === 'done') {
      active.blur();
      hide();
      return;
    }
    const input = active;
    const start = input.selectionStart, end = input.selectionEnd;
    if (pressed === 'delete') input.setRangeText('', start === end ? Math.max(0, start - 1) : start, end, 'end');
    else if (input.value.length - (end - start) < input.maxLength) input.setRangeText(shifted ? pressed.toUpperCase() : pressed, start, end, 'end');
    if (shifted) setShift(false);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
