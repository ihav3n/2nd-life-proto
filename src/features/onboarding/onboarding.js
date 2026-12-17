import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from '../../shared/card-carousel.js';
import { motionTime } from '../../preview/preview-tuning.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';

const glideDuration = 440;
const sideScale = .76;
const cardGap = 12;
const commitDistance = .22;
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
  const offerTitle = document.getElementById('quiz-offer-title');
  const offerDescription = quizCard.querySelector('p');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let stride = 0;
  let perspective = 0;
  let offerExtra = 0;
  let offerProgress = 0;
  let lastCardDrag = 0;
  let swipeStart;
  let carousel;
  let gloss;
  let glossRequested = false;
  const faces = [];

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
    const width = cards[0].offsetWidth;
    if (!width || reduceMotion.matches) {
      gloss?.destroy();
      gloss = undefined;
      glossRequested = false;
      if (!width) return;
    } else if (!glossRequested) {
      glossRequested = true;
      import('./card-gloss.js').then(({ createCardGloss }) => {
        if (!glossRequested || gloss || !track.clientWidth) return;
        gloss = createCardGloss(track);
        gloss?.resize(cards[0].offsetWidth, cards[0].offsetHeight);
        carousel.repaint();
      }).catch(() => {
        // A missing optional shader must leave the carousel usable.
        glossRequested = false;
      });
    } else {
      gloss?.resize(width, cards[0].offsetHeight);
    }
    perspective = width * 3;
    stride = width * (1 + sideScale) / 2 + cardGap;
    offerExtra = Math.max(0, (quizCard.offsetWidth - width) / 2);
    carousel.repaint();
  }

  function placeCard(card, offset, opacity = 1, travel = stride) {
    const edge = smoothstep(Math.min(1, Math.abs(offset)));
    // Complementary projected sizes keep the gap open. Translate after projection
    // so the card centre follows the pointer independently of depth.
    const projectedScale = 1 - (1 - sideScale) * edge;
    // Retain most of the size change even in renderers that flatten 3D layers.
    const scale = 1 - .18 * edge;
    const depth = perspective * (1 - scale / projectedScale);
    const tilt = 4 * edge * (1 - edge);
    const yaw = reduceMotion.matches ? 0 : Math.sign(offset) * (edge * 14 + tilt * 11);
    if (gloss && Math.abs(offset) < 1 && card !== quizCard) {
      faces.push([travel * offset, yaw * Math.PI / 180, projectedScale, opacity * (1 - edge)]);
    }
    card.style.transform = edge
      ? `translateX(${travel * offset}px) perspective(${perspective}px) translateZ(${depth}px) rotateY(${yaw}deg) scale(${scale})`
      : 'none';
    card.style.filter = edge ? `blur(${4 * edge ** 2}px)` : 'none';
    card.style.opacity = String(opacity * (1 - edge * .28));
  }

  function paint(index, phase = 0) {
    lastCardDrag = index === cards.length - 1 ? Math.max(0, phase) : 0;
    const position = index + phase + offerProgress;
    faces.length = 0;
    cards.forEach((card, order) => {
      const offset = order - position;
      const distance = Math.abs(offset);
      const visible = distance < 1.65;
      card.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      placeCard(card, offset, 1 - smoothstep(offerProgress), stride + offerExtra * offerProgress);
    });
    gloss?.draw(faces);
    if (screen.dataset.view === 'quiz-travel') {
      placeCard(quizCard, 1 - offerProgress, smoothstep(offerProgress), stride + offerExtra);
      const controls = smoothstep(clamp((offerProgress - .62) / .38, 0, 1));
      quizOffer.style.setProperty('--offer-controls-opacity', String(controls));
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
    commitDistance,
    lockAxis: true,
    wheel: true,
  });

  // The offer is a separate scene. Carry the carousel's edge drag into its
  // handoff before the carousel can spring back to the final card.
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0 && carousel.getIndex() === cards.length - 1) {
      swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  stage.addEventListener('pointerup', event => {
    if (swipeStart?.id !== event.pointerId || !stage.hasPointerCapture(event.pointerId)) return;
    const dx = swipeStart.x - event.clientX;
    const dy = swipeStart.y - event.clientY;
    swipeStart = null;
    if (dx < stride * commitDistance || dx <= Math.abs(dy)) return;
    offerProgress = lastCardDrag;
    carousel.cancel();
    onComplete();
  }, true);
  stage.addEventListener('lostpointercapture', () => { swipeStart = null; });

  nextButton.addEventListener('click', () => {
    if (screen.hidden || stage.inert) return;
    if (carousel.getIndex() < cards.length - 1) carousel.moveBy(1, { deliberate: true });
    else if (!track.classList.contains('is-dragging')) onComplete();
  });
  skipButton.addEventListener('click', () => {
    if (!screen.hidden && !stage.inert) onSkip(carousel.getIndex());
  });
  new ResizeObserver(measure).observe(track);
  reduceMotion.addEventListener('change', measure);

  // Keep the sweep continuous with the drag. Give the content its own time
  // to settle even when the swipe has already covered most of the distance.
  function revealOffer(travel) {
    const easing = 'cubic-bezier(.23, 1, .32, 1)';
    const reveal = (element, delay, distance, scale = 1) => element.animate([
      { opacity: 0, transform: `translateY(${distance}px) scale(${scale})` },
      { opacity: 1, transform: 'none' },
    ], { delay, duration: motionTime('intro', 740), easing, fill: 'backwards' });
    return [
      reveal(quizCard.querySelector('.quiz-chart'), travel * .4, 0, .81),
      reveal(offerTitle, travel * .8, 18),
      reveal(offerDescription, travel * .8 + motionTime('intro', 140), 16),
      reveal(quizOffer.querySelector('.intro-footer'), travel * .8 + motionTime('intro', 280), 16),
    ];
  }

  async function slideOffer(to) {
    const from = offerProgress;
    if (reduceMotion.matches) {
      offerProgress = to;
      carousel.repaint();
      return;
    }
    const start = performance.now();
    const duration = motionTime('intro', to ? 610 : glideDuration) * Math.abs(to - from);
    const reveal = to ? revealOffer(duration) : [];
    await new Promise((resolve) => {
      function frame(now) {
        const t = duration ? clamp((now - start) / duration, 0, 1) : 1;
        const eased = smoothstep(t);
        offerProgress = from + (to - from) * eased;
        carousel.repaint();
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    await Promise.allSettled(reveal.map(animation => animation.finished));
  }

  function resetOfferStyles() {
    quizCard.style.removeProperty('transform');
    quizCard.style.removeProperty('filter');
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
      measure();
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
