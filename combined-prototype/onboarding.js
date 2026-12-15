import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from './card-carousel.js';
import { makeCaseMotif } from './case-motifs.js';
import { CAMERA_GLIDE_DURATION, createOnboardingScene } from './onboarding-camera.js';
import { mountOnboardingSpace } from './onboarding-space.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothRange = (start, end, value) => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};
const overviewHold = 720;
const approachDuration = 1480;
const offerTurnDuration = 1360;
const offerArcSteps = 1.55;

export function mountOnboarding({ onComplete }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const quizScreen = document.getElementById('profile-quiz');
  const quizCard = document.getElementById('quiz-offer-card');
  const nextButton = document.getElementById('onboarding-next');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const perspectiveDepth = Number.parseFloat(getComputedStyle(stage).perspective) || 1000;
  const space = mountOnboardingSpace(screen, stage, reduceMotion);
  let activeIndex = 0;
  let overview = 0;
  let entryTimer = 0;
  let entryFrame = 0;
  let quizFrame = 0;
  let quizPosition = 0;
  let carousel;
  let scene;
  let originToTrack = 0;
  let originToCenter = 0;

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

  function measureScene() {
    const width = track.clientWidth;
    if (!width) return;
    const screenRect = screen.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const perspectiveOriginY = stageRect.top + stage.clientHeight * 0.46;
    const cardWidth = cards[0].offsetWidth;
    scene = createOnboardingScene({
      count: cards.length,
      viewportWidth: width,
      cardWidth,
      cardHeight: cards[0].offsetHeight,
      perspective: perspectiveDepth,
      closeDepth: perspectiveDepth,
      overviewCenterY: screenRect.top + screenRect.height / 2 - perspectiveOriginY,
    });
    const targetCenterY = stageRect.top + stage.clientHeight / 2;
    const trackCenterY = track.getBoundingClientRect().top + track.clientHeight / 2;
    originToTrack = perspectiveOriginY - trackCenterY;
    originToCenter = targetCenterY - perspectiveOriginY;
    space.resize({ width, height: screenRect.height, originY: perspectiveOriginY - screenRect.top, perspective: perspectiveDepth });
  }

  function paint(selectedIndex = activeIndex, phase = 0) {
    if (!scene) return;
    const position = selectedIndex + phase;
    const onQuizPath = screen.hasAttribute('data-quiz-space');
    const turningToOffer = screen.dataset.view === 'quiz-travel';
    const offerProgress = onQuizPath ? Math.min(1, quizPosition) : 0;
    const turn = smoothRange(0, 1, offerProgress);
    const cameraPosition = position + offerProgress * offerArcSteps + Math.max(0, quizPosition - 1) * .65;
    const withdrawal = onQuizPath ? .52 * Math.sin(Math.PI * offerProgress) ** 2 : undefined;
    const camera = scene.camera(cameraPosition, overview, withdrawal);
    const sharedSpace = Math.max(camera.sharedSpace, turn * .38);
    const verticalShift = (1 - overview) * originToCenter * camera.depth / perspectiveDepth;
    const targetPosition = turningToOffer ? position + offerArcSteps : Math.round(cameraPosition);
    const target = scene.project(targetPosition, camera);
    track.style.setProperty('--card-surface-opacity', String(.2 + sharedSpace * .24));
    space.paint(camera, sharedSpace, verticalShift, target.depth);
    screen.style.setProperty('--intro-space-opacity', String(1 - turn * .62));
    if (turningToOffer) paintOffer(target, verticalShift, offerProgress);
    if (screen.dataset.view !== 'quiz') paintCards(camera, selectedIndex, position, verticalShift);
  }

  function paintCards(camera, selectedIndex, position, verticalShift) {
    const cameraY = originToTrack + verticalShift;
    const arrival = 1 - smoothRange(.2, .68, quizPosition);
    cards.forEach((card, index) => {
      const { x, y, z, yaw, depth } = scene.project(index, camera);
      const distance = Math.abs(index - position);
      const proximity = 1 - smoothRange(.04, .94, distance);
      const side = 1 - overview;
      const visibility = 1 - smoothRange(.55, 1.66, distance);
      const nearClip = clamp((depth / perspectiveDepth - .3) / .25, 0, 1);
      const opacity = (overview * .94 + side * visibility) * nearClip * arrival;
      const blur = smoothRange(0, 1.7, distance) * 2 * side;

      card.style.setProperty('--card-x', `${x}px`);
      card.style.setProperty('--card-y', `${cameraY + y}px`);
      card.style.setProperty('--card-z', `${z}px`);
      card.style.setProperty('--card-yaw', `${yaw}deg`);
      card.style.setProperty('--card-opacity', String(opacity));
      card.style.setProperty('--card-copy-opacity', String((overview * .76 + side * proximity) * arrival));
      card.style.setProperty('--card-blur', `${blur}px`);
      card.style.setProperty('--card-art-blur', `${blur * 2}px`);
      card.style.setProperty('--card-art-opacity', String(.4 + .52 * (overview + side * proximity)));
      card.classList.toggle('is-current', index === selectedIndex && Math.abs(position - selectedIndex) < 0.5);
      card.classList.toggle('is-nearby', overview > 0 || distance < 1.55);
      card.setAttribute('aria-hidden', String(index !== selectedIndex));
    });
  }

  function render() {
    screen.dataset.step = String(activeIndex);
    cards.forEach((card, index) => {
      if (index === activeIndex) card.setAttribute('aria-labelledby', `onboarding-title-${index}`);
      else card.removeAttribute('aria-labelledby');
    });
    carousel?.repaint();
  }

  function stopEntry() {
    clearTimeout(entryTimer);
    entryTimer = 0;
    cancelAnimationFrame(entryFrame);
    entryFrame = 0;
  }

  function beginApproach() {
    if (screen.hidden || overview === 0 || entryFrame) return;
    stopEntry();
    screen.dataset.view = 'approach';
    const started = performance.now();
    const frame = (now) => {
      const t = reduceMotion.matches ? 1 : clamp((now - started) / approachDuration, 0, 1);
      overview = 1 - t ** 3 * (t * (6 * t - 15) + 10);
      if (t < 1) {
        carousel.repaint();
        entryFrame = requestAnimationFrame(frame);
      } else {
        entryFrame = 0;
        screen.dataset.view = 'focus';
        render();
      }
    };
    entryFrame = requestAnimationFrame(frame);
  }

  carousel = createCardCarousel({
    stage,
    keyboardTarget: track,
    glideDuration: CAMERA_GLIDE_DURATION,
    getCount: () => cards.length,
    paint,
    onChange: (index) => {
      activeIndex = index;
      render();
    },
    onMovingChange: (moving) => track.classList.toggle('is-dragging', moving),
    onInput: beginApproach,
    getTappedIndex: (event) => {
      if (overview > 0) return undefined;
      const card = event.target.closest('.onboarding-card');
      return card ? Number(card.dataset.index) : undefined;
    },
    getWidth: () => Math.max(280, track.clientWidth || window.innerWidth),
  });

  nextButton.addEventListener('click', (event) => {
    if (screen.hidden || quizFrame) return;
    if (overview > 0) {
      beginApproach();
      return;
    }
    if (event.detail > 0 && document.activeElement === nextButton) nextButton.blur();
    if (activeIndex < cards.length - 1) {
      carousel.moveBy(1, { deliberate: true });
      return;
    }
    onComplete();
  });

  window.addEventListener('resize', () => {
    if (screen.hidden) return;
    measureScene();
    if (screen.hasAttribute('data-quiz-space')) paint();
    else carousel.repaint();
  });
  render();

  function paintOffer({ x, y, z, yaw }, verticalShift, progress) {
    // The portrait occupies a point on the same arc as the cards and the particle field.
    const centerY = y + originToTrack + verticalShift;
    quizCard.style.transform = `translate3d(${x}px, ${centerY}px, ${z}px) rotateY(${yaw}deg)`;
    quizCard.style.opacity = String(smoothRange(.27, .72, progress));
    quizScreen.style.setProperty('--offer-copy-opacity', String(smoothRange(.59, .92, progress)));
    quizScreen.style.setProperty('--offer-nav-opacity', String(smoothRange(.73, .97, progress)));
    quizScreen.style.setProperty('--offer-controls-opacity', String(smoothRange(.67, .95, progress)));
    screen.style.setProperty('--onboarding-footer-opacity', String(1 - smoothRange(.03, .24, progress)));
  }

  function travelQuiz(to, duration) {
    const from = quizPosition;
    if (reduceMotion.matches || !duration) {
      quizPosition = to;
      paint();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      function frame(now) {
        const t = clamp((now - start) / duration, 0, 1);
        const ease = t ** 3 * (t * (6 * t - 15) + 10);
        quizPosition = from + (to - from) * ease;
        paint();
        if (t < 1) quizFrame = requestAnimationFrame(frame);
        else {
          quizFrame = 0;
          resolve();
        }
      }
      quizFrame = requestAnimationFrame(frame);
    });
  }

  function clearOfferMotion() {
    quizCard.removeAttribute('style');
    for (const property of ['--offer-copy-opacity', '--offer-nav-opacity', '--offer-controls-opacity']) {
      quizScreen.style.removeProperty(property);
    }
  }

  async function turnToOffer(fromCards) {
    stopEntry();
    carousel.cancel();
    screen.hidden = false;
    screen.setAttribute('data-quiz-space', '');
    screen.dataset.view = fromCards ? 'quiz-travel' : 'quiz';
    stage.inert = true;
    nextButton.inert = true;
    overview = 0;
    if (!fromCards) quizPosition = 1;
    measureScene();
    paint();
    if (fromCards) {
      await travelQuiz(1, offerTurnDuration);
      screen.dataset.view = 'quiz';
      clearOfferMotion();
    }
  }

  async function returnFromOffer() {
    screen.dataset.view = 'quiz-travel';
    paint();
    await travelQuiz(0, offerTurnDuration);
    screen.removeAttribute('data-quiz-space');
    screen.dataset.view = 'focus';
    stage.inert = false;
    nextButton.inert = false;
    clearOfferMotion();
    nextButton.focus({ preventScroll: true });
  }

  function hide() {
    stopEntry();
    cancelAnimationFrame(quizFrame);
    quizFrame = 0;
    quizPosition = 0;
    stage.inert = false;
    nextButton.inert = false;
    screen.removeAttribute('data-quiz-space');
    screen.style.removeProperty('--intro-space-opacity');
    screen.style.removeProperty('--onboarding-footer-opacity');
    carousel.cancel();
    screen.hidden = true;
  }

  return {
    hide,
    turnToOffer,
    returnFromOffer,
    travelQuiz,
    show() {
      stopEntry();
      overview = reduceMotion.matches ? 0 : 1;
      screen.dataset.view = overview === 1 ? 'overview' : 'focus';
      screen.hidden = false;
      measureScene();
      carousel.reset(0);
      render();
      if (overview === 1) entryTimer = window.setTimeout(beginApproach, overviewHold);
    },
  };
}
