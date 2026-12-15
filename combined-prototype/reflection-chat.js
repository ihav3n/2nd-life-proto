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

export function mountReflectionChat({ onDive, onConversationChange, onPractice, getLastCase }) {
  const screen = document.getElementById('reflection-screen');
  const welcome = document.getElementById('reflection-welcome');
  const start = document.getElementById('reflection-start');
  const transcript = document.getElementById('reflection-transcript');
  const messages = document.getElementById('reflection-messages');
  const draft = document.getElementById('reflection-draft');
  const actions = document.getElementById('reflection-actions');
  const practiceAction = actions.querySelector('[data-reflection-action="practice"]');
  const composer = document.getElementById('reflection-composer');
  const footer = composer.closest('.reflection-footer');
  let state = 'welcome';
  let withdrawingChat = false;
  let started = false;
  let step = 0;
  let reviewing = false;

  const greeting = makeMessage(guideName, 'Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  const question = document.createElement('p');
  question.className = 'talk-line reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  document.getElementById('reflection-welcome-copy').append(greeting.cloneNode(true));
  messages.append(greeting);

  function alignLatest(pin = true) {
    if (state !== 'chat') return;
    const latest = draft.hidden ? messages.lastElementChild : draft;
    const spaceAfterMessage = transcript.offsetTop + transcript.clientHeight -
      (screen.clientHeight + latest.offsetHeight) / 2;
    transcript.style.setProperty('--reflection-history-inset', `${Math.max(12, spaceAfterMessage)}px`);
    if (pin) transcript.scrollTop = transcript.scrollHeight;
  }

  const layoutObserver = new ResizeObserver(() => {
    const atLatest = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 16;
    alignLatest(atLatest);
  });
  layoutObserver.observe(transcript);
  layoutObserver.observe(messages);
  layoutObserver.observe(draft);

  function paint() {
    screen.dataset.state = state;
    welcome.hidden = state === 'chat';
    welcome.inert = state !== 'welcome';
    const showConversation = state === 'chat' || (state === 'leaving' && withdrawingChat);
    transcript.hidden = footer.hidden = !showConversation;
    transcript.inert = footer.inert = state !== 'chat';
    actions.hidden = started || screen.hasAttribute('data-composing');
    onConversationChange(state === 'entering' || state === 'chat');
  }

  function enter() {
    if (state !== 'welcome') return;
    state = 'entering';
    paint();
    screen.focus({ preventScroll: true });
    onDive(true, () => {
      state = 'chat';
      paint();
      alignLatest();
      composer.querySelector('.talk-reply').focus({ preventScroll: true });
    });
  }

  function returnToWelcome() {
    if (state === 'welcome' || state === 'leaving') return;
    withdrawingChat = state === 'chat';
    state = 'leaving';
    demoReply.close();
    paint();
    screen.focus({ preventScroll: true });
    onDive(false, () => {
      state = 'welcome';
      paint();
      start.focus({ preventScroll: true });
    });
  }

  function appendMessages(...entries) {
    started = true;
    messages.append(...entries);
    const incoming = entries.at(-1)?.querySelector('.talk-line');
    if (incoming) playTypedLine(incoming, incoming.textContent, { role: 'speaker', maxDuration: 1250 });
    paint();
    alignLatest();
  }

  function sendMessage(text, reply) {
    appendMessages(makeMessage('Вы', text, true), makeMessage(guideName, reply));
  }

  const example = () => reviewing ? practiceExample : examples[Math.min(step, examples.length - 1)];
  const demoReply = mountDemoReply({
    screen,
    composer,
    draft,
    getExample: () => example()[0],
    onSubmit(text) {
      sendMessage(text, example()[1]);
      if (reviewing) reviewing = false;
      else step += 1;
    },
    onLayout() {
      paint();
      alignLatest();
    },
  });

  start.addEventListener('click', enter);
  screen.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    returnToWelcome();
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
      state = 'welcome';
      paint();
      if (focus) screen.focus({ preventScroll: true });
    },
    activateTab() {
      if (state === 'welcome') start.focus({ preventScroll: true });
      else returnToWelcome();
    },
    hide() {
      state = 'welcome';
      demoReply.close();
    },
  };
}
