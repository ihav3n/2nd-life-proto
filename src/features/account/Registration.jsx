import { useLayoutEffect, useRef, useState } from 'react';
import { NavIcon } from '../../shared/NavIcon.jsx';
import { demoCode, getIdentity, saveIdentity, validateAnswer } from './identity.js';
import { Providers } from './Providers.jsx';

const prompts = {
  email: { title: 'Какая у тебя почта?', placeholder: 'Адрес почты', autoComplete: 'email', maxLength: 254 },
  code: { title: 'Введи код', placeholder: '000000', autoComplete: 'one-time-code' },
  name: { title: 'Как я могу к тебе обращаться?', placeholder: 'Твоё имя', autoComplete: 'nickname', maxLength: 48 },
  age: { title: 'Сколько тебе лет?', placeholder: 'Возраст', autoComplete: 'off', maxLength: 3 },
};

export function Registration({ navigate }) {
  const [step, setStep] = useState('welcome');
  const [draft, setDraft] = useState({});
  const [error, setError] = useState('');
  const title = useRef(null);
  const input = useRef(null);
  const prompt = prompts[step];
  const numeric = step === 'code' || step === 'age';
  const done = step === 'done';

  useLayoutEffect(() => {
    if (!title.current.closest('[hidden]')) (input.current ?? title.current).focus({ preventScroll: true });
    const viewport = window.visualViewport;
    if (!viewport || !prompt) return;
    const page = title.current.closest('.signup');
    function resize() {
      if (viewport.scale < 1.1) page.style.height = viewport.height + 'px';
    }
    resize();
    viewport.addEventListener('resize', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      page.style.removeProperty('height');
    };
  }, [step, prompt]);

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
    setDraft({ provider, email, name: getIdentity().name ?? '' });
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
    <section className="space-view signup" id="signup" data-scene-panel="signup" hidden
      data-step={step} aria-labelledby="signup-title"
      onKeyDown={event => { if (event.key === 'Escape') back(); }}>
      <header>
        {prompt && <button type="button" className="icon-button" aria-label="Назад" onClick={back}>
          <NavIcon name="back" />
        </button>}
        <button type="button" className="icon-button" aria-label="В профиль" onClick={() => exit('profile')}>
          <NavIcon name="close" />
        </button>
      </header>
      <div className="signup-stage">
        <div id="signup-art" aria-hidden="true" />
        <div className="signup-copy">
          <h1 key={step} id="signup-title" ref={title} tabIndex="-1">
            {prompt?.title ?? (done ? 'Приятно познакомиться, ' + draft.name + '!' : 'э́мси')}
          </h1>
          {step === 'welcome' && <p>Пространство для внутреннего роста</p>}
          {done && <p>Давай начнём с практики.</p>}
          {step === 'code' && <p id="signup-demo"><span>{draft.email}</span>Тестовый код {demoCode}</p>}
          {prompt && (
            <form key={step + '-form'} id="signup-form" onSubmit={submit} noValidate>
              <input ref={input} type={step === 'email' ? 'email' : 'text'}
                inputMode={numeric ? 'numeric' : step === 'email' ? 'email' : 'text'}
                autoComplete={prompt.autoComplete} autoCapitalize={step === 'name' ? 'words' : 'none'}
                enterKeyHint={step === 'age' ? 'done' : 'next'} maxLength={prompt.maxLength}
                aria-labelledby="signup-title" aria-invalid={Boolean(error)}
                aria-describedby={step === 'code' ? 'signup-demo signup-error' : 'signup-error'}
                placeholder={prompt.placeholder} value={draft[step] ?? ''}
                onChange={event => {
                  const raw = event.target.value;
                  const value = step === 'code' ? raw.replace(/\D/g, '').slice(0, 6) : raw;
                  setDraft({ ...draft, [step]: value, ...(step === 'email' && { code: '' }) });
                  setError('');
                }} />
              <p role="alert" id="signup-error">{error}</p>
            </form>
          )}
        </div>
      </div>
      {step === 'welcome' && <Providers choose={choose} />}
      {prompt && <button type="submit" className="primary-button" form="signup-form">Далее</button>}
      {done && <button type="button" className="primary-button" onClick={() => exit('practice')}>К практике</button>}
    </section>
  );
}
