import { makeNavIcon } from '../shared/NavIcon.jsx';
import { caseSession, caseTurns } from '../features/practice/case-session.js';
import { introScenes } from '../preview/drop-scenes.js';
import { interfaceCopy } from '../shared/interface-copy.js';
import { scenario, getHint, getConversationCheckpoint, getReplyReaction } from '../features/practice/scenario.js';
import { createTypingCadence, prepareTypedLine } from '../shared/conversation/typing.js';
import { mountSpaces } from './spaces.js';
import { mountOnboarding } from '../features/onboarding/onboarding.js';
import { loadOnboardingProgress, saveOnboardingProgress } from '../features/onboarding/onboarding-data.js';
import { CASE_CATEGORIES, INTRO_CASE_ID } from '../features/practice/home-data.js';
import { previewScene } from '../preview/preview-environment.js';
import { getIdentity } from '../features/account/identity.js';
import { loadPortrait, savePortrait, scoreProfile } from '../features/profile/profile-quiz-data.js';
import { mountProfileQuiz } from '../features/profile/profile-quiz.js';
import { mountDemoReply } from '../shared/conversation/demo-reply.js';
import { mountTalkStage } from '../shared/conversation/talk-stage.js';
import { motionTime } from '../preview/preview-tuning.js';
import { playStandReplay, selectedReplay } from '../preview/preview-replay.js';

