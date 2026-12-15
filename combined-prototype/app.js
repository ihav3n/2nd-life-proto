import { scenario, getHint, getConversationCheckpoint, getReplyReaction } from './scenario.js';
import { createTypingCadence } from './typing.js';
import { mountSpaces } from './spaces.js';
import { mountOnboarding } from './onboarding.js';
import { loadOnboardingProgress, saveOnboardingProgress } from './onboarding-data.js';
import { CASE_CATEGORIES, INTRO_CASE_ID } from './home-data.js';
import { previewScene } from './preview-environment.js';
import { loadPortrait, savePortrait } from './profile-quiz-data.js';
import { mountProfileQuiz } from './profile-quiz.js';
import { mountConversationViewport } from './conversation-viewport.js';
import { mountTestKeyboard } from './test-keyboard.js';

const $ = (id) => document.getElementById(id);
const catalogPrompt = 'Какая просьба или договорённость могла бы помочь вам в этой ситуации?';
const preview = previewScene() ?? (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview'));
const homePreview = ['home', 'cases', 'profile', 'reflection'].includes(preview);
const elements = {
  call: $('call'), status: $('turn-status'), speaker: $('call-speaker'), mother: $('mother-line'),
  form: $('reply-form'), input: $('reply-text'), practiceComposer: $('practice-composer'),
  example: $('reply-example'), send: $('send-button'),
  sent: $('sent-line'), sentClip: $('sent-clip'), reviewButton: $('review-button'), review: $('review'),
  hint: $('hint-dialog'), hintButton: $('hint-button'),
  pause: $('pause-dialog'), conversation: $('conversation'),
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
let frozenSceneAnimations = [];
let hintCloseTimer = null;
let hintClosing = false;
let hintOpenFrame = null;
let dialogue = scenario;
let spaces;
let quiz;
let onboardingController;
let quizReturn = 'chooser';
let quizFromOnboarding = false;
const savedPortrait = loadPortrait();
let onboardingProgress = loadOnboardingProgress();

function updateOnboardingProgress(status, step = onboardingProgress?.step ?? 0) {
  onboardingProgress = { status, step };
  saveOnboardingProgress(onboardingProgress);
  spaces.setIntroProgress(status);
}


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
  elements.practiceComposer.hidden = phase !== 'user';
  updateDraft();
  elements.sentClip.hidden = phase !== 'responding';
  elements.reviewButton.hidden = phase !== 'complete';
  elements.hintButton.hidden = phase === 'complete';
  elements.status.textContent = phase === 'user' ? 'Ваш ход' : phase === 'responding' ? 'Вы' : phase === 'complete' ? 'Разговор завершён' : 'Говорит';
  elements.hintButton.classList.toggle('is-relevant', dialogue === scenario && index >= 4 && index <= 5 && phase === 'user');
  if (phase === 'responding') elements.sent.textContent = replyDraft;
  requestAnimationFrame(layoutConversation);
  publishState();
}

function layoutConversation() {
  if (elements.call.hidden) return;
  elements.conversation.scrollTop = elements.conversation.scrollHeight;
  spaces.layoutArtwork();
}

function updateDraft() {
  const hasText = Boolean(elements.input.value.trim());
  elements.call.dataset.replyState = hasText ? 'ready' : 'empty';
  elements.send.disabled = !hasText || phase !== 'user';
  elements.example.disabled = hasText;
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
      if (complete && dialogue.id === INTRO_CASE_ID && onboardingProgress?.status === 'skipped') {
        updateOnboardingProgress('complete');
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

function beginTurn() {
  phase = 'speaking';
  replyDraft = '';
  elements.input.value = '';
  const { line, reply } = dialogue.turns[index];
  history.push({ speaker: dialogue === scenario ? 'mother' : 'actor', label: dialogue.speaker, text: line });
  render();
  streamLine(line, reply === null);
}

elements.input.addEventListener('input', updateDraft);
elements.example.addEventListener('click', () => {
  if (phase !== 'user' || paused || elements.input.value.trim()) return;
  elements.input.value = dialogue.turns[index].reply;
  updateDraft();
  elements.input.focus({ preventScroll: true });
  elements.input.setSelectionRange(elements.input.value.length, elements.input.value.length);
});

elements.form.addEventListener('submit', (event) => {
  event.preventDefault();
  const draft = elements.input.value.trim();
  if (phase !== 'user' || paused || !draft || elements.hint.open || elements.pause.open) return;
  replyDraft = draft;
  elements.input.blur();
  if (dialogue === scenario) {
    actorEmotion = getReplyReaction(index, replyDraft).emotionId;
  } else {
    spaces.recordCase(dialogue);
  }
  history.push({ speaker: 'user', text: replyDraft });
  phase = 'responding';
  render();
  schedule(() => { index += 1; beginTurn(); }, 230);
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
  layoutConversation();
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
  elements.speaker.textContent = dialogue.label;
  $('practice-partner').textContent = dialogue.speaker;
  elements.conversation.setAttribute('aria-label', dialogue.label);
  const backLabel = dialogue === scenario ? 'К выбору режима' : 'К практике';
  $('pause-home-button').textContent = backLabel;
  $('back-to-home-button').textContent = backLabel;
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
  quizFromOnboarding = fromCards;
  spaces.show('quiz', { background: fromCards ? 'intro' : undefined });
  quiz.show({ fromCards, startQuestions: returnTo === 'profile' });
  if (fromCards) {
    await onboardingController.turnToOffer();
    spaces.clearBackdrop('quiz');
    quiz.finishArrival();
  }
}
$('reset-button').addEventListener('click', restart);
$('restart-button').addEventListener('click', () => {
  spaces.show('case');
  restart();
  $('pause-button').focus({ preventScroll: true });
});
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
  const responses = history.filter(({ speaker }) => speaker === 'user');
  const usedExamples = responses.every((response, turn) => response.text === dialogue.turns[turn]?.reply);
  $('review-insight-title').textContent = usedExamples ? 'Что помогло' : 'Что можно уточнить';
  $('review-takeaway').textContent = usedExamples ? takeaway
    : 'Вспомните свой ответ. Какая просьба или граница уже звучит ясно? Что стоит уточнить перед реальным разговором?';
  phase = 'review';
  spaces.show('review');
  publishState();
  heading.focus({ preventScroll: true });
});

elements.input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    elements.form.requestSubmit();
  }
});
export function mountApp(model) {
  spaces = mountSpaces({
    model, casePanel: elements.call, openCase: openCatalogCase, closeCase: closeConversation,
    onStartQuiz: () => startQuiz('profile'),
    onResumeIntro() {
      spaces.show('intro');
      onboardingController.show(onboardingProgress?.status === 'skipped' ? onboardingProgress.step : 0);
      $('onboarding-next').focus({ preventScroll: true });
    },
  });
  mountConversationViewport($('space-shell'), [elements.input, $('reflection-input')], () => {
    if (!elements.call.hidden) layoutConversation();
    else spaces.layoutArtwork();
  });
  mountTestKeyboard($('space-shell'), [elements.input, $('reflection-input')], () => {
    if (!elements.call.hidden) layoutConversation();
    else spaces.layoutArtwork();
  });
  document.fonts.addEventListener('loadingdone', layoutConversation);
  quiz = mountProfileQuiz({
    async onReturnToCards() {
      spaces.show('intro', { background: 'quiz' });
      await onboardingController.returnFromOffer();
      spaces.clearBackdrop('intro');
    },
    onFinish(portrait, panel) {
      if (quizFromOnboarding) updateOnboardingProgress('complete');
      if (portrait) {
        savePortrait(portrait);
        spaces.setPortrait(portrait);
      }
      const sourceArtwork = panel?.querySelector('.quiz-chart > svg');
      onboardingController.reset();
      spaces.show(quizReturn, { focus: false, sourceArtwork });
    },
    onExit() {
      if (quizReturn === 'profile') spaces.focusProfile();
      else $('mode-open').focus({ preventScroll: true });
    },
  });
  spaces.setPortrait(preview === 'portrait' && !savedPortrait ? {
    metrics: { u: 83, eq: 79, sg: 69, tp: 58, sm: 71, au: 87 },
    pronouns: '',
  } : savedPortrait);
  spaces.setIntroProgress(onboardingProgress?.status);
  onboardingController = mountOnboarding({
    onComplete: () => startQuiz('chooser', true),
    onSkip(step) {
      if (onboardingProgress?.status !== 'complete') updateOnboardingProgress('skipped', step);
      onboardingController.reset();
      spaces.show();
    },
  });
  if (homePreview) {
    const destination = { home: 'chooser', cases: 'practice' }[preview] ?? preview;
    spaces.show(destination, { focus: false, catalog: preview === 'cases' });
  } else if (preview === 'portrait') {
    spaces.show('profile', { focus: false });
  } else if (preview === 'dialogue') {
    const item = CASE_CATEGORIES[0].cases.find(({ id }) => id === INTRO_CASE_ID);
    spaces.show('case', { item, focus: false });
  } else if (preview === 'intro') {
    spaces.show('intro');
    onboardingController.show();
  } else if (preview === 'quiz') {
    startQuiz();
  } else if (preview === 'first-practice') {
    spaces.show('case');
    restart();
  } else if (onboardingProgress) {
    spaces.show(undefined, { focus: false });
  } else {
    spaces.show('intro');
    onboardingController.show();
  }
  publishState();
  document.fonts.ready.then(layoutConversation);
}
