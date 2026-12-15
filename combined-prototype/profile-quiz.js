import { QUIZ_SCENES, scoreProfile } from './profile-quiz-data.js';
import { makeProfileChart, profileMetricColor, revealProfileChart } from './profile-chart.js';
import { makeCaseMotif } from './case-motifs.js';
import { revealSpaceElements } from './mode-flight.js';

const choicesForAddress = [
  ['Он / его', 'он/его'],
  ['Она / её', 'она/её'],
  ['Не указывать', ''],
];
const resultSummaries = {
  secure: 'В этих ситуациях вы чаще выбирали говорить прямо или спокойно принимать то, что происходит.',
  anxious: 'В этих ситуациях вы чаще беспокоились о реакции собеседника или старались быстро прояснить отношения.',
  avoidant: 'В этих ситуациях вы чаще выбирали дистанцию, паузу или смену темы.',
};
const questionMotifs = ['overlap', 'orbit', 'eye', 'wave', 'rings', 'hourglass'];
const totalSteps = QUIZ_SCENES.length + 1;

export function mountProfileInvitation(container, headingId) {
  const content = document.getElementById('profile-invitation-template').content.cloneNode(true);
  const heading = content.querySelector('h1');
  heading.id = headingId;
  content.querySelector('.quiz-chart').append(makeProfileChart());
  container.append(content);
  return heading;
}

