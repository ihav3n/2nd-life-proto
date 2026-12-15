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

export function mountReflectionChat({ shell, onBack, onPractice, onAmbientChange, getLastCase }) {
  const screen = document.getElementById('reflection-screen');
  const header = document.getElementById('reflection-header');
  const title = document.getElementById('reflection-title');
  const transcript = document.getElementById('reflection-transcript');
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

  const greeting = makeMessage('uptou', 'Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  const question = document.createElement('p');
  question.className = 'reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  transcript.append(greeting);

  function resizeForKeyboard() {
    const typing = !screen.hidden && !ambient && document.activeElement === input;
    const keyboard = typing && viewport && viewport.scale < 1.1 && window.innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-reflection-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--reflection-viewport-height', `${Math.round(viewport.height)}px`);
    else shell.style.removeProperty('--reflection-viewport-height');
  }

  function paint() {
    const typing = document.activeElement === input;
    screen.dataset.state = ambient ? 'ambient' : typing ? 'typing' : started ? 'messages' : 'greeting';
    screen.toggleAttribute('data-started', started);
    header.inert = transcript.inert = composer.inert = actions.inert = ambient;
    actions.hidden = started || typing;
    send.disabled = !input.value.trim();
    background.setAttribute('aria-label', ambient ? 'Вернуться к разговору' : 'Свернуть разговор');
    resizeForKeyboard();
    if (!ambient) transcript.scrollTop = transcript.scrollHeight;
  }

  function setAmbient(value, focus = false) {
    ambient = value;
    if (ambient) input.blur();
    paint();
    onAmbientChange(ambient);
    if (focus) (ambient ? background : title).focus({ preventScroll: true });
  }

  function sendMessage(text, reply) {
    if (!started) {
      greeting.remove();
      started = true;
    }
    const outgoing = makeMessage('Вы', text, true);
    const incoming = makeMessage('uptou', reply);
    transcript.append(outgoing, incoming);
    if (!reducedMotion.matches) {
      const easing = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
      [outgoing, incoming].forEach((message, index) => message.animate([
        { opacity: 0, transform: 'translateY(7px)' },
        { opacity: 1, transform: 'none' },
      ], { delay: index * 75, duration: 280, easing, fill: 'backwards' }));
    }
    input.value = '';
    if (document.activeElement === input) input.blur();
    if (document.activeElement === send) title.focus({ preventScroll: true });
    paint();
  }

  document.getElementById('reflection-back').addEventListener('click', onBack);
  background.addEventListener('click', (event) => setAmbient(!ambient, event.detail === 0));
  input.addEventListener('input', paint);
  input.addEventListener('focus', paint);
  input.addEventListener('blur', paint);
  viewport?.addEventListener('resize', resizeForKeyboard);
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
    greeting.remove();
    started = true;
    transcript.append(makeMessage('uptou', 'Я слушаю. Расскажите, что случилось.'));
    input.focus({ preventScroll: true });
    paint();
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
      practiceAction.firstChild.textContent = getLastCase() ? 'Разобрать последнюю практику' : 'Перейти к практике';
      setAmbient(false, focus);
    },
    restore() { setAmbient(false, true); },
    hide() {
      if (screen.hidden) return;
      screen.hidden = true;
      input.blur();
      resizeForKeyboard();
    },
  };
}
