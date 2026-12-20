import { brandName, interfaceCopy } from '../../shared/interface-copy.js';
import { mountDemoReply } from '../../shared/conversation/demo-reply.js';
import { makeTalkMessage, mountTalkStage } from '../../shared/conversation/talk-stage.js';
import { playTypedLine } from '../../shared/conversation/typing.js';

const examples = [
  ['Мне трудно отказывать, даже когда у меня нет сил.', 'Кому вам было трудно отказать в последний раз?'],
  ['На работе. Коллега попросил взять ещё одну срочную задачу.', 'Что вам тогда хотелось ему ответить?'],
  ['Я могу помочь завтра. Сегодня у меня уже нет времени.', 'Как вам звучит этот ответ, если произнести его вслух?'],
];
const practiceExample = ['Хочу понять, почему мне было трудно сказать прямо.', 'В какой момент разговора вы это почувствовали?'];

function guideMessage(text) {
  return makeTalkMessage(brandName, interfaceCopy(text));
}

export function mountReflectionChat({ onDive, onConversationChange }) {
  const screen = document.getElementById('reflection-screen');
  const welcome = document.getElementById('reflection-welcome');
  const start = document.getElementById('reflection-start');
  const transcript = document.getElementById('reflection-transcript');
  const stream = document.getElementById('reflection-stream');
  const archive = document.getElementById('reflection-archive');
  const list = archive.querySelector('ol');
  const historyOpen = document.getElementById('reflection-archive-open');
  const historyBack = document.getElementById('reflection-archive-back');
  const draft = document.getElementById('reflection-draft');
  const composer = document.getElementById('reflection-composer');
  const input = composer.querySelector('textarea');
  const footer = composer.closest('.reflection-footer');
  const stage = mountTalkStage(screen, transcript);
  let state = 'welcome';
  let withdrawingChat = false;
  let step = 0;
  let reviewing = false;
  let turn = 0;
  let emotionId = 'Neutral';
  let requestedHistoryFocus;

  function publishState(phase) {
    screen.dataset.phase = phase;
    if (phase === 'idle') {
      turn = 0;
      emotionId = 'Neutral';
    }
    window.dispatchEvent(new CustomEvent('dialogue:state', {
      detail: {
        scenario: 'reflection', session: 'reflection', phase, turn, emotionId,
        speaker: phase === 'speaking' ? 'guide' : phase === 'user' ? 'user' : null,
        paused: phase === 'idle',
      },
    }));
  }

  const greeting = guideMessage('Здесь можно говорить как есть.\nЯ выслушаю без осуждения.');
  document.getElementById('reflection-welcome-copy').append(greeting);
  let latest = guideMessage('С чего хочется начать?');
  let cancelSpeech;
  let speechTimer;

  function stopSpeech() {
    clearTimeout(speechTimer);
    cancelSpeech?.();
    cancelSpeech = undefined;
  }

  function speak(message, before) {
    stopSpeech();
    publishState('speaking');
    const line = message.querySelector('.talk-line');
    const text = line.textContent;
    stage.present(message, null, { before, fromDraft: draft, recedeDuration: 320 });
    const finish = () => {
      publishState('user');
      if (!input) demoReply.open();
    };
    cancelSpeech = playTypedLine(line, text, {
      role: 'speaker', maxDuration: 2100,
      onFinish() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
        else speechTimer = setTimeout(finish, 320);
      },
    });
  }

  // Store completed pairs independently of the live region and its typing spans.
  function remember(answer) {
    const pair = document.createElement('li');
    const question = latest.querySelector('.talk-line').textContent;
    pair.append(guideMessage(question), makeTalkMessage('Вы', answer));
    list.append(pair);
    historyOpen.hidden = archive.hidden = false;
  }

  // Only the last viewport connects the archive and the current turn.
  // Leave momentum, snap positions and scrolling older replies to the browser.
  function syncHistory() {
    const height = stream.clientHeight;
    if (!height || archive.hidden) return;
    const scrollHeight = stream.scrollHeight;
    const distance = scrollHeight - height - stream.scrollTop;
    // WebKit can trap scrolling inside an archive taller than a snap page.
    stream.toggleAttribute('data-long-history', scrollHeight > height * 2 + 1);
    const progress = Math.max(0, Math.min(1, distance / height));
    stream.style.setProperty('--history-progress', progress);
    // The switches fade at opposite ends of the same scroll transition.
    historyOpen.inert = progress >= .25;
    historyBack.inert = progress <= .8;
    if (requestedHistoryFocus && !requestedHistoryFocus.inert) {
      requestedHistoryFocus.focus({ preventScroll: true });
      requestedHistoryFocus = undefined;
    }
  }
  stream.addEventListener('scroll', syncHistory);
  const historyLayout = new ResizeObserver(syncHistory);
  historyLayout.observe(stream);
  historyLayout.observe(archive);

  function scrollToTurn(behavior = 'instant') {
    stream.scrollTo({ top: stream.scrollHeight, behavior });
    if (behavior === 'instant') syncHistory();
  }

  function focusHistoryControl(control) {
    requestedHistoryFocus = control;
    if (control.inert) stream.focus({ preventScroll: true });
    else syncHistory();
  }

  function returnToTurn() {
    if (!input) focusHistoryControl(historyOpen);
    scrollToTurn('auto');
    if (input) demoReply.focusInput();
  }

  function paint() {
    screen.dataset.state = state;
    welcome.hidden = state === 'chat';
    welcome.inert = state !== 'welcome';
    const showConversation = state === 'chat' || (state === 'leaving' && withdrawingChat);
    const enteringWithInput = state === 'entering' && input;
    stream.hidden = !showConversation && !enteringWithInput;
    stream.inert = state !== 'chat' && !enteringWithInput;
    transcript.hidden = !showConversation;
    transcript.inert = state !== 'chat';
    footer.hidden = !showConversation && !enteringWithInput;
    footer.inert = state !== 'chat' && !enteringWithInput;
    if (enteringWithInput || state === 'chat') scrollToTurn();
    onConversationChange(state === 'entering' || state === 'chat');
  }

  function enter(instant = false) {
    if (state !== 'welcome') return;
    state = 'entering';
    publishState('speaking');
    paint();
    // iOS needs focus within the original tap, before the dive animation completes.
    if (input) demoReply.focusInput();
    else screen.focus({ preventScroll: true });
    onDive(true, () => {
      state = 'chat';
      paint();
      speak(latest);
    }, instant);
  }

  function returnToWelcome() {
    if (state === 'welcome' || state === 'leaving') return;
    requestedHistoryFocus = undefined;
    withdrawingChat = state === 'chat';
    stopSpeech();
    publishState('idle');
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
    snapshot: () => stage.snapshot(),
    getExample: () => example()[0],
    onSubmit(text, before) {
      remember(text);
      scrollToTurn();
      // The guide listens, explores the situation, then helps rehearse the answer.
      if (reviewing) emotionId = 'Curious';
      else if (step === 0) emotionId = 'Tender';
      else if (step === 1) emotionId = 'Focused';
      else emotionId = emotionId === 'Hopeful' ? 'Serene' : 'Hopeful';
      turn += 1;
      latest = guideMessage(example()[1]);
      speak(latest, before);
      if (reviewing) reviewing = false;
      else step += 1;
    },
    onLayout(change, before) {
      if (change === 'open') stage.present(draft, latest, { before });
      else if (change === 'close') stage.present(latest, null, { before });
      else stage.align();
    },
  });

  if (input) transcript.addEventListener('click', () => input.blur());
  historyOpen.addEventListener('click', () => {
    focusHistoryControl(historyBack);
    stream.scrollTo({ top: archive.offsetHeight - stream.clientHeight });
    syncHistory();
  });
  historyBack.addEventListener('click', returnToTurn);
  start.addEventListener('click', () => enter());
  // Consume Escape in history before the preview keyboard discards its draft.
  stream.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented ||
        stream.scrollTop + stream.clientHeight >= stream.scrollHeight - 1) return;
    event.preventDefault();
    event.stopPropagation();
    returnToTurn();
  });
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
      latest = guideMessage(`Последняя практика — «${title}». К какому моменту разговора хочется вернуться?`);
      reviewing = true;
      enter();
    },
    hide() {
      requestedHistoryFocus = undefined;
      stopSpeech();
      if (state === 'entering' || state === 'chat') publishState('idle');
      state = 'welcome';
      demoReply.close(false, false);
    },
  };
}
