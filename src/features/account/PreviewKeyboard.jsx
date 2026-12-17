import { useLayoutEffect, useState } from 'react';
import { isTestFrame } from '../../preview/preview-environment.js';
import './preview-keyboard.css';

const layouts = {
  en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  ru: ['йцукенгшщзхъ', 'фывапролджэё', 'ячсмитьбю'],
  symbols: ['1234567890', '-/:;()&@_', '.,?!+\'№'],
};
const dialLetters = ['', '', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];

export function PreviewKeyboard({ step, inputRef }) {
  const [display, setDisplay] = useState(false);
  useLayoutEffect(() => {
    const query = window.matchMedia(isTestFrame() ? '(pointer: fine)' : '(pointer: fine) and (min-width: 860px)');
    const update = () => setDisplay(query.matches && !navigator.maxTouchPoints);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  if (!display || !['email', 'name', 'code', 'age'].includes(step)) return null;
  return <Keyboard key={step} step={step} inputRef={inputRef} />;
}

function Keyboard({ step, inputRef }) {
  const numeric = step === 'code' || step === 'age';
  const [language, setLanguage] = useState(step === 'name' ? 'ru' : 'en');
  const [shift, setShift] = useState(step === 'name');
  const [symbols, setSymbols] = useState(false);
  const rows = layouts[symbols ? 'symbols' : language];

  useLayoutEffect(() => {
    if (step !== 'name') return;
    const input = inputRef.current;
    if (!input) return;
    const updateShift = () => setShift(!input.value || input.value.endsWith(' '));
    updateShift();
    input.addEventListener('input', updateShift);
    return () => input.removeEventListener('input', updateShift);
  }, [step, inputRef]);

  function press(key) {
    const input = inputRef.current;
    if (!input || input.disabled || input.readOnly) return;
    if (key === 'enter') return input.form?.requestSubmit();
    if (key === 'shift') return setShift(!shift);
    if (key === 'symbols') return setSymbols(!symbols);
    if (key === 'language') {
      setSymbols(false);
      return setLanguage(language === 'ru' ? 'en' : 'ru');
    }

    const value = input.value;
    const end = input.selectionEnd ?? value.length;
    let start = input.selectionStart ?? end;
    if (key === 'delete' && start === end && start > 0) {
      start -= Array.from(value.slice(0, start)).at(-1).length;
    }
    const text = key === 'delete' ? '' : key === 'space' ? ' ' : key;
    const next = value.slice(0, start) + text + value.slice(end);
    if (input.maxLength >= 0 && next.length > input.maxLength) return;

    // Use the native setter so React detects the update on the input event.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, next);
    if (input.selectionStart !== null) input.setSelectionRange(start + text.length, start + text.length);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (step === 'email') setShift(false);
  }

  function button(key, label, content, pressed) {
    return (
      <button key={key} type="button" tabIndex={-1} data-action={key.length > 1 ? key : undefined}
        aria-label={label} aria-pressed={pressed} onClick={() => press(key)}>
        {content ?? key}
      </button>
    );
  }

  const lettersKey = language === 'ru' ? 'АБВ' : 'ABC';
  const remove = button('delete', 'Удалить символ', (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4H20Q22 4 22 6V18Q22 20 20 20H9L2 12Z M11 9L17 15M17 9L11 15" />
    </svg>
  ));
  const enter = button('enter', 'Ввод', (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M9 5L15 12L9 19" />
    </svg>
  ));

  return (
    <div className="preview-keyboard" role="group" aria-label="Экранная клавиатура"
      data-numeric={numeric || undefined} data-language={symbols ? 'symbols' : language}
      onPointerDown={event => event.preventDefault()}>
      {numeric ? <>
        {dialLetters.slice(1).map((letters, index) => {
          const digit = String(index + 1);
          return button(digit, digit, <>{digit}<small aria-hidden="true">{letters || '\u00a0'}</small></>);
        })}
        {enter}{button('0')}{remove}
      </> : <>
        {rows.map((row, index) => (
          <div className="preview-keyboard-row" key={row}>
            {index === 2 && !symbols && button('shift', 'Верхний регистр', (
              <svg viewBox="0 0 24 24" fill={shift ? 'currentColor' : 'none'} stroke="currentColor"
                strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3L2 13H7V21H17V13H22Z" />
              </svg>
            ), shift)}
            {[...row].map(char => button(shift ? char.toUpperCase() : char))}
            {index === 2 && remove}
          </div>
        ))}
        <div className="preview-keyboard-row">
          {button('symbols', symbols ? lettersKey + ' — буквы' : '123 — цифры и знаки', symbols ? lettersKey : '123')}
          {button('language', language === 'ru' ? 'EN — английская раскладка' : 'RU — русская раскладка', language === 'ru' ? 'EN' : 'RU')}
          {step === 'email' && button('@')}
          {button('space', 'Пробел', '')}
          {step === 'email' && button('.')}
          {enter}
        </div>
      </>}
    </div>
  );
}
