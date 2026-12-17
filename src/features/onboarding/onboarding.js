import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from '../../shared/card-carousel.js';
import { motionTime } from '../../preview/preview-tuning.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';

const glideDuration = 440;
const edgeCompression = .22;
const cardGap = 12;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = t => t * t * (3 - 2 * t);

export function mountOnboarding({ onComplete, onSkip }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const nextButton = document.getElementById('onboarding-next');
  const skipButton = document.getElementById('onboarding-skip');
  const progress = document.getElementById('onboarding-position');
  const quizOffer = document.getElementById('quiz-offer');
  const quizCard = document.getElementById('quiz-offer-card');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let stride = 0;
  let offerProgress = 0;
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
    return { card, art, copy };
  });
  track.replaceChildren(...cards.map(({ card }) => card));

  function measure() {
    const width = cards[0].card.offsetWidth;
    if (!width) return;
    // Adjacent cards compress by complementary amounts, keeping the gap constant.
    stride = width * (1 - edgeCompression / 2) + cardGap;
    carousel.repaint();
  }

  function placeCard(card, offset) {
    const edge = smoothstep(Math.min(1, Math.abs(offset)));
    const scaleX = 1 - edgeCompression * edge;
    const scaleY = 1 - .1 * edge;
    card.style.transform = `translateX(${stride * offset}px) scale(${scaleX}, ${scaleY})`;
    return edge;
  }

  function paint(index, phase = 0) {
    const position = index + phase + offerProgress;
    cards.forEach(({ card, art, copy }, order) => {
      const offset = order - position;
      const distance = Math.abs(offset);
      const visible = distance < 1.65;
      card.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      const edge = placeCard(card, offset);
      card.style.opacity = String(1 - edge * .28);
      card.style.clipPath = `inset(0 round ${2 + 16 * edge}px / ${2 + 160 * edge}px)`;
      art.style.opacity = copy.style.opacity = String(1 - edge);
    });
    if (screen.dataset.view === 'quiz-travel') {
      const edge = placeCard(quizCard, 1 - offerProgress);
      quizCard.style.opacity = String(1 - edge);
      quizOffer.style.setProperty('--offer-controls-opacity', String(clamp((offerProgress - .5) * 2, 0, 1)));
      screen.style.setProperty('--onboarding-footer-opacity', String(Math.max(0, 1 - offerProgress * 2)));
    }
  }

  function select(index) {
    screen.dataset.step = String(index);
    progress.textContent = `${index + 1} / ${cards.length}`;
    cards.forEach(({ card }, order) => {
      card.classList.toggle('is-current', order === index);
      card.setAttribute('aria-hidden', String(order !== index));
    });
  }

  carousel = createCardCarousel({
    stage,
    keyboardTarget: track,
    glideDuration: () => motionTime('intro', glideDuration),
    getCount: () => cards.length,
    paint,
    onChange: select,
    onMovingChange(value) {
      track.classList.toggle('is-dragging', value);
    },
    getTappedIndex(event) {
      const card = event.target.closest('.onboarding-card');
      return card ? Number(card.dataset.index) : undefined;
    },
    getWidth: () => stride,
    // Returning the pointer to its start should cancel even a fast reversal.
    commitDistance: .22,
    lockAxis: true,
    wheel: true,
  });

  nextButton.addEventListener('click', () => {
    if (screen.hidden || stage.inert) return;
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
    const duration = motionTime('intro', glideDuration);
    return new Promise((resolve) => {
      function frame(now) {
        const t = clamp((now - start) / duration, 0, 1);
        const eased = smoothstep(t);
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
