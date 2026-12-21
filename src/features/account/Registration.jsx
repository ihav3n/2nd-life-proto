import { previewScene } from '../../preview/preview-environment.js';
import { brandName, interfaceCopy } from '../../shared/interface-copy.js';
import { useLayoutEffect, useRef, useState } from 'react';
import { ActionButton } from '../../shared/ActionButton.jsx';
import { NavButton } from '../../shared/NavButton.jsx';
import { codeLength, getIdentity, saveIdentity, validateAnswer } from './identity.js';
import { PreviewKeyboard } from './PreviewKeyboard.jsx';
import { Providers } from './Providers.jsx';

const prompts = {
  email: { action: 'К вводу кода', title: 'Какая у тебя почта?', placeholder: 'Адрес почты', autoComplete: 'email', maxLength: 254 },
  code: { action: 'Дальше', title: 'Введи код из письма', placeholder: '6 цифр', autoComplete: 'one-time-code' },
  name: { action: 'Дальше', title: 'Как я могу к тебе обращаться?', placeholder: 'Твоё имя', autoComplete: 'nickname', maxLength: 48 },
  age: { action: 'Завершить регистрацию', title: 'Сколько тебе лет?', placeholder: 'Возраст', autoComplete: 'off', maxLength: 3 },
};

export function Registration({ navigate }) {
  const previewDone = previewScene() === 'signup-done';
  const [step, setStep] = useState(previewDone ? 'done' : 'welcome');
  const [draft, setDraft] = useState(previewDone ? { name: 'Саша' } : {});
  const [error, setError] = useState('');
  const panel = useRef(null);
  const title = useRef(null);
  const input = useRef(null);
  const prompt = prompts[step];
  const editing = Boolean(prompt);
  const numeric = step === 'code' || step === 'age';
  const done = step === 'done';

  useLayoutEffect(() => {
    if (!title.current.closest('[hidden]')) (input.current ?? title.current).focus({ preventScroll: true });
  }, [step]);

  // Safari can pan the visual viewport while the keyboard is open. Offset
  // just the content so the artwork stays anchored to the layout viewport.
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!editing || !viewport) return;
    const page = panel.current;
    function resize() {
      if (viewport.scale > 1.01) return;
      const top = Math.max(0, viewport.offsetTop);
      page.style.setProperty('--signup-height', (viewport.height + top) + 'px');
      page.style.setProperty('--signup-top', top + 'px');
    }
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
      page.style.removeProperty('--signup-height');
      page.style.removeProperty('--signup-top');
    };
  }, [editing]);

  function go(next) {
    setError('');
    setStep(next);
  }

  function exit(destination) {
    navigate(destination);
    setDraft({});
    go('welcome');
  }

  function choose(provider) {
    const email = provider === 'email' ? '' : provider + '@example.com';
    const { name = '', pronouns } = getIdentity();
    setDraft({ provider, email, name, pronouns });
    go(provider === 'email' ? 'email' : 'name');
  }

  function back() {
    if (!prompt) return exit('profile');
    const previous = { email: 'welcome', code: 'email', name: draft.provider === 'email' ? 'code' : 'welcome', age: 'name' };
    go(previous[step]);
  }

  function submit(event) {
    event.preventDefault();
    const value = draft[step]?.trim() ?? '';
    const message = validateAnswer(step, value);
    if (message) {
      setError(message);
      input.current.focus({ preventScroll: true });
      return;
    }
    if (step === 'age') {
      saveIdentity({ ...draft, age: Number(value) });
      setDraft({ name: draft.name.trim() });
      go('done');
      return;
    }
    go({ email: 'code', code: 'name', name: 'age' }[step]);
  }

  return (
    <section ref={panel} className="space-view signup" id="signup" data-scene-panel="signup" hidden
      data-step={step} aria-labelledby="signup-title"
      onKeyDown={event => { if (event.key === 'Escape' && !event.target.closest('dialog')) back(); }}>
      <div className="signup-background" aria-hidden="true">
        <div id="signup-art" />
      </div>
      <header>
        {prompt && <NavButton icon="back" aria-label="Назад" onClick={back}
          onPointerDown={event => event.preventDefault()} />}
        <NavButton icon="close" aria-label="В профиль" onClick={() => exit('profile')} />
      </header>
      <div className="signup-stage">
        <div className="signup-copy">
          <h1 key={step} id="signup-title" ref={title} tabIndex="-1">
            {prompt?.title ?? (done ? 'Приятно познакомиться, ' + draft.name + '!' : brandName)}
          </h1>
          {step === 'welcome' && <p>{interfaceCopy('Пространство для внутреннего роста')}</p>}
          {done && <p>{interfaceCopy('Давай начнём с практики')}</p>}
          {step === 'code' && <p id="signup-code-hint">Проверь почту и папку «Спам»</p>}
          {prompt && (
            <form id="signup-form" onSubmit={submit} noValidate>
              <div className="signup-answer">
                <input ref={input} type="text" spellCheck={false}
                  inputMode={numeric ? 'numeric' : step === 'email' ? 'email' : 'text'}
                  autoComplete={prompt.autoComplete} autoCapitalize={step === 'name' ? 'words' : 'none'}
                  enterKeyHint={step === 'age' ? 'done' : 'next'} maxLength={prompt.maxLength}
                  aria-labelledby="signup-title" aria-invalid={Boolean(error)}
                  aria-describedby={step === 'code' ? 'signup-code-hint signup-error' : 'signup-error'}
                  placeholder={prompt.placeholder} value={draft[step] ?? ''}
                  onChange={event => {
                    const raw = event.target.value;
                    const value = step === 'code' ? raw.replace(/\D/g, '').slice(0, codeLength) : raw;
                    setDraft({ ...draft, [step]: value, ...(step === 'email' && { code: '' }) });
                    setError('');
                  }} />
              </div>
              <p role="alert" id="signup-error">{error}</p>
            </form>
          )}
        </div>
      </div>
      {step === 'welcome' && <Providers choose={choose} />}
      {prompt && <ActionButton type="submit" form="signup-form"
        onPointerDown={event => event.preventDefault()}>{prompt.action}</ActionButton>}
      {done && <ActionButton onClick={() => exit('practice')}>К практике</ActionButton>}
      {prompt && <PreviewKeyboard step={step} inputRef={input} />}
    </section>
  );
}
