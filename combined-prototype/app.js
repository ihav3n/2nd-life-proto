import { scenario, getHint, getConversationCheckpoint, getReplyReaction } from './scenario.js';
import { createTypingCadence } from './typing.js';
import { mountSpaces } from './spaces.js';
import { mountOnboarding } from './onboarding.js';
import { loadPortrait, savePortrait } from './profile-quiz-data.js';
import { mountProfileQuiz } from './profile-quiz.js';
import { revealSpaceElements } from './mode-flight.js';

const $ = (id) => document.getElementById(id);
const catalogPrompt = 'Какая просьба или договорённость могла бы помочь вам в этой ситуации?';
const preview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview');
const homePreview = ['home', 'cases', 'profile', 'reflection'].includes(preview);
const elements = {
  onboarding: $('onboarding'), call: $('call'), status: $('turn-status'), speaker: $('call-speaker'), mother: $('mother-line'),
  form: $('reply-form'), input: $('reply-text'), inputWrapper: $('reply-input'),
  caret: document.querySelector('.caret'), send: $('send-button'),
  sent: $('sent-line'), sentClip: $('sent-clip'), reviewButton: $('review-button'), review: $('review'),
  hint: $('hint-dialog'), hintButton: $('hint-button'),
  pause: $('pause-dialog'), conversation: $('conversation'),
  keyboard: $('keyboard-dock'), keyboardButton: $('keyboard-button'),
};

let index = 0;
let phase = 'idle';
let actorEmotion = 'Neutral';
let dialogueSession = 0;
let history = [];
let clock = null;
let clockTask = null;
let remaining = 0;
let due = 0;
let paused = true;
let replyDraft = '';
let replyState = 'empty';
let frozenSceneAnimations = [];
let hintCloseTimer = null;
let hintClosing = false;
let hintOpenFrame = null;
let dialogue = scenario;
let quizReturn = 'chooser';

function clearClock() {
  clearTimeout(clock);
  clock = null;
  clockTask = null;
  remaining = 0;
}

function schedule(task, delay) {
  clearClock();
  clockTask = task;
  remaining = delay;
  if (!paused) armClock();
}

function armClock() {
  if (!clockTask) return;
  due = performance.now() + remaining;
  clock = setTimeout(() => {
    const task = clockTask;
    clearClock();
    task();
  }, remaining);
}

function pauseClock() {
  if (paused) return;
  paused = true;
  elements.call.dataset.paused = 'true';
  if (clock !== null) {
    remaining = Math.max(0, due - performance.now());
    clearTimeout(clock);
    clock = null;
  }
}

function resumeClock() {
  if (!paused) return;
  paused = false;
  elements.call.dataset.paused = 'false';
  armClock();
}

function publishState() {
  window.dispatchEvent(new CustomEvent('dialogue:state', {
    detail: {
      scenario: dialogue.id,
      turn: index,
      phase,
      speaker: phase === 'user' ? 'user' : phase === 'speaking' ? (dialogue === scenario ? 'mother' : 'actor') : null,
      emotion: dialogue.turns[index].emotion ?? 'neutral',
      emotionId: actorEmotion,
      session: dialogueSession,
      paused,
    },
  }));
}

function render() {
  elements.call.dataset.phase = phase;
  elements.call.dataset.paused = String(paused);
  elements.call.dataset.replyState = replyState;
  elements.form.hidden = phase !== 'user';
  elements.send.hidden = phase !== 'user';
  elements.sentClip.hidden = phase !== 'responding';
  elements.reviewButton.hidden = phase !== 'complete';
  elements.hintButton.hidden = phase === 'complete';
  elements.status.textContent = phase === 'user' ? 'Ваш ход' : phase === 'responding' ? 'Вы' : phase === 'complete' ? 'Разговор завершён' : 'Говорит';
  elements.hintButton.classList.toggle('is-relevant', dialogue === scenario && index >= 4 && index <= 5 && phase === 'user');
  const canReply = phase === 'user';
  elements.keyboard.inert = !canReply;
  elements.keyboard.setAttribute('aria-hidden', String(!canReply));
  elements.keyboardButton.disabled = !canReply || replyState !== 'empty';
  elements.input.setAttribute('aria-busy', String(replyState === 'typing'));

  if (phase === 'user') {
    elements.input.value = replyDraft;
  }
  if (phase === 'responding') elements.sent.textContent = replyDraft;
  requestAnimationFrame(layoutConversation);
  publishState();
}

