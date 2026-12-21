import { interfaceCopy } from '../../shared/interface-copy.js';
import { QUIZ_SCENES, scoreProfile } from './profile-quiz-data.js';
import { mountPortrait, presentPortrait } from './volume/volume.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';
import { pronounOptions } from '../../shared/pronouns.js';
import { preloadSuccessWave } from '../../shared/success-wave.js';

const questionMotifs = ['address', 'birds', 'eye', 'calendar', 'soup', 'evening'];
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
    title.textContent = interfaceCopy(scene?.title ?? 'Как к вам обращаться?');
    context.textContent = interfaceCopy(scene
      ? (typeof scene.context === 'string' ? scene.context : (scene.context[pronouns] ?? scene.context['']))
      : 'Это поможет подобрать формулировки в ситуациях');
    const current = index + 2;
    progress.setAttribute('aria-valuenow', String(current));
    progress.setAttribute('aria-valuetext', `Шаг ${current} из ${totalSteps}`);
    segments.forEach((segment, position) => segment.toggleAttribute('data-reached', position < current));
    const items = scene?.answers ?? pronounOptions.map(([value, text]) => [text, value]);
    answers.replaceChildren(...items.map(([text, value], option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice-button quiz-option';
      button.textContent = interfaceCopy(text);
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
    const timing = { delay, duration: 280, easing, fill: 'backwards' };
    const animations = [
      prompt.animate([
        { opacity: 0, transform: offset + ' scale(.94)' },
        { opacity: 1, transform: 'none' },
      ], timing),
      rise(answers, delay + 60, 120, 0),
    ];
    for (const path of motif.querySelectorAll('path, ellipse, line, polyline')) {
      path.setAttribute('pathLength', '1');
      animations.push(path.animate([
        { strokeDasharray: '1 1', strokeDashoffset: 1 },
        { strokeDasharray: '1 1', strokeDashoffset: 0 },
      ], timing));
    }
    for (const [i, option] of Array.from(answers.children).entries()) {
      animations.push(rise(option, delay + 60 + i * 32, 160, 12));
    }
    return animations;
  }

  function transitionQuestion(outgoing, direction, entering = false) {
    // The invitation has more content. Give the same slide 120ms more
    // and leave its chart at its natural size until it fades away.
    const extra = entering ? 120 : 0;
    const shift = `translateX(${-direction * 42}px)`;
    return [
      outgoing.animate([
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: entering ? shift : shift + ' scale(.94)' },
      ], { duration: 220 + extra, easing: 'ease-in-out', fill: 'both' }),
      ...revealQuestion(160 + extra, direction),
    ];
  }

  async function enterQuestions() {
    if (busy) return;
    preloadSuccessWave();
    setBusy(true);
    const animations = [];
    try {
      drawQuestion(-1);
      showPanel('questions');
      if (!reducedMotion.matches && questions.animate) {
        if (fromProfile) {
          animations.push(
            questions.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing }),
            ...revealQuestion(90),
          );
        } else {
          offer.hidden = false;
          animations.push(...transitionQuestion(offer, 1, true));
        }
        animations.push(rise(questions.querySelector('.quiz-header'), 160, 280));
        await Promise.allSettled(animations.map(animation => animation.finished));
      }
    } finally {
      offer.hidden = true;
      animations.forEach(animation => animation.cancel());
      setBusy(false);
      title.focus({ preventScroll: true });
    }
  }

  let resultView;
  async function completeQuiz(source) {
    setBusy(true);
    const box = source.getBoundingClientRect();
    const origin = (box.top + box.height / 2 - screen.getBoundingClientRect().top) / screen.clientHeight;
    byId('quiz-done').textContent = fromProfile ? 'В профиль' : 'К практике';
    screen.dataset.panel = 'result';
    result.hidden = false;
    try {
      const chart = byId('quiz-result-chart');
      resultView = reducedMotion.matches
        ? mountPortrait(chart, portrait.metrics)
        : await presentPortrait(screen, questions, chart, portrait.metrics, origin);
    } finally {
      showPanel('result');
      setBusy(false);
      byId('quiz-result-title').focus({ preventScroll: true });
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
        const animations = transitionQuestion(outgoing, direction);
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
      resultView?.destroy();
      resultView = undefined;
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
