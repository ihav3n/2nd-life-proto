import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from './card-carousel.js';
import { clearArtworkMosaic, drawArtworkMosaic, revealArtworkMosaic } from './card-artwork.js';
import { playPracticeFlight } from './practice-flight.js';
import { CAMERA_GLIDE_DURATION, createOnboardingScene } from './onboarding-camera.js';
import { mountOnboardingSpace } from './onboarding-space.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothRange = (start, end, value) => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};
const overviewHold = 720;
const approachDuration = 1480;

export function mountOnboarding({ onPreparePractice, onStartPractice }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const nextButton = document.getElementById('onboarding-next');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const perspectiveDepth = Number.parseFloat(getComputedStyle(stage).perspective) || 1000;
  const space = mountOnboardingSpace(screen, stage, reduceMotion);
  let activeIndex = 0;
  let overview = 0;
  let entryTimer = 0;
  let entryFrame = 0;
  let launching = false;
  let finishLaunch;
  let paintedFrame;
  const revealedArtwork = new Set();
  let carousel;
  let scene;
  let originToTrack = 0;
  let originToCenter = 0;
  const artworkStates = [];

  const cards = ONBOARDING_CARDS.map(({ title, description }, index) => {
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
    const art = document.createElement('div');
    art.className = 'onboarding-card-art';
    art.classList.add('is-loading');
    art.setAttribute('aria-hidden', 'true');
    const image = document.createElement('img');
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    const mosaic = document.createElement('canvas');
    mosaic.className = 'onboarding-art-mosaic';
    mosaic.setAttribute('aria-hidden', 'true');
    const artworkState = { art, image, canvas: mosaic, frame: 0 };
    artworkStates.push(artworkState);
    const artworkReady = () => {
      art.classList.remove('is-loading');
      if (screen.hidden || reduceMotion.matches) return;
      if (overview === 0 && activeIndex === index) revealArtwork(index);
      else drawArtworkMosaic(artworkState);
    };
    image.addEventListener('load', artworkReady, { once: true });
    image.addEventListener('error', () => art.classList.remove('is-loading'), { once: true });
    art.append(image, mosaic);
    image.src = ONBOARDING_CARDS[index].artwork;
    if (image.complete && image.naturalWidth) artworkReady();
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
      overviewCenterY: screenRect.top + screenRect.height / 2 - perspectiveOriginY,
    });
    const buttonTop = nextButton.getBoundingClientRect().top;
    const targetCenterY = (screenRect.top + buttonTop) / 2;
    const trackCenterY = track.getBoundingClientRect().top + track.clientHeight / 2;
    originToTrack = perspectiveOriginY - trackCenterY;
    originToCenter = targetCenterY - perspectiveOriginY;
    space.resize({ width, height: screenRect.height, originY: perspectiveOriginY - screenRect.top, perspective: perspectiveDepth });
  }

  function paint(selectedIndex = activeIndex, phase = 0) {
    if (!scene || launching) return;
    const position = selectedIndex + phase;
    const camera = scene.camera(position, overview);
    const { sharedSpace } = camera;
    const verticalShift = (1 - overview) * originToCenter * camera.depth / perspectiveDepth;
    const target = scene.project(clamp(Math.round(position), 0, cards.length - 1), camera);
    paintedFrame = { position, camera, verticalShift, targetDepth: target.depth };
    track.style.setProperty('--card-surface-opacity', String(.2 + sharedSpace * .24));
    space.paint(camera, sharedSpace, verticalShift, target.depth);
    paintCards(camera, selectedIndex, position, verticalShift);
  }

  function paintCards(camera, selectedIndex, position, verticalShift, departure = 0) {
    const cameraY = originToTrack + verticalShift;
    const departureFade = 1 - smoothRange(.39, .74, departure);
    const copyFade = 1 - smoothRange(.02, .27, departure);
    cards.forEach((card, index) => {
      const { x, y, z, yaw, depth } = scene.project(index, camera);
      const distance = Math.abs(index - position);
      const proximity = 1 - smoothRange(.04, .94, distance);
      const side = 1 - overview;
      const visibility = 1 - smoothRange(.55, 1.66, distance);
      const nearClip = clamp((depth / perspectiveDepth - .3) / .25, 0, 1);
      const neighborFade = index === selectedIndex ? 1 : 1 - smoothRange(.025, .17, departure);
      const opacity = (overview * .94 + side * visibility) * nearClip * departureFade * neighborFade;
      const blur = smoothRange(0, 1.7, distance) * 2 * side;

      card.style.setProperty('--card-x', `${x}px`);
      card.style.setProperty('--card-y', `${cameraY + y}px`);
      card.style.setProperty('--card-z', `${z}px`);
      card.style.setProperty('--card-yaw', `${yaw}deg`);
      card.style.setProperty('--card-opacity', String(opacity));
      card.style.setProperty('--card-copy-opacity', String((overview * .76 + side * proximity) * copyFade));
      card.style.setProperty('--card-blur', `${blur}px`);
      card.style.setProperty('--card-art-blur', `${blur * 2}px`);
      card.style.setProperty('--card-art-opacity', String(.4 + .52 * (overview + side * proximity)));
      card.classList.toggle('is-current', index === selectedIndex && Math.abs(position - selectedIndex) < 0.5);
      card.classList.toggle('is-nearby', overview > 0 || distance < 1.55);
      card.setAttribute('aria-hidden', String(index !== selectedIndex));
    });
  }

  function prepareArtworkMosaics() {
    if (reduceMotion.matches) return;
    artworkStates.forEach((state) => {
      if (state.image.complete && state.image.naturalWidth) drawArtworkMosaic(state);
    });
  }

  function revealArtwork(index) {
    const state = artworkStates[index];
    if (reduceMotion.matches || revealedArtwork.has(index) || !state?.image.complete || !state.image.naturalWidth) return;
    revealedArtwork.add(index);
    revealArtworkMosaic(state);
  }

  function render() {
    screen.dataset.step = String(activeIndex);
    nextButton.textContent = activeIndex === ONBOARDING_CARDS.length - 1 ? 'Начать практику' : 'Дальше';
    cards.forEach((card, index) => {
      if (index === activeIndex) card.setAttribute('aria-labelledby', `onboarding-title-${index}`);
      else card.removeAttribute('aria-labelledby');
    });
    carousel?.repaint();
    if (!screen.hidden && overview === 0) revealArtwork(activeIndex);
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
    if (launching) return;
    if (overview > 0) {
      beginApproach();
      return;
    }
    if (event.detail > 0 && document.activeElement === nextButton) nextButton.blur();
    if (activeIndex < cards.length - 1) {
      carousel.moveBy(1, { deliberate: true });
      return;
    }
    launching = true;
    const initial = paintedFrame;
    carousel.cancel();
    stage.inert = true;
    nextButton.disabled = true;
    nextButton.setAttribute('aria-busy', 'true');

    const launchAnimations = [];
    let flight;
    let launchTimer = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(launchTimer);
      finishLaunch = undefined;
      screen.hidden = true;
      screen.classList.remove('is-transitioning');
      screen.style.removeProperty('--departure-space-opacity');
      screen.style.removeProperty('--departure-ui-opacity');
      flight?.cleanup();
      launchAnimations.forEach((animation) => animation.cancel());
      artworkStates.forEach(clearArtworkMosaic);
      onStartPractice();
    };
    finishLaunch = finish;

    try {
      if (!onPreparePractice() || typeof track.animate !== 'function') {
        finish();
        return;
      }
    } catch {
      finish();
      return;
    }
    screen.classList.add('is-transitioning');
    const reduced = reduceMotion.matches;
    const easing = getComputedStyle(document.documentElement).getPropertyValue('--dialogue-ease').trim() || 'cubic-bezier(.22, .85, .25, 1)';
    const call = document.getElementById('call');
    const presence = document.getElementById('presence');
    const header = call?.querySelector('.call-header');
    const animate = (element, keyframes, options) => {
      if (!element?.animate) return;
      launchAnimations.push(element.animate(keyframes, { fill: 'both', ...options }));
    };

    try {
      const fade = [{ opacity: 0 }, { opacity: 1 }];
      if (!reduced && initial) {
        const bounds = stage.getBoundingClientRect();
        flight = playPracticeFlight({
          presence,
          origin: { x: bounds.left + bounds.width / 2, y: bounds.top + stage.clientHeight * .46 },
          perspective: perspectiveDepth,
          initial,
          onFrame(camera, { progress, shift, light, visibility, targetDepth }) {
            paintCards(camera, activeIndex, initial.position, shift, progress);
            space.paint(camera, light, shift, targetDepth);
            screen.style.setProperty('--departure-space-opacity', String(visibility));
            screen.style.setProperty('--departure-ui-opacity', String(1 - smoothRange(0, .15, progress)));
          },
          onLand: finish,
        });
      }
      const duration = flight?.duration ?? 150;
      animate(header, fade, { duration: 150, delay: duration - 150, easing });
      if (!flight) {
        animate(screen, [...fade].reverse(), { duration, easing });
        animate(presence, fade, { duration, easing });
        Promise.all(launchAnimations.map((animation) => animation.finished)).then(finish, finish);
      }
      launchTimer = window.setTimeout(finish, duration + 100);
    } catch {
      finish();
    }
  });

  window.addEventListener('resize', () => {
    if (screen.hidden) return;
    if (finishLaunch) {
      finishLaunch();
      return;
    }
    measureScene();
    carousel.repaint();
  });
  render();

  return {
    hide() {
      if (finishLaunch) {
        finishLaunch();
        return;
      }
      stopEntry();
      carousel.cancel();
      screen.hidden = true;
      artworkStates.forEach(clearArtworkMosaic);
    },
    show() {
      stopEntry();
      screen.classList.remove('is-transitioning');
      launching = false;
      stage.inert = false;
      nextButton.disabled = false;
      nextButton.removeAttribute('aria-busy');
      overview = reduceMotion.matches ? 0 : 1;
      screen.dataset.view = overview === 1 ? 'overview' : 'focus';
      screen.hidden = false;
      revealedArtwork.clear();
      measureScene();
      prepareArtworkMosaics();
      carousel.reset(0);
      render();
      if (overview === 1) entryTimer = window.setTimeout(beginApproach, overviewHold);
    },
  };
}