function layoutConversation() {
  const stageHeight = elements.conversation.clientHeight;
  const motherHeight = elements.mother.offsetHeight;
  const keyboardHeight = elements.keyboard.offsetHeight;
  const replyBottom = keyboardHeight + 94;
  // Reserve the same clear text area before and after the keyboard appears.
  // The entity stays on its own stationary plane below it at full brightness.
  const speakerCenter = Math.max(motherHeight / 2 + 24, Math.min(180, (stageHeight - replyBottom) / 2));
  const speakerSize = parseFloat(getComputedStyle(elements.mother).fontSize);
  const minimumContextScale = Math.min(1, 14 / speakerSize);
  let contextScale = Math.max(.72, minimumContextScale);
  let contextTop = 20;
  let gap = 28;
  if (stageHeight - replyBottom - (contextTop + motherHeight * contextScale + gap) < 96) {
    contextScale = Math.max(.62, minimumContextScale);
    contextTop = 8;
    gap = 16;
  }
  elements.call.style.setProperty('--keyboard-height', `${keyboardHeight}px`);
  elements.call.style.setProperty('--context-scale', contextScale);
  elements.call.style.setProperty('--speaker-center', `${speakerCenter}px`);
  elements.call.style.setProperty('--mother-lift', `${contextTop + motherHeight * contextScale / 2 - speakerCenter}px`);
  elements.call.style.setProperty('--reply-top', `${contextTop + motherHeight * contextScale + gap}px`);
  elements.call.style.setProperty('--reply-bottom', `${replyBottom}px`);
  if (phase === 'user') {
    fitReply();
    sizeReply();
  }
}

// Pick one font size for the whole prepared reply before typing starts.
function fitReply() {
  elements.input.style.fontSize = '';
  const computed = getComputedStyle(elements.input);
  const lineHeightRatio = parseFloat(computed.lineHeight) / parseFloat(computed.fontSize);
  const trackingRatio = parseFloat(computed.letterSpacing) / parseFloat(computed.fontSize);
  const measurement = document.createElement('div');
  Object.assign(measurement.style, {
    position: 'absolute', visibility: 'hidden', pointerEvents: 'none',
    width: `${elements.input.clientWidth}px`, fontFamily: computed.fontFamily,
    fontWeight: computed.fontWeight, lineHeight: String(lineHeightRatio), letterSpacing: `${trackingRatio}em`,
    whiteSpace: 'pre-wrap', overflowWrap: 'break-word',
  });
  measurement.textContent = dialogue.turns[index].reply;
  elements.conversation.append(measurement);
  let fontSize = parseFloat(computed.fontSize);
  measurement.style.fontSize = `${fontSize}px`;
  while (fontSize > 18 && measurement.offsetHeight > elements.form.clientHeight) {
    fontSize -= 1;
    measurement.style.fontSize = `${fontSize}px`;
  }
  elements.input.style.fontSize = `${fontSize}px`;
  measurement.remove();
}

// Measure an invisible copy so the caret follows the last line of a multiline reply.
function sizeReply() {
  if (elements.form.hidden) return;
  const input = elements.input;
  input.style.height = '0px';
  input.style.height = `${input.scrollHeight}px`;
  const measurement = document.createElement('div');
  const computed = getComputedStyle(input);
  elements.caret.style.fontSize = computed.fontSize;
  Object.assign(measurement.style, {
    position: 'absolute', visibility: 'hidden', pointerEvents: 'none',
    width: `${input.clientWidth}px`, font: computed.font,
    letterSpacing: computed.letterSpacing, lineHeight: computed.lineHeight,
    textAlign: computed.textAlign,
    whiteSpace: 'pre-wrap', overflowWrap: 'break-word',
  });
  measurement.append(document.createTextNode(input.value));
  const marker = document.createElement('span');
  marker.textContent = '\u200b';
  measurement.append(marker);
  elements.inputWrapper.append(measurement);
  elements.caret.style.left = `${Math.min(marker.offsetLeft + 2, input.clientWidth - 2)}px`;
  elements.caret.style.top = `${marker.offsetTop + 1}px`;
  measurement.remove();
}