// The scene controllers hold references to the mounted screen nodes for this page.
export function mountApp(model) {
  const $ = (id) => document.getElementById(id);
  const catalogPrompt = 'Подумайте, какая просьба или договорённость могла бы помочь в этой ситуации.';
  const query = new URLSearchParams(window.location.search);
  const preview = previewScene() ?? (import.meta.env.DEV && query.get('preview'));
  const standReplay = selectedReplay();
  const homePreview = ['home', 'cases', 'profile', 'signup', 'reflection'].includes(preview);
  const elements = {
    call: $('call'), status: $('turn-status'), speaker: $('call-speaker'), mother: $('mother-line'),
    suggestions: $('practice-suggestions'), showPhrases: $('show-phrases'),
    practiceComposer: $('practice-composer'), exit: $('exit-practice'),
    utterance: $('utterance'), partner: $('practice-partner'), draft: $('practice-draft'),
    reviewButton: $('review-button'), review: $('review'),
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
  const nativeReply = elements.practiceComposer.querySelector('textarea');
  let frozenSceneAnimations = [];
  let hintCloseTimer = null;
  let hintClosing = false;
  let hintDraft;
  let hintOpenFrame = null;
  let dialogue = scenario;
  let composing = false;
  let spaces;
  let quiz;
  let onboardingController;
  let quizReturn = 'chooser';
  let quizFromOnboarding = false;
  const savedPortrait = loadPortrait();
  let onboardingProgress = loadOnboardingProgress();
  const practiceStage = mountTalkStage(elements.call, elements.conversation);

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
    // Focus during the initial tap for iOS. Keep the same field mounted
    // between turns so the keyboard doesn't fall away while the partner types.
    const guided = Boolean(dialogue.session?.hints && !composing && dialogue.turns[index].reply !== null);
    elements.call.toggleAttribute('data-guided', guided);
    elements.suggestions.hidden = !guided;
    elements.suggestions.inert = phase !== 'user';
    elements.showPhrases.hidden = !composing || phase !== 'user';
    elements.status.hidden = !elements.showPhrases.hidden;
    elements.practiceComposer.hidden = guided || (nativeReply
      ? phase === 'idle' || dialogue.turns[index].reply === null
      : phase !== 'user');
    elements.reviewButton.hidden = phase !== 'complete';
    elements.hintButton.hidden = phase === 'complete';
    elements.status.textContent = phase === 'user' ? 'Ваш ход' : phase === 'responding' ? 'Ответ отправлен' : phase === 'complete' ? 'Разговор завершён' : 'Говорит';
    elements.hintButton.classList.toggle('is-relevant', dialogue === scenario && index >= 4 && index <= 5 && phase === 'user');
    requestAnimationFrame(layoutConversation);
    publishState();
  }

  function layoutConversation() {
    if (elements.call.hidden) return;
    practiceStage.align();
    spaces.layoutArtwork();
  }

  function streamLine(text, complete) {
    const finish = () => {
      elements.mother.dataset.streaming = 'false';
      elements.mother.setAttribute('aria-busy', 'false');
      const readingPause = Math.min(1400, 400 + text.split(/\s+/).length * 25);
      schedule(() => {
        phase = complete ? 'complete' : 'user';
        render();
        if (!complete && !insertHintDraft() && elements.suggestions.hidden) practiceReply.open?.();
      }, readingPause);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.mother.textContent = text;
      finish();
      return;
    }

    const typed = prepareTypedLine(elements.mother, text);
    const cadence = createTypingCadence(typed.characters, 'speaker');
    const playbackRate = Math.max(1, cadence.reduce((sum, delay) => sum + delay, 0) / 3000);
    elements.mother.dataset.streaming = 'true';

    let position = 0;
    const reveal = () => {
      typed.revealThrough(++position);
      if (position < typed.characters.length) schedule(reveal, cadence[position] / playbackRate);
      else {
        typed.finish();
        finish();
      }
    };
    schedule(reveal, cadence[0] / playbackRate);
  }

  function beginTurn(ready = false) {
    const before = practiceStage.snapshot();
    const { line, reply, alternate } = dialogue.turns[index];
    const display = interfaceCopy(line);
    phase = ready && reply !== null ? 'user' : 'speaking';
    composing = false;
    if (!nativeReply || reply === null || dialogue.session?.hints) practiceReply.close();
    if (reply && dialogue.session?.hints) {
      const answers = [alternate, reply];
      elements.suggestions.querySelectorAll('.case-phrase').forEach((button, i) => {
        button.textContent = interfaceCopy(answers[i]);
        button.onclick = () => {
          const before = practiceStage.snapshot();
          if (before.size) {
            const copy = document.createElement('p');
            copy.className = 'case-phrase';
            copy.textContent = button.textContent;
            before.set(elements.draft, { rect: button.getBoundingClientRect(), copy });
          }
          sendPracticeReply(answers[i], before);
        };
      });
    }
    history.push({ speaker: dialogue === scenario ? 'mother' : 'actor', label: dialogue.speaker, text: line });
    render();
    if (phase === 'user') {
      elements.mother.textContent = display;
      elements.mother.dataset.streaming = 'false';
      elements.mother.setAttribute('aria-busy', 'false');
    } else streamLine(display, reply === null);
    practiceStage.present(elements.utterance, null, { before, animate: !ready });
    if (phase === 'user' && elements.suggestions.hidden) practiceReply.open?.();
  }

  function sendPracticeReply(draft, before) {
    if (phase !== 'user' || paused || elements.hint.open || elements.pause.open) return;
    if (dialogue === scenario) {
      actorEmotion = getReplyReaction(index, draft).emotionId;
    } else {
      actorEmotion = dialogue.turns[index].reaction;
    }
    history.push({ speaker: 'user', text: draft });
    dialogue.session?.checkpoint(index + 1, history);
    if (dialogue.id === INTRO_CASE_ID && !dialogue.session?.previewState
      && onboardingProgress?.status === 'skipped' && dialogue.turns[index + 1].reply === null) {
      updateOnboardingProgress('complete');
    }
    phase = 'responding';
    render();
    const recedeDuration = motionTime('send', 560);
    const flight = before?.get(elements.draft);
    // The stand can send the example while it is still being typed.
    const demoLine = flight?.copy.querySelector('.talk-line');
    if (demoLine) demoLine.textContent = draft;
    practiceStage.present(null, null, { before, fromDraft: elements.draft, recedeDuration });
    schedule(() => { index += 1; beginTurn(); }, flight ? recedeDuration : 230);
  }

  const practiceReply = mountDemoReply({
    screen: elements.call,
    composer: elements.practiceComposer,
    draft: elements.draft,
    getExample: () => dialogue.turns[index].reply,
    snapshot: practiceStage.snapshot,
    onSubmit: sendPracticeReply,
    onLayout(change, before) {
      if (change === 'open') practiceStage.present(elements.draft, elements.utterance, { before });
      if (change === 'close') practiceStage.present(elements.utterance, null, { before });
      layoutConversation();
    },
  });

  function insertHintDraft() {
    if (!hintDraft || phase !== 'user') return false;
    const text = hintDraft;
    hintDraft = undefined;
    if (dialogue.session?.hints && !composing) {
      composing = true;
      render();
    }
    practiceReply.setDraft(text);
    practiceReply.focusInput();
    return true;
  }

  $('custom-reply').addEventListener('click', () => {
    composing = true;
    render();
    practiceReply.focusInput();
    practiceReply.open?.();
  });
  elements.showPhrases.addEventListener('click', () => {
    if (nativeReply) nativeReply.blur();
    else practiceReply.close();
    composing = false;
    render();
    elements.suggestions.querySelector('button').focus({ preventScroll: true });
  });

  function pauseScene() {
    frozenSceneAnimations = typeof elements.call.getAnimations === 'function'
      ? [...elements.call.getAnimations({ subtree: true }), ...$('scene-art').getAnimations({ subtree: true })]
        .filter(animation => animation.playState === 'running')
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
        const toggle = makeNavIcon('plus');
        toggle.classList.add('checkpoint-toggle');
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
  }

  function closeHint() {
    if (!elements.hint.open || hintClosing) return;
    hintClosing = true;
    cancelAnimationFrame(hintOpenFrame);
    elements.hint.classList.remove('is-active');
    elements.call.dataset.assistance = 'closing';
    const transitionDuration = (element) => Math.max(...getComputedStyle(element).transitionDuration
      .split(',').map(duration => parseFloat(duration) * 1000));
    const sheet = elements.hint.querySelector('.dialog-layout');
    const duration = Math.max(transitionDuration(elements.call), transitionDuration(sheet));
    hintCloseTimer = setTimeout(() => elements.hint.close(), duration);
  }

  const hintContent = elements.hint.querySelector('.hint-content');
  function syncHintScroll() {
    hintContent.toggleAttribute('data-scrolled', hintContent.scrollTop > 1);
  }
  hintContent.addEventListener('scroll', syncHintScroll);
  elements.hintButton.addEventListener('click', () => {
    if (elements.hint.open) return;
    pauseScene();
    hintClosing = false;
    const entries = assistanceHistory();
    const { alternate, reply } = dialogue.turns[index];
    const replies = dialogue !== scenario && (phase === 'speaking' || phase === 'user')
      ? [alternate, reply].filter(Boolean) : [];
    const hint = dialogue === scenario ? getHint(entries, index) : {
      title: replies.length ? 'Варианты ответа' : 'Что можно обсудить дальше',
      intro: '',
      directions: replies.length ? [] : [catalogPrompt],
      note: '',
    };
    $('direction-heading').textContent = interfaceCopy(hint.title);
    $('hint-intro').textContent = interfaceCopy(hint.intro);
    $('hint-note').textContent = interfaceCopy(hint.note);
    const directions = $('hint-directions');
    directions.hidden = !hint.directions.length;
    directions.replaceChildren(...hint.directions.map((text) => {
      const item = document.createElement('li');
      item.textContent = interfaceCopy(text);
      return item;
    }));
    const options = $('hint-replies');
    options.hidden = !replies.length;
    options.replaceChildren(...replies.map(text => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hint-reply';
      button.textContent = text;
      button.addEventListener('click', () => {
        if (hintClosing) return;
        hintDraft = text;
        closeHint();
      });
      row.append(button);
      return row;
    }));
    renderAssistanceHistory(entries);
    elements.call.dataset.assistance = 'true';
    publishState();
    elements.hint.showModal();
    hintContent.scrollTop = 0;
    const latest = $('history-list').lastElementChild;
    if (latest) {
      // Start on the most recent line. The transcript stays in reading order
      // so earlier replies remain available by scrolling up.
      const offset = latest.getBoundingClientRect().top - hintContent.getBoundingClientRect().top;
      hintContent.scrollTop = Math.max(0, offset - 28);
    }
    syncHintScroll();
    hintOpenFrame = requestAnimationFrame(() => elements.hint.classList.add('is-active'));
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
    const sheet = elements.hint.querySelector('.dialog-layout');
    sheet.style.removeProperty('translate');
    sheet.removeAttribute('data-dragging');
    elements.call.dataset.assistance = 'false';
    if (phase === 'idle') frozenSceneAnimations = [];
    else {
      resumeScene();
      insertHintDraft();
    }
    publishState();
    layoutConversation();
  });
  elements.exit.addEventListener('click', () => {
    pauseScene();
    elements.pause.showModal();
    $('resume-button').focus({ preventScroll: true });
    publishState();
  });
  $('resume-button').addEventListener('click', () => elements.pause.close());
  elements.pause.addEventListener('close', () => {
    if (phase !== 'idle') resumeScene();
    publishState();
  });

  function closeConversation() {
    clearClock();
    clearTimeout(hintCloseTimer);
    cancelAnimationFrame(hintOpenFrame);
    hintDraft = undefined;
    paused = true;
    phase = 'idle';
    practiceReply.close();
    if (elements.pause.open) elements.pause.close();
    if (elements.hint.open) elements.hint.close();
    practiceStage.present(null, null, { animate: false, before: new Map() });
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
    spaces.show(dialogue === scenario ? 'chooser' : 'practice', { catalog: dialogue !== scenario });
  }

  function restart({ ready = false, resume = false } = {}) {
    clearClock();
    clearTimeout(hintCloseTimer);
    cancelAnimationFrame(hintOpenFrame);
    hintDraft = undefined;
    resumeScene();
    elements.call.dataset.assistance = 'false';
    if (elements.pause.open) elements.pause.close();
    if (elements.hint.open) elements.hint.close();
    const { session } = dialogue;
    if (session && !resume) session.checkpoint(0, []);
    index = session?.progress[session.level.id].count ?? 0;
    actorEmotion = index ? dialogue.turns[index - 1].reaction : 'Neutral';
    dialogueSession += 1;
    history = session?.history[session.level.id]?.slice() ?? [];
    practiceReply.close();
    practiceStage.present(null, null, { animate: false });
    elements.speaker.textContent = dialogue.label;
    elements.partner.textContent = dialogue.speaker;
    elements.conversation.setAttribute('aria-label', `Реплика. ${dialogue.label}`);
    beginTurn(ready);
    if (nativeReply && !elements.practiceComposer.hidden) practiceReply.focusInput();
    requestAnimationFrame(layoutConversation);
  }

  function openCatalogCase(item, focus) {
    const title = item.title.replace('\n', ' ');
    const replay = standReplay === 'send' && dialogueSession === 0;
    const session = replay ? null : caseSession(item.id);
    dialogue = {
      ...item,
      label: title,
      session,
      turns: caseTurns(item, session?.level.id),
      review: { title, paragraphs: [item.description], takeaway: item.takeaway },
    };
    elements.call.dataset.case = item.id;
    elements.review.dataset.case = item.id;
    restart({ ready: replay, resume: true });
    if (focus && (!nativeReply || session?.hints)) elements.exit.focus({ preventScroll: true });
  }

  async function startQuiz(returnTo = 'chooser', fromCards = false) {
    quizReturn = returnTo;
    quizFromOnboarding = fromCards;
    const startQuestions = returnTo === 'profile';
    spaces.show('quiz', { background: fromCards ? 'intro' : startQuestions ? spaces.current : undefined });
    await quiz.show({ fromCards, startQuestions });
    if (startQuestions) spaces.clearBackdrop('quiz');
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
    if (!nativeReply) elements.exit.focus({ preventScroll: true });
  });
  $('back-to-home-button').addEventListener('click', showHome);
  $('pause-home-button').addEventListener('click', showHome);
  $('reflect-review-button').addEventListener('click', () => spaces.reviewInReflection(dialogue.label));

  function showReview(focus = true) {
    const { title, paragraphs, takeaway } = dialogue.review;
    const heading = $('review-title');
    elements.review.querySelector('.eyebrow').textContent = dialogue.session
      ? 'Кейс пройден · ' + dialogue.session.level.title + ' уровень'
      : 'Разговор завершён';
    heading.textContent = interfaceCopy(title);
    $('review-summary').replaceChildren(...paragraphs.map((text) => {
      const paragraph = document.createElement('p');
      paragraph.textContent = interfaceCopy(text);
      return paragraph;
    }));
    $('review-takeaway').textContent = interfaceCopy(takeaway);
    phase = 'review';
    spaces.show('review');
    publishState();
    if (focus) heading.focus({ preventScroll: true });
  }
  elements.reviewButton.addEventListener('click', () => showReview());

  function showIntro(step = 0) {
    spaces.show('intro');
    onboardingController.show(step);
    $('onboarding-next').focus({ preventScroll: true });
  }

  spaces = mountSpaces({
    model, casePanel: elements.call, openCase: openCatalogCase, closeCase: closeConversation,
    onStartQuiz: () => startQuiz('profile'),
    onResumeIntro: () => showIntro(onboardingProgress?.status === 'skipped' ? onboardingProgress.step : 0),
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
      } else if (quizReturn === 'chooser') {
        // Skipping the introduction hides older scores. Cancelling a retake keeps them visible.
        const previous = loadPortrait();
        const skipped = previous && { ...previous, skipped: true };
        if (skipped) savePortrait(skipped);
        spaces.setPortrait(skipped);
      }
      const sourceArtwork = panel?.querySelector('.portrait-preview, .volume-scene > canvas');
      onboardingController.reset();
      spaces.show(quizReturn, { focus: false, sourceArtwork });
    },
    onExit() {
      if (quizReturn === 'profile') spaces.focusProfile();
      else $('mode-open').focus({ preventScroll: true });
    },
  });
  const previewPortrait = preview === 'portrait' || standReplay === 'to-profile';
  spaces.setPortrait(previewPortrait && (!savedPortrait || savedPortrait.skipped)
    ? scoreProfile([2, 0, 2, 0, 2], savedPortrait?.pronouns ?? getIdentity().pronouns ?? '') : savedPortrait);
  spaces.setIntroProgress(onboardingProgress?.status);
  onboardingController = mountOnboarding({
    onComplete: () => startQuiz('chooser', true),
  });
  if (homePreview) {
    const destination = { home: 'chooser', cases: 'practice' }[preview] ?? preview;
    spaces.show(destination, { focus: false, catalog: preview === 'cases' });
  } else if (preview === 'portrait') {
    spaces.show('profile', { focus: false });
  } else if (preview === 'dialogue') {
    const item = CASE_CATEGORIES[0].cases.find(({ id }) => id === INTRO_CASE_ID);
    spaces.show('case', { item, focus: false });
  } else if (preview === 'review') {
    paused = false;
    showReview(false);
  } else if (preview === 'reflection-chat') {
    spaces.show('reflection', { focus: false });
    spaces.prepareReflection();
  } else if (preview === 'signup-done') {
    spaces.show('signup', { focus: false });
  } else if (introScenes.includes(preview) || query.get('scene') === 'intro') {
    spaces.show('intro');
    onboardingController.show(Math.max(0, introScenes.indexOf(preview)));
  } else if (preview === 'quiz') {
    startQuiz();
  } else if (preview === 'first-practice') {
    spaces.show('case');
    restart();
  } else if (onboardingProgress && !window.location.hostname.endsWith('.chatgpt.site')) {
    spaces.show(undefined, { focus: false });
  } else {
    spaces.show('intro');
    onboardingController.show();
  }
  // The direct chat preview has already published the guide’s active turn.
  if (preview !== 'reflection-chat') publishState();
  if (standReplay) void playStandReplay(standReplay, spaces);
  document.fonts.ready.then(layoutConversation);

  return destination => {
    if (destination === 'quiz') return startQuiz('profile');
    if (destination === 'intro') return showIntro();
    spaces.show(destination);
  };
}
