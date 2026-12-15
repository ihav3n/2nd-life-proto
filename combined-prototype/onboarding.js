import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from './card-carousel.js';
import { motionTime } from './preview-tuning.js';
import { makeCaseMotif } from './case-motifs.js';

const turnDuration = 440;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function mountOnboarding({ onComplete, onSkip }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const nextButton = document.getElementById('onboarding-next');
  const skipButton = document.getElementById('onboarding-skip');
  const progress = document.getElementById('onboarding-position');
  const quizScreen = document.getElementById('profile-quiz');
  const quizOffer = document.getElementById('quiz-offer');
  const quizCard = document.getElementById('quiz-offer-card');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const radius = Number.parseFloat(getComputedStyle(stage).perspective);
  let angleStep = 0;
  let offerProgress = 0;
  let moving = false;
  let carousel;

  const cards = ONBOARDING_CARDS.map(({ title, description, motif }, index) => {
    const card = document.createElement('article');
    card.className = 'onboarding-card';
    card.setAttribute('role', 'group');
    card.setAttribute('aria-roledescription', 'карточка знакомства');
    card.setAttribute('aria-label', `${index + 1} из ${ONBOARDING_CARDS.length}: ${title}`);
    card.dataset.index = String(index);

    const copy = document.createElement('div');
    copy.className = 'onboarding-card-copy';
    const heading = document.createElement('h1');
    heading.id = `onboarding-title-${index}`;
    heading.textContent = title;
    const text = document.createElement('p');
    text.textContent = description;
    copy.append(heading, text);
    const art = makeCaseMotif(motif);
    art.classList.add('onboarding-card-art');
    card.append(art, copy);
    return card;
  });
  track.replaceChildren(...cards);

  function measure() {
    // Neighboring cards are tangent to the same circle, with a small gap between their edges.
    angleStep = 2 * Math.atan(cards[0].offsetWidth / (2 * radius)) + 12 / radius;
    carousel.repaint();
  }

  function transform(offset, centered = false) {
    const angle = offset * angleStep;
    const x = radius * Math.sin(angle);
    const z = radius * (1 - Math.cos(angle));
    const translation = centered ? '-50%' : '0px';
    return `translate3d(calc(${translation} + ${x}px), ${translation}, ${z}px) rotateY(${-angle}rad)`;
  }

  function paint(index, phase = 0) {
    const position = index + phase + offerProgress;
    cards.forEach((card, order) => {
      const offset = order - position;
      const distance = Math.abs(offset);
      card.style.visibility = distance < 1.65 ? 'visible' : 'hidden';
      card.style.transform = transform(offset, true);
      card.style.opacity = String(1 - Math.min(distance, 1) * .28);
      card.style.setProperty('--card-copy-opacity', String(clamp(1.2 - distance * 1.45, 0, 1)));
    });
    if (screen.dataset.view === 'quiz-travel') {
      quizCard.style.transform = transform(1 - offerProgress);
      quizCard.style.opacity = String(clamp(offerProgress * 2.5, 0, 1));
      quizOffer.style.setProperty('--offer-controls-opacity', String(clamp((offerProgress - .5) * 2, 0, 1)));
      screen.style.setProperty('--onboarding-footer-opacity', String(Math.max(0, 1 - offerProgress * 2)));
    }
  }

  function select(index) {
    screen.dataset.step = String(index);
    progress.textContent = `${index + 1} / ${cards.length}`;
    cards.forEach((card, order) => {
      card.classList.toggle('is-current', order === index);
      card.setAttribute('aria-hidden', String(order !== index));
    });
  }

  carousel = createCardCarousel({
    stage,
    keyboardTarget: track,
    glideDuration: () => motionTime('intro', turnDuration),
    getCount: () => cards.length,
    paint,
    onChange: select,
    onMovingChange(value) {
      moving = value;
      track.classList.toggle('is-dragging', value);
    },
    getTappedIndex(event) {
      const card = event.target.closest('.onboarding-card');
      return card ? Number(card.dataset.index) : undefined;
    },
    getWidth: () => track.clientWidth * .78,
    lockAxis: true,
    wheel: true,
  });

  nextButton.addEventListener('click', () => {
    if (screen.hidden || stage.inert || moving) return;
    if (carousel.getIndex() < cards.length - 1) carousel.moveBy(1, { deliberate: true });
    else onComplete();
  });
  skipButton.addEventListener('click', () => {
    if (!screen.hidden && !stage.inert) onSkip(carousel.getIndex());
  });
  new ResizeObserver(measure).observe(track);

  function slideOffer(to) {
    const from = offerProgress;
    if (reduceMotion.matches) {
      offerProgress = to;
      carousel.repaint();
      return Promise.resolve();
    }
    const start = performance.now();
    const duration = motionTime('intro', turnDuration);
    return new Promise((resolve) => {
      function frame(now) {
        const t = clamp((now - start) / duration, 0, 1);
        const eased = t * t * (3 - 2 * t);
        offerProgress = from + (to - from) * eased;
        carousel.repaint();
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  function resetOfferStyles() {
    quizCard.style.removeProperty('transform');
    quizCard.style.removeProperty('opacity');
    quizOffer.style.removeProperty('--offer-controls-opacity');
    screen.style.removeProperty('--onboarding-footer-opacity');
  }

  return {
    async turnToOffer() {
      screen.dataset.view = 'quiz-travel';
      stage.inert = true;
      nextButton.inert = true;
      skipButton.inert = true;
      measure();
      carousel.cancel();
      await slideOffer(1);
      screen.dataset.view = 'quiz';
      resetOfferStyles();
    },
    async returnFromOffer() {
      screen.dataset.view = 'quiz-travel';
      carousel.repaint();
      await slideOffer(0);
      screen.dataset.view = 'focus';
      stage.inert = false;
      nextButton.inert = false;
      skipButton.inert = false;
      resetOfferStyles();
      nextButton.focus({ preventScroll: true });
    },
    reset() {
      offerProgress = 0;
      stage.inert = false;
      nextButton.inert = false;
      skipButton.inert = false;
      carousel.cancel();
    },
    show(step = 0) {
      screen.dataset.view = 'focus';
      offerProgress = 0;
      measure();
      carousel.reset(step);
      select(step);
    },
  };
}