function splitCharacters(text) {
  return typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('ru', { granularity: 'grapheme' }).segment(text)].map(part => part.segment)
    : Array.from(text);
}

function streamLine(text, complete) {
  const finish = () => {
    elements.mother.dataset.streaming = 'false';
    elements.mother.setAttribute('aria-busy', 'false');
    const readingPause = Math.min(1400, 400 + text.split(/\s+/).length * 25);
    schedule(() => {
      phase = complete ? 'complete' : 'user';
      render();
    }, readingPause);
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elements.mother.textContent = text;
    finish();
    return;
  }

  const characters = splitCharacters(text);
  const cadence = createTypingCadence(characters, 'speaker');
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden', 'true');
  const letters = characters.map((character) => {
    const letter = document.createElement('span');
    letter.className = 'stream-character';
    letter.textContent = character;
    visual.append(letter);
    return letter;
  });
  // Invisible letters reserve the final line breaks, so the text never recenters
  // or rewraps as new chunks arrive. Announce the completed sentence once.
  const announcement = document.createElement('span');
  announcement.className = 'sr-only';
  announcement.textContent = text;
  elements.mother.setAttribute('aria-busy', 'true');
  elements.mother.dataset.streaming = 'true';
  elements.mother.replaceChildren(visual, announcement);

  let position = 0;
  const reveal = () => {
    const end = Math.min(position + 1, letters.length);
    for (; position < end; position += 1) letters[position].classList.add('is-visible');
    if (position === letters.length) finish();
    else schedule(reveal, cadence[position]);
  };
  schedule(reveal, cadence[0]);
}

function beginTurn() {
  phase = 'speaking';
  replyDraft = '';
  replyState = 'empty';
  elements.input.value = '';
  elements.input.style.fontSize = '';
  elements.form.scrollTop = 0;
  const { line, reply } = dialogue.turns[index];
  history.push({ speaker: dialogue === scenario ? 'mother' : 'actor', label: dialogue.speaker, text: line });
  render();
  streamLine(line, reply === null);
}

elements.keyboardButton.addEventListener('click', () => {
  if (phase !== 'user' || replyState !== 'empty' || paused) return;
  replyState = 'typing';
  render();
  const characters = splitCharacters(dialogue.turns[index].reply);
  const cadence = createTypingCadence(characters, 'user');
  let position = 0;
  const reveal = () => {
    position = Math.min(position + 1, characters.length);
    replyDraft = characters.slice(0, position).join('');
    elements.input.value = replyDraft;
    sizeReply();
    elements.form.scrollTop = elements.form.scrollHeight;
    if (position === characters.length) {
      replyState = 'ready';
      elements.call.dataset.replyState = replyState;
      elements.input.setAttribute('aria-busy', 'false');
    } else schedule(reveal, cadence[position]);
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    position = characters.length;
    reveal();
  } else schedule(reveal, cadence[0]);
});

function freezeSentReply() {
  const stage = elements.conversation.getBoundingClientRect();
  const viewport = elements.form.getBoundingClientRect();
  const input = elements.input.getBoundingClientRect();
  Object.assign(elements.sentClip.style, {
    left: `${viewport.left - stage.left}px`, top: `${viewport.top - stage.top}px`,
    width: `${viewport.width}px`, height: `${viewport.height}px`,
  });
  Object.assign(elements.sent.style, {
    left: `${input.left - viewport.left}px`, top: `${input.top - viewport.top}px`,
    width: `${input.width}px`, height: `${input.height}px`,
    font: getComputedStyle(elements.input).font,
    letterSpacing: getComputedStyle(elements.input).letterSpacing,
  });
}

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (phase !== 'user' || replyState !== 'ready' || elements.hint.open || elements.pause.open) return;
  freezeSentReply();
  if (dialogue === scenario) {
    actorEmotion = getReplyReaction(index, replyDraft).emotionId;
  } else {
    spaces.recordCase(dialogue);
  }
  history.push({ speaker: 'user', text: replyDraft });
  phase = 'responding';
  render();
  // The next turn follows the actual CSS duration, including reduced motion.
  const exitDuration = parseFloat(getComputedStyle(elements.sentClip).animationDuration) * 1000;
  schedule(() => { index += 1; beginTurn(); }, exitDuration);
});

