import { scenario, getHint, getConversationCheckpoint, getReplyReaction } from './scenario.js';
import { createTypingCadence } from './typing.js';
import { mountSpaces } from './spaces.js';
import { mountOnboarding } from './onboarding.js';

const $ = (id) => document.getElementById(id);
const catalogPrompt = 'Какая просьба или договорённость могла бы помочь вам в этой ситуации?';
const preview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview');
const homePreview = ['home', 'cases', 'profile', 'reflection'].includes(preview);
if (!homePreview) {
  try {
    localStorage.removeItem('uptou-first-practice-pending');
    localStorage.removeItem('uptou-first-practice-complete');
  } catch { /* Onboarding can start when storage is unavailable. */ }
}
const elements = {
  onboarding: $('onboarding'), call: $('call'), status: $('turn-status'), speaker: $('call-speaker'), mother: $('mother-line'),
  form: $('reply-form'), input: $('reply-text'), inputWrapper: $('reply-input'),
  caret: document.querySelector('.caret'), send: $('send-button'),
  sent: $('sent-line'), sentClip: $('sent-clip'), reviewButton: $('review-button'), review: $('review'),
  hint: $('hint-dialog'), hintButton: $('hint-button'),
  pause: $('pause-dialog'), conversation: $('conversation'),
  callFooter: document.querySelector('.call-footer'),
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
let firstPracticePending = false;
let firstPracticeStarted = false;
let catalogCase;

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
      scenario: catalogCase?.id ?? scenario.id,
      turn: index,
      phase,
      speaker: phase === 'user' ? 'user' : phase === 'speaking' ? (catalogCase ? 'actor' : 'mother') : null,
      emotion: catalogCase ? 'neutral' : scenario.turns[index].emotion,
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
  elements.hintButton.classList.toggle('is-relevant', !catalogCase && index >= 4 && index <= 5 && phase === 'user');
  $('pause-home-button').hidden = firstPracticePending;
  const preparedInput = !catalogCase && phase === 'user';
  elements.keyboard.inert = !preparedInput;
  elements.keyboard.setAttribute('aria-hidden', String(!preparedInput));
  elements.keyboardButton.disabled = !preparedInput || replyState !== 'empty';
  elements.send.disabled = Boolean(catalogCase && !replyDraft.trim());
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
  const bottomInset = catalogCase ? elements.call.clientHeight - elements.callFooter.offsetTop - elements.callFooter.offsetHeight : 16;
  const entitySpace = catalogCase && !elements.call.hasAttribute('data-case-keyboard') ? stageHeight * .45 : 0;
  const replyBottom = Math.max(keyboardHeight + Math.max(16, bottomInset) + 78, entitySpace);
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
  const replyTop = contextTop + motherHeight * contextScale + gap;
  elements.call.style.setProperty('--reply-top', `${replyTop}px`);
  elements.call.style.setProperty('--reply-bottom', `${replyBottom}px`);
  elements.call.style.setProperty('--reply-height', `${Math.max(24, stageHeight - replyBottom - replyTop)}px`);
  if (phase === 'user') {
    if (!catalogCase) fitReply();
    sizeReply();
  }
}

