import { mountModeEntity } from './src/ModeEntity.jsx';

const promptForBoundary = 'Кому вы в последний раз хотели сказать «нет», но всё же согласились?';

function makeMessage(speaker, text, isUser = false) {
  const message = document.createElement('div');
  message.className = 'reflection-message';
  if (isUser) message.classList.add('reflection-message--user');
  const label = document.createElement('p');
  label.className = 'reflection-message-speaker';
  label.textContent = speaker;
  const copy = document.createElement('p');
  copy.textContent = text;
  message.append(label, copy);
  return message;
}

export function mountReflectionChat({ shell, mode, onBack, onPractice, onAmbientChange, getLastCase }) {
  const screen = document.getElementById('reflection-screen');
  const header = document.getElementById('reflection-header');
  const title = document.getElementById('reflection-title');
  const transcript = document.getElementById('reflection-transcript');
  const messages = document.getElementById('reflection-messages');
  const artwork = document.getElementById('reflection-entity');
  const actions = document.getElementById('reflection-actions');
  const practiceAction = actions.querySelector('[data-reflection-action="practice"]');
  const composer = document.getElementById('reflection-composer');
  const input = document.getElementById('reflection-input');
  const send = document.getElementById('reflection-send');
  const background = document.getElementById('reflection-background');
  const viewport = window.visualViewport;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let started = false;
  let ambient = false;
  let entity;

  const greeting = makeMessage('uptou', 'Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  const question = document.createElement('p');
  question.className = 'reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  messages.append(greeting);

  function resizeForKeyboard() {
    const typing = !screen.hidden && !ambient && document.activeElement === input;
    const keyboard = typing && viewport && viewport.scale < 1.1 && window.innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-reflection-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--reflection-viewport-height', `${Math.round(viewport.height)}px`);
    else shell.style.removeProperty('--reflection-viewport-height');
  }

  function scrollToLatest() {
    transcript.scrollTop = transcript.scrollHeight;
  }

  function paint() {
    const typing = document.activeElement === input;
    screen.dataset.state = ambient ? 'ambient' : typing ? 'typing' : started ? 'messages' : 'greeting';
    header.inert = transcript.inert = composer.inert = actions.inert = ambient;
    actions.hidden = started || typing;
    send.disabled = !input.value.trim();
    background.setAttribute('aria-label', ambient ? 'Вернуться к разговору' : 'Свернуть разговор');
    resizeForKeyboard();
  }

  function setAmbient(value, focus = false) {
    ambient = value;
    if (ambient) input.blur();
    paint();
    onAmbientChange(ambient);
    if (focus) (ambient ? background : title).focus({ preventScroll: true });
  }

  function appendMessages(...entries) {
    started = true;
    messages.append(...entries);
    paint();
    scrollToLatest();
    if (reducedMotion.matches) return;
    const easing = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
    entries.forEach((entry, index) => entry.animate([
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'none' },
    ], { delay: index * 65, duration: 230, easing, fill: 'backwards' }));
  }

  function sendMessage(text, reply) {
    input.value = '';
    if (document.activeElement === send) input.focus({ preventScroll: true });
    appendMessages(makeMessage('Вы', text, true), makeMessage('uptou', reply));
  }

  document.getElementById('reflection-back').addEventListener('click', onBack);
  background.addEventListener('click', (event) => setAmbient(!ambient, event.detail === 0));
  input.addEventListener('input', paint);
  input.addEventListener('focus', () => {
    paint();
    scrollToLatest();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!send.disabled) composer.requestSubmit();
  });
  send.addEventListener('pointerdown', (event) => {
    if (document.activeElement === input) event.preventDefault();
  });
  input.addEventListener('blur', paint);
  viewport?.addEventListener('resize', () => {
    const nearLatest = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 24;
    resizeForKeyboard();
    if (nearLatest) scrollToLatest();
  });
  screen.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (document.activeElement === input) input.blur();
    else setAmbient(!ambient, true);
  });
  composer.addEventListener('submit', (event) => {
    event.preventDefault();
    const draft = input.value.trim();
    if (!draft || ambient) return;
    const reply = /трудно\s+отказать/i.test(draft) ? promptForBoundary : 'Что в этом для вас сейчас самое важное?';
    sendMessage(draft, reply);
  });
  actions.querySelector('[data-reflection-action="vent"]').addEventListener('click', () => {
    appendMessages(makeMessage('uptou', 'Я слушаю. Расскажите, что случилось.'));
    input.focus({ preventScroll: true });
  });
  practiceAction.addEventListener('click', (event) => {
    const lastCase = getLastCase();
    if (!lastCase) {
      onPractice();
      return;
    }
    sendMessage(event.currentTarget.firstChild.textContent.trim(), `Последняя практика — «${lastCase.title}». К какому моменту разговора хочется вернуться?`);
    title.focus({ preventScroll: true });
  });

  return {
    show(focus) {
      screen.hidden = false;
      practiceAction.textContent = getLastCase() ? 'Разобрать последнюю практику' : 'Перейти к практике';
      if (!entity) {
        entity = mountModeEntity(artwork, mode);
        entity.paint(reducedMotion.matches);
      }
      setAmbient(false, focus);
      scrollToLatest();
    },
    restore() { setAmbient(false, true); },
    hide() {
      if (screen.hidden) return;
      screen.hidden = true;
      input.blur();
      entity?.dispose();
      entity = undefined;
      resizeForKeyboard();
    },
  };
}