function pauseScene() {
  frozenSceneAnimations = typeof elements.call.getAnimations === 'function'
    ? elements.call.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running')
    : [];
  frozenSceneAnimations.forEach(animation => animation.pause());
  pauseClock();
}

function resumeScene() {
  resumeClock();
  frozenSceneAnimations.forEach(animation => {
    if (animation.playState === 'paused' && animation.effect?.target?.isConnected) animation.play();
  });
  frozenSceneAnimations = [];
}

function assistanceHistory() {
  return history.map((line, position) => {
    if (position === history.length - 1 && line.speaker !== 'user'
      && phase === 'speaking' && elements.mother.dataset.streaming === 'true') {
      const visibleText = [...elements.mother.querySelectorAll('.stream-character.is-visible')]
        .map(character => character.textContent).join('');
      return { ...line, text: visibleText };
    }
    return { ...line };
  }).filter(line => line.text.trim());
}

function appendMarkedQuote(quote, text, markedText) {
  const start = markedText ? text.toLowerCase().indexOf(markedText.toLowerCase()) : -1;
  if (start < 0) {
    quote.textContent = text;
    return;
  }
  const mark = document.createElement('mark');
  mark.textContent = text.slice(start, start + markedText.length);
  quote.append(document.createTextNode(text.slice(0, start)), mark,
    document.createTextNode(text.slice(start + markedText.length)));
}

function renderAssistanceHistory(entries) {
  let latestCheckpoint = null;
  const rows = entries.map((line) => {
    const row = document.createElement('li');
    const speaker = document.createElement('span');
    speaker.className = 'history-speaker';
    speaker.textContent = line.label ?? 'Вы';
    const quote = document.createElement('p');
    quote.className = 'history-text';
    const checkpoint = dialogue === scenario ? getConversationCheckpoint(line) : null;
    appendMarkedQuote(quote, line.text, checkpoint?.mark);
    row.append(speaker, quote);

    if (checkpoint) {
      row.dataset.checkpoint = checkpoint.kind;
      const details = document.createElement('details');
      details.className = 'checkpoint';
      const summary = document.createElement('summary');
      const label = document.createElement('span');
      label.textContent = checkpoint.label;
      const toggle = document.createElement('span');
      toggle.className = 'checkpoint-toggle';
      toggle.textContent = '+';
      toggle.setAttribute('aria-hidden', 'true');
      summary.append(label, toggle);
      const note = document.createElement('div');
      note.className = 'checkpoint-note';
      const observation = document.createElement('p');
      observation.textContent = checkpoint.observation;
      const direction = document.createElement('p');
      direction.className = 'checkpoint-next';
      const directionLabel = document.createElement('span');
      directionLabel.textContent = 'Направление';
      direction.append(directionLabel, document.createTextNode(checkpoint.direction));
      note.append(observation, direction);
      details.append(summary, note);
      row.append(details);
      latestCheckpoint = details;
    }
    return row;
  });
  $('history-list').replaceChildren(...rows);
  $('history-empty').hidden = entries.length > 0;
  if (latestCheckpoint) latestCheckpoint.open = true;
  return latestCheckpoint;
}

function closeHint() {
  if (!elements.hint.open || hintClosing) return;
  hintClosing = true;
  cancelAnimationFrame(hintOpenFrame);
  elements.hint.classList.remove('is-active');
  elements.call.dataset.assistance = 'false';
  const transitionDuration = (element) => Math.max(...getComputedStyle(element).transitionDuration
    .split(',').map(duration => parseFloat(duration) * 1000));
  const duration = Math.max(transitionDuration(elements.call), transitionDuration(elements.hint));
  hintCloseTimer = setTimeout(() => elements.hint.close(), duration);
}

