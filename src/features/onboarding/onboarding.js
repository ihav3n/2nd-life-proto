import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from '../../shared/card-carousel.js';
import { motionTime } from '../../preview/preview-tuning.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';

const turnDuration = 440;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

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
  let radius = 0;
  let angleStep = 0;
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
    return { card, art, heading, text };
  });
  track.replaceChildren(...cards.map(({ card }) => card));

  function measure() {
    const width = cards[0].card.offsetWidth;
    if (!width) return;
    // A radius of one card width keeps the same turn and a 12px seam on every phone.
    radius = width;
    angleStep = 2 * Math.atan(.5) + 12 / radius;
    carousel.repaint();
  }

  function transform(offset, centered = false) {
    const angle = offset * angleStep;
    const x = radius * Math.sin(angle);
    // Keep the nearer edge in the screen plane, clear of the counter and skip button.
    const z = -Math.abs(x) / 2;
    const translation = centered ? '-50%' : '0px';
    return `translate3d(calc(${translation} + ${x}px), ${translation}, ${z}px) rotateY(${angle}rad)`;
  }

  function paintLayers({ art, heading, text }, offset) {
    const distance = Math.abs(offset);
    const shift = reduceMotion.matches ? 0 : clamp(offset, -1, 1);
    const depth = Math.abs(shift);
    art.style.transform = shift ? `translate(${-shift * 62}%, ${-depth * 16}%) scale(${1 + depth * .18})` : '';
    heading.style.transform = shift ? `translate(${-shift * 9}%, ${depth * 8}%)` : '';
    text.style.transform = shift ? `translate(${shift * 7}%, ${depth * 34}%)` : '';
    art.style.opacity = String(.92 * clamp(1.2 - distance * 1.3, 0, 1));
    heading.style.opacity = String(clamp(1.3 - distance * 1.55, 0, 1));
    text.style.opacity = String(clamp(1.2 - distance * 1.7, 0, 1));
  }

  function paint(index, phase = 0) {
    const position = index + phase + offerProgress;
    cards.forEach((layers, order) => {
      const { card } = layers;
      const offset = order - position;
      const distance = Math.abs(offset);
      const visible = distance < 1.65;
      card.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      card.style.transform = transform(offset, true);
      card.style.opacity = String(1 - Math.min(distance, 1) * .28);
      paintLayers(layers, offset);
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
    cards.forEach(({ card }, order) => {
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
      track.classList.toggle('is-dragging', value);
    },
    getTappedIndex(event) {
      const card = event.target.closest('.onboarding-card');
      return card ? Number(card.dataset.index) : undefined;
    },
    getWidth: () => radius * angleStep,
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
