const promptForBoundary = 'Кому вы в последний раз хотели сказать «нет», но всё же согласились?';

function makeMessage(speaker, text, isUser = false) {
  const message = document.createElement('div');
  message.className = 'reflection-message';
  if (isUser) message.classList.add('reflection-message--user');
  const label = document.createElement('p');
  label.className = 'talk-author';
  label.textContent = speaker;
  const copy = document.createElement('p');
  copy.className = 'talk-line';
  copy.textContent = text;
  message.append(label, copy);
  return message;
}

function revealLine(line) {
  const full = line.textContent;
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const announcement = document.createElement('span');
  announcement.className = 'sr-only';
  announcement.textContent = full;
  const characters = Array.from(full);
  const height = line.getBoundingClientRect().height;
  line.style.minHeight = `${height}px`;
  line.replaceChildren(visual, announcement);
  const started = performance.now();
  const duration = Math.min(1150, characters.length * 22);
  function frame(now) {
    const end = Math.min(characters.length, Math.ceil((now - started) / duration * characters.length));
    visual.textContent = characters.slice(0, end).join('');
    if (end < characters.length) requestAnimationFrame(frame);
    else {
      line.textContent = full;
      line.style.removeProperty('min-height');
    }
  }
  requestAnimationFrame(frame);
}

export function mountReflectionChat({ onArtworkLayout, onPractice, getLastCase }) {
  const screen = document.getElementById('reflection-screen');
  const transcript = document.getElementById('reflection-transcript');
  const messages = document.getElementById('reflection-messages');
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
  question.className = 'talk-line reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  messages.append(greeting);

  function scrollToLatest() {
    transcript.scrollTop = transcript.scrollHeight;
  }

  function paint() {
    const typing = document.activeElement === input;
    screen.dataset.state = ambient ? 'ambient' : typing ? 'typing' : started ? 'messages' : 'greeting';
    transcript.inert = composer.inert = actions.inert = ambient;
    actions.hidden = started || typing;
    if (typing) scrollToLatest();
    send.disabled = !input.value.trim();
    background.setAttribute('aria-label', ambient ? 'Вернуться к разговору' : 'Свернуть разговор');
    onArtworkLayout();
  }

  function setAmbient(value, focus = false) {
    ambient = value;
    if (ambient) input.blur();
    paint();
    if (focus) (ambient ? background : screen).focus({ preventScroll: true });
  }

  function appendMessages(...entries) {
    started = true;
    messages.append(...entries);
    paint();
    scrollToLatest();
    if (reducedMotion.matches) return;
    const incoming = entries.at(-1)?.querySelector('.talk-line');
    if (!incoming || entries.at(-1).classList.contains('reflection-message--user')) return;
    revealLine(incoming);
  }

  function sendMessage(text, reply) {
    input.value = '';
    if (document.activeElement === input) input.blur();
    if (document.activeElement === send) screen.focus({ preventScroll: true });
    appendMessages(makeMessage('Вы', text, true), makeMessage('uptou', reply));
  }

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
    if (nearLatest && !screen.hidden) requestAnimationFrame(scrollToLatest);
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
    screen.focus({ preventScroll: true });
  });

  return {
    show(focus) {
      practiceAction.textContent = getLastCase() ? 'Разобрать последнюю практику' : 'Перейти к практике';
      setAmbient(false, focus);
      scrollToLatest();
    },
    restore() { setAmbient(false, true); },
    hide() {
      if (screen.hidden) return;
      input.blur();
    },
  };
}
