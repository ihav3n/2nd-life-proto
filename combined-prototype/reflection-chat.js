import { mountDemoReply } from './demo-reply.js';
import { playTypedLine } from './typing.js';

const guideName = 'э́мси';
const examples = [
  ['Мне трудно отказывать, даже когда у меня нет сил.', 'Кому вам было трудно отказать в последний раз?'],
  ['На работе. Коллега попросил взять ещё одну срочную задачу.', 'Что вам тогда хотелось ему ответить?'],
  ['Я могу помочь завтра. Сегодня у меня уже нет времени.', 'Как вам звучит этот ответ, если произнести его вслух?'],
];
const practiceExample = ['Хочу понять, почему мне было трудно сказать прямо.', 'В какой момент разговора вы это почувствовали?'];

function makeMessage(speaker, text, isUser = false) {
  const message = document.createElement('div');
  message.className = 'reflection-message';
  if (isUser) message.classList.add('reflection-message--user');
  const label = document.createElement('p');
  label.className = 'talk-author';
  if (speaker === guideName) label.classList.add('talk-author--brand');
  label.textContent = speaker;
  const copy = document.createElement('p');
  copy.className = 'talk-line';
  copy.textContent = text;
  message.append(label, copy);
  return message;
}

export function mountReflectionChat({ onArtworkLayout, onPractice, getLastCase }) {
  const screen = document.getElementById('reflection-screen');
  const transcript = document.getElementById('reflection-transcript');
  const messages = document.getElementById('reflection-messages');
  const actions = document.getElementById('reflection-actions');
  const practiceAction = actions.querySelector('[data-reflection-action="practice"]');
  const composer = document.getElementById('reflection-composer');
  const background = document.getElementById('reflection-background');
  let started = false;
  let ambient = false;
  let step = 0;
  let reviewing = false;

  const greeting = makeMessage(guideName, 'Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  const question = document.createElement('p');
  question.className = 'talk-line reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  messages.append(greeting);

  function scrollToLatest() {
    transcript.scrollTop = transcript.scrollHeight;
  }

  function paint() {
    const composing = screen.hasAttribute('data-composing');
    screen.dataset.state = ambient ? 'ambient' : started ? 'messages' : 'greeting';
    transcript.inert = composer.inert = actions.inert = ambient;
    actions.hidden = started || composing;
    background.setAttribute('aria-label', ambient ? 'Вернуться к разговору' : 'Свернуть разговор');
    onArtworkLayout();
  }

  function setAmbient(value, focus = false) {
    ambient = value;
    if (ambient) demoReply.close();
    paint();
    if (focus) (ambient ? background : screen).focus({ preventScroll: true });
  }

  function appendMessages(...entries) {
    started = true;
    messages.append(...entries);
    const incoming = entries.at(-1)?.querySelector('.talk-line');
    if (incoming) playTypedLine(incoming, incoming.textContent, { role: 'speaker', maxDuration: 1250 });
    paint();
    scrollToLatest();
  }

  function sendMessage(text, reply) {
    appendMessages(makeMessage('Вы', text, true), makeMessage(guideName, reply));
  }

  const example = () => reviewing ? practiceExample : examples[Math.min(step, examples.length - 1)];
  const demoReply = mountDemoReply({
    screen,
    composer,
    draft: document.getElementById('reflection-draft'),
    getExample: () => example()[0],
    onSubmit(text) {
      sendMessage(text, example()[1]);
      if (reviewing) reviewing = false;
      else step += 1;
    },
    onLayout() {
      paint();
      scrollToLatest();
    },
  });

  background.addEventListener('click', (event) => setAmbient(!ambient, event.detail === 0));
  screen.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    setAmbient(!ambient, true);
  });
  actions.querySelector('[data-reflection-action="vent"]').addEventListener('click', () => {
    appendMessages(makeMessage(guideName, 'Я слушаю. Расскажите, что случилось.'));
    demoReply.open();
  });
  practiceAction.addEventListener('click', (event) => {
    const lastCase = getLastCase();
    if (!lastCase) {
      onPractice();
      return;
    }
    reviewing = true;
    sendMessage(event.currentTarget.textContent.trim(), `Последняя практика — «${lastCase.title}». К какому моменту разговора хочется вернуться?`);
    screen.focus({ preventScroll: true });
  });

  return {
    show(focus) {
      practiceAction.textContent = getLastCase() ? 'Разобрать последнюю практику' : 'Перейти к практике';
      setAmbient(false, focus);
      scrollToLatest();
    },
    restore() { setAmbient(false, true); },
    hide: () => demoReply.close(),
  };
}