function resizeCaseViewport() {
  const viewport = window.visualViewport;
  const keyboard = Boolean(catalogCase && viewport?.scale < 1.1 && window.innerHeight - viewport.height > 90);
  elements.call.toggleAttribute('data-case-keyboard', keyboard);
  if (keyboard) {
    elements.call.style.setProperty('--case-viewport-height', `${Math.round(viewport.height)}px`);
  } else {
    elements.call.style.removeProperty('--case-viewport-height');
  }
  if (catalogCase && !elements.call.hidden) layoutConversation();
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
  measurement.textContent = scenario.turns[index].reply;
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
  if (catalogCase) return;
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
      if (phase === 'complete' && firstPracticePending) {
        firstPracticePending = false;
      }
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

function beginTurn(text = scenario.turns[index].mother, speaker = 'Мама', complete = scenario.turns[index].reply === null) {
  phase = 'speaking';
  replyDraft = '';
  replyState = 'empty';
  elements.input.value = '';
  elements.input.style.fontSize = '';
  elements.form.scrollTop = 0;
  elements.speaker.textContent = speaker;
  history.push({ speaker: catalogCase ? 'actor' : 'mother', label: speaker, text });
  render();
  streamLine(text, complete);
}

elements.keyboardButton.addEventListener('click', () => {
  if (catalogCase || phase !== 'user' || replyState !== 'empty' || paused) return;
  replyState = 'typing';
  render();
  const characters = splitCharacters(scenario.turns[index].reply);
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

elements.input.addEventListener('input', () => {
  if (!catalogCase || phase !== 'user') return;
  replyDraft = elements.input.value;
  replyState = replyDraft.trim() ? 'ready' : 'empty';
  elements.call.dataset.replyState = replyState;
  elements.send.disabled = replyState !== 'ready';
  sizeReply();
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
  if (catalogCase) {
    spaces.recordCase(catalogCase);
    elements.input.blur();
  } else {
    actorEmotion = getReplyReaction(index, replyDraft).emotionId;
  }
  history.push({ speaker: 'user', text: replyDraft });
  phase = 'responding';
  render();
  // The next turn follows the actual CSS duration, including reduced motion.
  const exitDuration = parseFloat(getComputedStyle(elements.sentClip).animationDuration) * 1000;
  schedule(() => {
    index += 1;
    if (catalogCase) beginTurn(catalogPrompt, 'uptou', false);
    else beginTurn();
  }, exitDuration);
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
    const checkpoint = catalogCase ? null : getConversationCheckpoint(line);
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
  const hint = catalogCase ? {
    title: 'Что вы хотите обсудить?',
    intro: catalogCase.description,
    directions: ['Назовите, что именно вас задело или затрудняет разговор.', catalogPrompt],
    note: '',
  } : getHint(entries, index);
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
  catalogCase = undefined;
  index = 0;
  actorEmotion = 'Neutral';
  delete elements.call.dataset.case;
  resizeCaseViewport();
  publishState();
}

function showHome() {
  if (firstPracticePending) return;
  if (catalogCase) {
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
  if (catalogCase) elements.call.dataset.case = catalogCase.id;
  else delete elements.call.dataset.case;
  elements.conversation.setAttribute('aria-label', catalogCase?.title.replace('\n', ' ') ?? 'Разговор с мамой');
  elements.keyboard.hidden = Boolean(catalogCase);
  elements.input.readOnly = !catalogCase;
  elements.input.inputMode = catalogCase ? 'text' : 'none';
  elements.input.placeholder = catalogCase ? 'Ваша реплика' : '';
  if (catalogCase) {
    elements.input.maxLength = 2000;
    elements.input.enterKeyHint = 'send';
  } else {
    elements.input.removeAttribute('maxlength');
    elements.input.removeAttribute('enterkeyhint');
  }
  const backLabel = catalogCase ? 'К списку кейсов' : 'К выбору режима';
  $('pause-home-button').textContent = backLabel;
  $('back-to-home-button').textContent = backLabel;
  elements.review.hidden = true;
  elements.call.hidden = false;
  elements.call.inert = false;
  elements.call.removeAttribute('aria-hidden');
  elements.call.removeAttribute('data-onboarding-entry');
  window.scrollTo(0, 0);
  if (catalogCase) beginTurn(catalogCase.opening ?? catalogCase.description, catalogCase.opening ? catalogCase.speaker : 'Ситуация', false);
  else beginTurn();
  resizeCaseViewport();
  requestAnimationFrame(layoutConversation);
}

function openCatalogCase(item, focus) {
  catalogCase = item;
  restart();
  if (focus) $('pause-button').focus({ preventScroll: true });
}

function prepareFirstPractice() {
  if (firstPracticeStarted) return false;
  firstPracticePending = true;
  clearClock();
  paused = true;
  phase = 'idle';
  elements.call.dataset.paused = 'true';
  elements.call.dataset.assistance = 'false';
  elements.call.dataset.onboardingEntry = 'true';
  elements.call.hidden = false;
  elements.call.inert = true;
  elements.call.setAttribute('aria-hidden', 'true');
  elements.review.hidden = true;
  layoutConversation();
  publishState();
  return true;
}

function startFirstPractice() {
  if (firstPracticeStarted) return;
  firstPracticePending = true;
  firstPracticeStarted = true;
  spaces.hide();
  restart();
  $('pause-button').focus({ preventScroll: true });
}
$('reset-button').addEventListener('click', restart);
$('restart-button').addEventListener('click', restart);
$('back-to-home-button').addEventListener('click', showHome);
$('pause-home-button').addEventListener('click', showHome);

elements.reviewButton.addEventListener('click', () => {
  elements.call.hidden = true;
  elements.review.hidden = false;
  phase = 'review';
  publishState();
  $('review-title').focus({ preventScroll: true });
  window.scrollTo(0, 0);
});

elements.input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    elements.form.requestSubmit();
  }
});
window.addEventListener('resize', layoutConversation);
window.visualViewport?.addEventListener('resize', resizeCaseViewport);
new ResizeObserver(sizeReply).observe(elements.inputWrapper);
new ResizeObserver(layoutConversation).observe(elements.keyboard);
elements.keyboard.querySelector('img').addEventListener('load', layoutConversation);
document.fonts.addEventListener('loadingdone', layoutConversation);
const spaces = mountSpaces({ casePanel: elements.call, openCase: openCatalogCase, closeCase: closeConversation });
const onboardingController = mountOnboarding({
  onPreparePractice: prepareFirstPractice,
  onStartPractice: startFirstPractice,
});
if (homePreview) {
  onboardingController.hide();
  elements.onboarding.hidden = true;
  elements.call.hidden = true;
  elements.review.hidden = true;
  const destination = { home: 'chooser', cases: 'practice' }[preview] ?? preview;
  spaces.show(destination, { focus: false });
} else {
  onboardingController.show();
}
publishState();
document.fonts.ready.then(layoutConversation);
