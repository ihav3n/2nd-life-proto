import { QUIZ_SCENES, scoreProfile } from './profile-quiz-data.js';
import { makeProfileChart, renderProfileMetrics, revealProfileChart } from './profile-chart.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';
import { playPortraitWave, portraitRevealDelay } from './portrait-wave.js';

const choicesForAddress = [
  ['Он / его', 'он/его'],
  ['Она / её', 'она/её'],
  ['Не указывать', ''],
];
const resultSummaries = {
  secure: 'Вы чаще говорили прямо о своих чувствах.',
  anxious: 'Вам было важно понять реакцию собеседника.',
  avoidant: 'Вы чаще брали паузу в разговоре.',
};
const questionMotifs = ['overlap', 'orbit', 'eye', 'wave', 'rings', 'hourglass'];
const totalSteps = QUIZ_SCENES.length + 1;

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
  const prompt = questionBody.querySelector('.quiz-prompt');
  const choices = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const easing = getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim();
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
  const offerTitle = byId('quiz-offer-title');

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
    setBusy(false);
  }

  async function leave(value) {
    if (busy) return;
    setBusy(true);
    screen.setAttribute('data-leaving', '');
    await onFinish(value, screen.querySelector('section:not([hidden])'));
    screen.removeAttribute('data-leaving');
    // The scene keeps this panel inert while it recedes behind Practice.
    busy = false;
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
          await completeQuiz(button);
        } else {
          await moveQuestion(index + 1);
        }
      });
      return button;
    }));
    questionBody.scrollTop = 0;
  }

  function rise(element, delay, duration, distance = 8) {
    return element.animate([
      { opacity: 0, transform: `translateY(${distance}px)` },
      { opacity: 1, transform: 'translateY(0)' },
    ], { delay, duration, easing, fill: 'backwards' });
  }

  // Each illustration is drawn from the same SVG primitives. Trace its
  // contours as the question comes into focus, then bring in the options.
  function revealQuestion(delay, direction = 0) {
    const offset = direction ? `translateX(${direction * 48}px)` : 'translateY(24px)';
    const timing = { delay, duration: 385, easing, fill: 'backwards' };
    const animations = [
      prompt.animate([
        { opacity: 0, transform: offset + ' scale(.94)' },
        { opacity: 1, transform: 'none' },
      ], timing),
      rise(answers, delay + 90, 240, 0),
    ];
    for (const path of motif.querySelectorAll('path, ellipse, line, polyline')) {
      path.setAttribute('pathLength', '1');
      animations.push(path.animate([
        { strokeDasharray: '1 1', strokeDashoffset: 1 },
        { strokeDasharray: '1 1', strokeDashoffset: 0 },
      ], { ...timing, duration: 440 }));
    }
    for (const [i, option] of Array.from(answers.children).entries()) {
      animations.push(rise(option, delay + 90 + i * 45, 240, 20));
    }
    return animations;
  }

  function foldInvitation() {
    const chart = offer.querySelector('.quiz-chart');
    const from = chart.getBoundingClientRect();
    const to = motif.getBoundingClientRect();
    const dy = to.top + to.height / 2 - from.top - from.height / 2;
    const scale = to.width / from.width;
    return [
      chart.animate([
        { opacity: 1, transform: 'none' },
        { opacity: .9, transform: `translateY(${dy}px) scale(${scale})`, offset: .74 },
        { opacity: 0, transform: `translateY(${dy}px) scale(${scale * .8})` },
      ], { duration: 520, easing: 'ease-in-out', fill: 'both' }),
      ...Array.from(offer.querySelectorAll('.onboarding-card-copy, footer, header'), node =>
        node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing, fill: 'both' })),
    ];
  }

  async function enterQuestions() {
    if (busy) return;
    setBusy(true);
    const animations = [];
    try {
      drawQuestion(-1);
      showPanel('questions');
      if (!reducedMotion.matches && questions.animate) {
        if (fromProfile) {
          animations.push(questions.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing }));
        } else {
          offer.hidden = false;
          animations.push(...foldInvitation());
        }
        animations.push(
          rise(questions.querySelector('.quiz-header'), 160, 280),
          ...revealQuestion(fromProfile ? 90 : 320),
        );
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
    } finally {
      offer.hidden = true;
      animations.forEach(animation => animation.cancel());
      setBusy(false);
      title.focus({ preventScroll: true });
    }
  }

  function drawResult(value) {
    byId('quiz-result-summary').textContent = resultSummaries[value.attachmentType];
    const chart = makeProfileChart(value.metrics);
    byId('quiz-result-chart').replaceChildren(chart);
    renderProfileMetrics(byId('quiz-result-metrics'), value.metrics);
    return chart;
  }

  function revealResult(chart, start) {
    const animations = revealProfileChart(chart, start + 360);
    animations.push(
      byId('quiz-result-title').animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: start, duration: 620, easing: 'cubic-bezier(.19,.64,.37,1)', fill: 'backwards',
      }),
      rise(byId('quiz-result-summary'), start + 180, 460),
    );
    const metrics = byId('quiz-result-metrics');
    animations.push(metrics.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: start + 600, duration: 440, easing, fill: 'backwards',
    }));
    for (const [index, row] of Array.from(metrics.children).entries()) {
      animations.push(rise(row, start + 680 + index * 80, 440));
    }
    // Fading the footer as a group isolates its backdrop filters from the scores.
    const footerStart = start + 900;
    for (const layer of result.querySelectorAll('.quiz-result-fade')) {
      animations.push(layer.animate([
        { opacity: 0, transform: 'translateY(32px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { delay: footerStart, duration: 620, easing: 'cubic-bezier(.19,.64,.37,1)', fill: 'backwards' }));
    }
    animations.push(byId('quiz-done').animate([
      { opacity: 0, transform: 'translateY(16px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { delay: footerStart + 60, duration: 560, easing: 'ease', fill: 'backwards' }));
    return animations;
  }

  async function completeQuiz(source) {
    setBusy(true);
    const chart = drawResult(portrait);
    const resultTitle = byId('quiz-result-title');
    let backdrop;
    result.hidden = false;
    result.querySelector('.quiz-result-body').scrollTop = 0;
    try {
      if (!reducedMotion.matches && result.animate) {
        screen.dataset.panel = 'result';
        // The lens hides its destination until the sweep clears the whole screen.
        // Give it only the background so the live heading can fade in earlier.
        backdrop = document.createElement('div');
        backdrop.className = 'quiz-wave-backdrop';
        result.before(backdrop);
        const wave = playPortraitWave(screen, questions, backdrop, source);
        // Without WebGL the library runs a short crossfade instead of the lens.
        const delay = screen.querySelector(':scope > canvas') ? portraitRevealDelay : 180;
        const animations = revealResult(chart, delay);
        try {
          const reveal = Promise.allSettled(animations.map(animation => animation.finished));
          await Promise.all([wave, reveal]);
        } finally {
          animations.forEach(animation => animation.cancel());
        }
      }
    } finally {
      backdrop?.remove();
      showPanel('result');
      setBusy(false);
      resultTitle.focus({ preventScroll: true });
    }
  }

  async function moveQuestion(index) {
    if (busy) return;
    setBusy(true);
    let outgoing;
    try {
      const direction = Math.sign(index - step);
      if (!reducedMotion.matches && questionBody.animate) {
        // Keep the old scroll position under the new step without duplicating live IDs.
        outgoing = questionBody.cloneNode(true);
        outgoing.inert = true;
        outgoing.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        questionBody.before(outgoing);
        outgoing.scrollTop = questionBody.scrollTop;
      }
      drawQuestion(index);
      if (outgoing) {
        const animations = [
          outgoing.animate([
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: `translateX(${-direction * 42}px) scale(.94)` },
          ], { duration: 220, easing: 'ease-in-out', fill: 'both' }),
          ...revealQuestion(200, direction),
        ];
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
    } finally {
      outgoing?.remove();
      setBusy(false);
      title.focus({ preventScroll: true });
    }
  }

  async function returnToOffer() {
    setBusy(true);
    try {
      if (!reducedMotion.matches && questions.animate) {
        const exit = questions.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 75, easing, fill: 'both',
        });
        await exit.finished.catch(() => {});
        showPanel('offer');
        exit.cancel();
        await offer.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 145, easing,
        }).finished.catch(() => {});
      } else {
        showPanel('offer');
      }
    } finally {
      setBusy(false);
      offerTitle.focus({ preventScroll: true });
    }
  }

  byId('quiz-start').addEventListener('click', enterQuestions);
  byId('quiz-back').addEventListener('click', () => {
    if (busy) return;
    if (step !== -1) moveQuestion(step - 1);
    else if (fromProfile) leave(null);
    else returnToOffer();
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
      if (fromProfile) return enterQuestions();
      showPanel('offer');
      setBusy(fromCards);
      if (!fromCards) offerTitle.focus({ preventScroll: true });
    },
    finishArrival() {
      setBusy(false);
      offerTitle.focus({ preventScroll: true });
    },
  };
}