export function mountProfileQuiz({ onReturnToCards, onFinish, onExit }) {
  const byId = (id) => document.getElementById(id);
  const screen = byId('profile-quiz');
  const offer = byId('quiz-offer');
  const offerBack = byId('quiz-offer-back');
  const questions = byId('quiz-questions');
  const result = byId('quiz-result');
  const title = byId('quiz-title');
  const context = byId('quiz-context');
  const motif = byId('quiz-motif');
  const answers = byId('quiz-answers');
  const progress = byId('quiz-progress');
  const questionBody = questions.querySelector('.quiz-question-body');
  const choices = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let step = -1;
  let pronouns;
  let portrait;
  let backToCards;
  let fromProfile;
  let busy = false;
  let pointer;

  const segments = Array.from({ length: totalSteps }, () => document.createElement('span'));
  progress.setAttribute('aria-valuemin', '0');
  progress.setAttribute('aria-valuemax', String(totalSteps));
  byId('quiz-progress-track').append(...segments);
  const offerTitle = mountProfileInvitation(byId('quiz-offer-card'), 'quiz-offer-title');

  function showPanel(panel) {
    screen.dataset.panel = panel;
    offer.hidden = panel !== 'offer';
    questions.hidden = panel !== 'questions';
    result.hidden = panel !== 'result';
  }

  function setBusy(value) {
    busy = value;
    screen.inert = value;
  }

  async function returnToCards() {
    if (!backToCards || busy) return;
    setBusy(true);
    await onReturnToCards();
    screen.hidden = true;
    setBusy(false);
  }

  async function leave(value) {
    if (busy) return;
    setBusy(true);
    screen.setAttribute('data-leaving', '');
    await onFinish(value, screen.querySelector('section:not([hidden])'));
    screen.hidden = true;
    screen.removeAttribute('data-leaving');
    setBusy(false);
    onExit();
  }

  function drawQuestion(index) {
    step = index;
    const scene = QUIZ_SCENES[index];
    motif.replaceChildren(makeCaseMotif(questionMotifs[index + 1]));
    title.textContent = scene?.title ?? 'Как к вам обращаться?';
    context.textContent = scene
      ? (typeof scene.context === 'string' ? scene.context : scene.context[pronouns ?? ''])
      : 'Это поможет подобрать формулировки в ситуациях.';
    const current = index + 2;
    progress.setAttribute('aria-valuenow', String(current));
    progress.setAttribute('aria-valuetext', `Шаг ${current} из ${totalSteps}`);
    segments.forEach((segment, position) => segment.toggleAttribute('data-reached', position < current));
    const items = scene?.answers ?? choicesForAddress;
    answers.replaceChildren(...items.map(([text, value], option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiz-option';
      button.textContent = text;
      if (scene ? choices[index] === option : pronouns === value) button.dataset.chosen = '';
      button.addEventListener('click', async () => {
        if (busy) return;
        if (scene) choices[index] = option;
        else pronouns = value;
        answers.querySelector('[data-chosen]')?.removeAttribute('data-chosen');
        button.dataset.chosen = '';
        if (index === QUIZ_SCENES.length - 1) {
          portrait = scoreProfile(choices, pronouns ?? '');
          await completeQuiz();
        } else {
          await moveQuestion(index + 1);
        }
      });
      return button;
    }));
    questionBody.scrollTop = 0;
  }

  function drawResult(value) {
    byId('quiz-result-summary').textContent = resultSummaries[value.attachmentType];
    const chart = makeProfileChart(value.metrics);
    byId('quiz-result-chart').replaceChildren(chart);
    const metrics = [...byId('profile-metrics').children].map((row) => {
      const item = row.cloneNode(true);
      const score = item.querySelector('dd');
      const percent = value.metrics[score.dataset.metric];
      score.textContent = `${percent}%`;
      item.style.setProperty('--metric', profileMetricColor(percent));
      score.removeAttribute('data-metric');
      return item;
    });
    byId('quiz-result-metrics').replaceChildren(...metrics);
    result.querySelector('.quiz-result-body').scrollTop = 0;
    return chart;
  }

  async function completeQuiz() {
    setBusy(true);
    const chart = drawResult(portrait);
    const resultTitle = byId('quiz-result-title');
    if (reducedMotion.matches || !result.animate) {
      showPanel('result');
      setBusy(false);
      resultTitle.focus({ preventScroll: true });
      return;
    }

    // Put the result in place immediately. Keep the previous question only for the crossfade.
    result.hidden = false;
    screen.dataset.panel = 'result';
    const footer = result.querySelector('.intro-footer');
    footer.inert = true;
    const { animations, duration } = revealProfileChart(chart);
    const scoreRows = byId('quiz-result-metrics').children;
    const detailReveals = revealSpaceElements([byId('quiz-result-summary'), ...scoreRows, footer], {
      delay: duration + 30, duration: 340, stagger: 60,
    });
    const easing = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
    const exit = questions.animate([
      { opacity: 1 }, { opacity: 0 },
    ], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    const entrance = result.animate([
      { opacity: 0, translate: '0 6px' },
      { opacity: 1, translate: 'none' },
    ], { duration: 410, easing });

    await exit.finished.catch(() => {});
    showPanel('result');
    exit.cancel();
    setBusy(false);
    resultTitle.focus({ preventScroll: true });
    await Promise.allSettled([entrance.finished, ...[...animations, ...detailReveals].map((animation) => animation.finished)]);
    [...animations, ...detailReveals].forEach((animation) => animation.cancel());
    footer.inert = false;
  }

  async function transition(panel, heading, update) {
    if (busy) return;
    setBusy(true);
    const panels = { offer, questions };
    const stayingInQuestions = panel === 'questions' && screen.dataset.panel === 'questions';
    const outgoing = stayingInQuestions ? questionBody : panels[screen.dataset.panel];
    const incoming = stayingInQuestions ? questionBody : panels[panel];

    try {
      if (!reducedMotion.matches) {
        const easing = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
        const exit = outgoing.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: stayingInQuestions ? 35 : 0, duration: 75, easing, fill: 'both',
        });
        await exit.finished.catch(() => {});
        update?.();
        showPanel(panel);
        exit.cancel();
        await incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 145, easing,
        }).finished.catch(() => {});
      } else {
        update?.();
        showPanel(panel);
      }
    } finally {
      setBusy(false);
    }
    heading.focus({ preventScroll: true });
  }

  function moveQuestion(index) {
    return transition('questions', title, () => drawQuestion(index));
  }

  byId('quiz-start').addEventListener('click', () => moveQuestion(-1));
  byId('quiz-back').addEventListener('click', () => {
    if (busy) return;
    if (step !== -1) moveQuestion(step - 1);
    else if (fromProfile) leave(null);
    else transition('offer', offerTitle);
  });
  byId('quiz-done').addEventListener('click', () => leave(portrait));
  offerBack.addEventListener('click', returnToCards);
  for (const button of screen.querySelectorAll('[data-quiz-skip]')) {
    button.addEventListener('click', () => leave(null));
  }
  offer.addEventListener('pointerdown', (event) => {
    if (!backToCards || busy || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    offer.setPointerCapture(event.pointerId);
  });
  offer.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const x = event.clientX - pointer.x;
    const y = event.clientY - pointer.y;
    pointer = null;
    if (Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.45) returnToCards();
  });
  offer.addEventListener('pointercancel', () => { pointer = null; });

  return {
    show({ fromCards = false, startQuestions = false } = {}) {
      choices.length = 0;
      pronouns = undefined;
      portrait = null;
      backToCards = fromCards;
      fromProfile = startQuestions;
      offerBack.hidden = !fromCards;
      screen.hidden = false;
      if (fromProfile) drawQuestion(-1);
      showPanel(fromProfile ? 'questions' : 'offer');
      setBusy(fromCards);
      if (!fromCards) (fromProfile ? title : offerTitle).focus({ preventScroll: true });
    },
    finishArrival() {
      setBusy(false);
      offerTitle.focus({ preventScroll: true });
    },
  };
}
