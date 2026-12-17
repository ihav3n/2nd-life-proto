import { mountDemoReply } from '../../shared/conversation/demo-reply.js';
import { makeTalkMessage, mountTalkStage } from '../../shared/conversation/talk-stage.js';
import { playTypedLine } from '../../shared/conversation/typing.js';

const guideName = 'э́мси';
const examples = [
  ['Мне трудно отказывать, даже когда у меня нет сил.', 'Кому вам было трудно отказать в последний раз?'],
  ['На работе. Коллега попросил взять ещё одну срочную задачу.', 'Что вам тогда хотелось ему ответить?'],
  ['Я могу помочь завтра. Сегодня у меня уже нет времени.', 'Как вам звучит этот ответ, если произнести его вслух?'],
];
const practiceExample = ['Хочу понять, почему мне было трудно сказать прямо.', 'В какой момент разговора вы это почувствовали?'];

function guideMessage(text) {
  const message = makeTalkMessage(guideName, text);
  message.querySelector('.talk-author').classList.add('talk-author--brand');
  return message;
}

export function mountReflectionChat({ onDive, onConversationChange }) {
  const screen = document.getElementById('reflection-screen');
  const welcome = document.getElementById('reflection-welcome');
  const start = document.getElementById('reflection-start');
  const transcript = document.getElementById('reflection-transcript');
  const draft = document.getElementById('reflection-draft');
  const composer = document.getElementById('reflection-composer');
  const input = composer.querySelector('textarea');
  const footer = composer.closest('.reflection-footer');
  const stage = mountTalkStage(screen, transcript);
  let state = 'welcome';
  let withdrawingChat = false;
  let step = 0;
  let reviewing = false;

  const greeting = guideMessage('Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  const question = document.createElement('p');
  question.className = 'talk-line reflection-greeting-question';
  question.textContent = 'С чего хочется начать?';
  greeting.append(question);
  document.getElementById('reflection-welcome-copy').append(greeting.cloneNode(true));
  let latest = greeting;
  let recentReply;

  function paint() {
    screen.dataset.state = state;
    welcome.hidden = state === 'chat';
    welcome.inert = state !== 'welcome';
    const showConversation = state === 'chat' || (state === 'leaving' && withdrawingChat);
    const enteringWithInput = state === 'entering' && input;
    transcript.hidden = !showConversation;
    transcript.inert = state !== 'chat';
    footer.hidden = !showConversation && !enteringWithInput;
    footer.inert = state !== 'chat' && !enteringWithInput;
    onConversationChange(state === 'entering' || state === 'chat');
  }

  function enter(instant = false) {
    if (state !== 'welcome') return;
    state = 'entering';
    paint();
    // iOS needs focus within the original tap, before the dive animation completes.
    if (input) demoReply.focusInput();
    else screen.focus({ preventScroll: true });
    onDive(true, () => {
      state = 'chat';
      paint();
      stage.present(latest, recentReply, { animate: false });
      if (!input) demoReply.open();
    }, instant);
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

  const example = () => reviewing ? practiceExample : examples[Math.min(step, examples.length - 1)];
  const demoReply = mountDemoReply({
    screen,
    composer,
    draft,
    snapshot: stage.snapshot,
    getExample: () => example()[0],
    onSubmit(text, before) {
      stage.remember(recentReply, latest);
      recentReply = makeTalkMessage('Вы', text);
      const reply = example()[1];
      latest = guideMessage(reply);
      playTypedLine(latest.querySelector('.talk-line'), reply, { role: 'speaker', maxDuration: 1250 });
      stage.present(latest, recentReply, { before, fromDraft: draft });
      if (reviewing) reviewing = false;
      else step += 1;
    },
    onLayout(change, before) {
      if (change === 'open') stage.present(draft, latest, { before });
      else if (change === 'close') stage.present(latest, recentReply, { before });
      else stage.align();
    },
  });

  if (input) transcript.addEventListener('click', () => input.blur());
  start.addEventListener('click', () => enter());
  screen.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    returnToWelcome();
  });

  return {
    prepare() { enter(true); },
    show(focus) {
      state = 'welcome';
      paint();
      if (focus) screen.focus({ preventScroll: true });
    },
    activateTab() {
      if (state === 'welcome') start.focus({ preventScroll: true });
      else returnToWelcome();
    },
    review(title) {
      stage.remember(recentReply, latest);
      recentReply = undefined;
      latest = guideMessage(`Последняя практика — «${title}». К какому моменту разговора хочется вернуться?`);
      reviewing = true;
      enter();
    },
    hide() {
      state = 'welcome';
      demoReply.close(false, false);
    },
  };
}