elements.hintButton.addEventListener('click', () => {
  if (elements.hint.open) return;
  pauseScene();
  hintClosing = false;
  const entries = assistanceHistory();
  const hint = dialogue === scenario ? getHint(entries, index) : {
    title: 'Что вы хотите обсудить?',
    intro: dialogue.description,
    directions: ['Назовите, что именно вас задело или затрудняет разговор.', catalogPrompt],
    note: '',
  };
  $('direction-heading').textContent = hint.title;
  $('hint-intro').textContent = hint.intro;
  $('hint-note').textContent = hint.note;
  $('hint-directions').replaceChildren(...hint.directions.map((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  const latestCheckpoint = renderAssistanceHistory(entries);
  const content = elements.hint.querySelector('.hint-content');
  content.scrollTop = 0;
  elements.hint.showModal();
  // Resolve the transparent starting state before opening the foreground layer.
  void elements.hint.offsetWidth;
  elements.call.dataset.assistance = 'true';
  hintOpenFrame = requestAnimationFrame(() => {
    elements.hint.classList.add('is-active');
    if (latestCheckpoint) {
      const row = latestCheckpoint.closest('li');
      const offset = row.getBoundingClientRect().top - content.getBoundingClientRect().top;
      content.scrollTop = Math.max(0, offset - 20);
    }
  });
  publishState();
});
$('close-hint-button').addEventListener('click', closeHint);
$('continue-button').addEventListener('click', closeHint);
elements.hint.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeHint();
});
elements.hint.addEventListener('close', () => {
  clearTimeout(hintCloseTimer);
  hintClosing = false;
  elements.hint.classList.remove('is-active');
  elements.call.dataset.assistance = 'false';
  if (phase === 'idle') frozenSceneAnimations = [];
  else resumeScene();
  publishState();
  sizeReply();
});
$('pause-button').addEventListener('click', () => {
  pauseClock();
  elements.pause.showModal();
  publishState();
});
$('resume-button').addEventListener('click', () => elements.pause.close());
elements.pause.addEventListener('close', () => {
  if (phase !== 'idle') resumeClock();
  publishState();
});

function closeConversation() {
  clearClock();
  clearTimeout(hintCloseTimer);
  cancelAnimationFrame(hintOpenFrame);
  paused = true;
  phase = 'idle';
  if (elements.pause.open) elements.pause.close();
  if (elements.hint.open) elements.hint.close();
  frozenSceneAnimations = [];
  elements.call.dataset.paused = 'true';
  elements.call.dataset.assistance = 'false';
  elements.call.hidden = true;
  elements.review.hidden = true;
  dialogue = scenario;
  index = 0;
  actorEmotion = 'Neutral';
  delete elements.call.dataset.case;
  delete elements.review.dataset.case;
  publishState();
}

function showHome() {
  if (dialogue !== scenario) {
    if (elements.pause.open) elements.pause.close();
    spaces.show('practice');
    return;
  }
  closeConversation();
  spaces.show();
}

function restart() {
  clearClock();
  clearTimeout(hintCloseTimer);
  cancelAnimationFrame(hintOpenFrame);
  frozenSceneAnimations = [];
  elements.call.dataset.assistance = 'false';
  if (elements.pause.open) elements.pause.close();
  if (elements.hint.open) elements.hint.close();
  paused = false;
  index = 0;
  actorEmotion = 'Neutral';
  dialogueSession += 1;
  history = [];
  elements.speaker.textContent = dialogue.speaker;
  elements.conversation.setAttribute('aria-label', dialogue.label);
  const backLabel = dialogue === scenario ? 'К выбору режима' : 'К списку кейсов';
  $('pause-home-button').textContent = backLabel;
  $('back-to-home-button').textContent = backLabel;
  elements.review.hidden = true;
  elements.call.hidden = false;
  elements.call.inert = false;
  elements.call.removeAttribute('aria-hidden');
  window.scrollTo(0, 0);
  beginTurn();
  requestAnimationFrame(layoutConversation);
}

function openCatalogCase(item, focus) {
  const title = item.title.replace('\n', ' ');
  dialogue = {
    ...item,
    label: title,
    turns: [
      { line: item.opening, reply: item.reply },
      { line: item.closing, reply: null },
    ],
    review: { title, paragraphs: [item.description], takeaway: item.takeaway },
  };
  elements.call.dataset.case = item.id;
  elements.review.dataset.case = item.id;
  restart();
  if (focus) $('pause-button').focus({ preventScroll: true });
}

async function startQuiz(returnTo = 'chooser', fromCards = false) {
  quizReturn = returnTo;
  spaces.hide();
  quiz.show({ fromCards, startQuestions: returnTo === 'profile' });
  await onboardingController.turnToOffer(fromCards);
  if (fromCards) quiz.finishArrival();
}
$('reset-button').addEventListener('click', restart);
$('restart-button').addEventListener('click', restart);
$('back-to-home-button').addEventListener('click', showHome);
$('pause-home-button').addEventListener('click', showHome);

elements.reviewButton.addEventListener('click', () => {
  const { title, paragraphs, takeaway } = dialogue.review;
  const heading = $('review-title');
  heading.textContent = title;
  $('review-summary').replaceChildren(...paragraphs.map((text) => {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    return paragraph;
  }));
  $('review-takeaway').textContent = takeaway;
  elements.call.hidden = true;
  elements.review.hidden = false;
  revealSpaceElements(elements.review.querySelectorAll('.eyebrow, .review-content, .review-actions'));
  phase = 'review';
  publishState();
  heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

elements.input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    elements.form.requestSubmit();
  }
});
window.addEventListener('resize', layoutConversation);
new ResizeObserver(sizeReply).observe(elements.inputWrapper);
new ResizeObserver(layoutConversation).observe(elements.keyboard);
elements.keyboard.querySelector('img').addEventListener('load', layoutConversation);
document.fonts.addEventListener('loadingdone', layoutConversation);
const spaces = mountSpaces({
  casePanel: elements.call, openCase: openCatalogCase, closeCase: closeConversation,
  onStartQuiz: () => startQuiz('profile'),
});
const quiz = mountProfileQuiz({
  onTravel: (position, duration) => onboardingController.travelQuiz(position, duration),
  onReturnToCards: () => onboardingController.returnFromOffer(),
  async onFinish(portrait, panel) {
    if (portrait) {
      savePortrait(portrait);
      spaces.setPortrait(portrait);
    }
    const destination = quizReturn;
    const shell = $('space-shell');
    spaces.show(destination, { focus: false });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shell.inert = true;
      const ease = getComputedStyle(shell).getPropertyValue('--space-flight-ease').trim();
      const fadingSpace = elements.onboarding.animate([
        { opacity: 1 },
        { offset: .42, opacity: 1, easing: ease },
        { opacity: 0 },
      ], { duration: 1050, fill: 'both' });
      const leaving = panel.animate([
        { opacity: 1, transform: 'none', easing: ease },
        { opacity: 0, transform: 'perspective(950px) translate3d(-90px, 0, -300px) rotateY(37deg)' },
      ], { duration: 680, fill: 'both' });
      const arriving = shell.animate([
        { opacity: 0, transform: 'perspective(1000px) translate3d(70px, 0, -240px) rotateY(-15deg)', easing: ease },
        { opacity: 1, transform: 'none' },
      ], { delay: 380, duration: 670, fill: 'both' });
      spaces.revealView(destination, { delay: 585, duration: 300 });
      await Promise.all([onboardingController.travelQuiz(3, 1050), fadingSpace.finished, leaving.finished, arriving.finished]);
      onboardingController.hide();
      fadingSpace.cancel();
      leaving.cancel();
      arriving.cancel();
      shell.inert = false;
    } else {
      onboardingController.hide();
    }
    if (destination === 'profile') spaces.focusProfile();
    else $('mode-open').focus({ preventScroll: true });
  },
});
spaces.setPortrait(loadPortrait());
const onboardingController = mountOnboarding({ onComplete: () => startQuiz('chooser', true) });
if (homePreview) {
  onboardingController.hide();
  elements.onboarding.hidden = true;
  elements.call.hidden = true;
  elements.review.hidden = true;
  const destination = { home: 'chooser', cases: 'practice' }[preview] ?? preview;
  spaces.show(destination, { focus: false });
} else if (preview === 'quiz') {
  startQuiz();
} else if (preview === 'first-practice') {
  restart();
} else {
  onboardingController.show();
}
publishState();
document.fonts.ready.then(layoutConversation);
