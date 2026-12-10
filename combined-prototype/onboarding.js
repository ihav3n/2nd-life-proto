import { ONBOARDING_CARDS } from './onboarding-data.js';
import { createCardCarousel } from './card-carousel.js';
import { clearArtworkMosaic, drawArtworkMosaic, revealArtworkMosaic } from './card-artwork.js';
import { playPracticeFlight } from './practice-flight.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function mountOnboarding({ onPreparePractice, onStartPractice }) {
  const screen = document.getElementById('onboarding');
  const stage = screen.querySelector('.onboarding-stage');
  const track = document.getElementById('onboarding-track');
  const nextButton = document.getElementById('onboarding-next');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const perspectiveDepth = Number.parseFloat(getComputedStyle(stage).perspective) || 1000;
  let activeIndex = 0;
  let view = 'focus';
  let entryTimer = 0;
  let launching = false;
  let lastArtworkIndex = null;
  let carousel;
  const artworkStates = [];
  const cardArcAngle = (2 * Math.PI) / ONBOARDING_CARDS.length;

  function orbitFor(width) {
    return Math.max(190, Math.min(width * 0.52, 250));
  }

  function nearestArcOffset(offset) {
    const count = cards.length;
    return ((offset + count / 2) % count + count) % count - count / 2;
  }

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
      if (activeIndex === index) revealArtwork(index);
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

  function paintFocus(width, height, selectedIndex = activeIndex, phase = 0) {
    const radius = orbitFor(width);
    const cameraPosition = selectedIndex + phase;
    const screenTop = screen.getBoundingClientRect().top;
    const buttonTop = nextButton.getBoundingClientRect().top;
    const targetCenterY = (screenTop + buttonTop) / 2;
    const stageRect = stage.getBoundingClientRect();
    const perspectiveOriginY = stageRect.top + stage.clientHeight * 0.46;
    const frontProjection = perspectiveDepth / (perspectiveDepth - radius);
    const projectedTargetCenterY = perspectiveOriginY + (targetCenterY - perspectiveOriginY) / frontProjection;
    const trackCenterY = track.getBoundingClientRect().top + track.clientHeight / 2;
    const verticalCenterOffset = projectedTargetCenterY - trackCenterY;
    cards.forEach((card, index) => {
      const relative = nearestArcOffset(index - cameraPosition);
      const distance = Math.abs(relative);
      const angle = relative * cardArcAngle;
      const x = radius * Math.sin(angle);
      const y = verticalCenterOffset;
      const z = radius * Math.cos(angle);
      const opacity = clamp(1 - Math.max(0, distance - 0.6) * 1.12, 0, 1);
      const copyOpacity = clamp(1 - distance * 2.4, 0, 1);
      const scale = 0.78 + ((Math.cos(angle) + 1) / 2) * 0.12;
      const blur = Math.min(distance, 2) * 1.5;
      const artBlur = Math.min(distance, 2) * 3;
      const artOpacity = 0.32 + 0.6 * clamp(1 - distance, 0, 1);

      card.style.setProperty('--card-x', `${x}px`);
      card.style.setProperty('--card-y', `${y}px`);
      card.style.setProperty('--card-z', `${z}px`);
      card.style.setProperty('--card-yaw', `${-angle * 180 / Math.PI}deg`);
      card.style.setProperty('--card-roll', `${-angle * 0.6}deg`);
      card.style.setProperty('--card-scale', String(scale));
      card.style.setProperty('--card-opacity', String(opacity));
      card.style.setProperty('--card-copy-opacity', String(copyOpacity));
      card.style.setProperty('--card-blur', `${blur}px`);
      card.style.setProperty('--card-art-blur', `${artBlur}px`);
      card.style.setProperty('--card-art-opacity', String(artOpacity));
      card.classList.toggle('is-current', index === selectedIndex && Math.abs(phase) < 0.5);
      card.classList.toggle('is-nearby', distance < 1.6);
      card.setAttribute('aria-hidden', String(index !== selectedIndex));
    });
  }

  function paint(index = activeIndex, phase = 0) {
    const width = Math.max(280, track.clientWidth || window.innerWidth);
    const height = Math.max(420, track.clientHeight || window.innerHeight * 0.72);
    paintFocus(width, height, index, phase);
  }

  function prepareArtworkMosaics() {
    if (reduceMotion.matches) return;
    artworkStates.forEach((state) => {
      if (state.image.complete && state.image.naturalWidth) drawArtworkMosaic(state);
    });
  }

  function revealArtwork(index) {
    const state = artworkStates[index];
    if (state && !reduceMotion.matches) revealArtworkMosaic(state);
  }

  function render() {
    screen.dataset.step = String(activeIndex);
    nextButton.textContent = activeIndex === ONBOARDING_CARDS.length - 1 ? 'Начать практику' : 'Дальше';
    cards.forEach((card, index) => {
      if (index === activeIndex) card.setAttribute('aria-labelledby', `onboarding-title-${index}`);
      else card.removeAttribute('aria-labelledby');
    });
    carousel?.repaint();
    if (!screen.hidden && lastArtworkIndex !== activeIndex) {
      lastArtworkIndex = activeIndex;
      revealArtwork(activeIndex);
    }
  }

  function focusImmediately() {
    clearTimeout(entryTimer);
    entryTimer = 0;
    screen.classList.remove('is-entering');
  }

  carousel = createCardCarousel({
    stage,
    keyboardTarget: track,
    getCount: () => cards.length,
    paint,
    onChange: (index) => {
      activeIndex = index;
      render();
    },
    onMovingChange: (moving) => track.classList.toggle('is-dragging', moving),
    onInput: focusImmediately,
    getTappedIndex: (event) => {
      const card = event.target.closest('.onboarding-card');
      return card ? Number(card.dataset.index) : undefined;
    },
    getWidth: () => Math.max(280, track.clientWidth || window.innerWidth),
  });

  nextButton.addEventListener('click', (event) => {
    if (launching) return;
    if (event.detail > 0 && document.activeElement === nextButton) nextButton.blur();
    if (activeIndex < cards.length - 1) {
      carousel.moveBy(1, { deliberate: true });
      return;
    }
    launching = true;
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
      screen.hidden = true;
      flight?.cleanup();
      launchAnimations.forEach((animation) => animation.cancel());
      artworkStates.forEach(clearArtworkMosaic);
      onStartPractice();
    };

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
      if (!reduced) flight = playPracticeFlight(presence, finish);
      const duration = flight?.duration ?? 150;
      animate(screen, [...fade].reverse(), { duration: 150, easing });
      animate(header, fade, { duration: 150, delay: duration - 150, easing });
      if (!flight) {
        animate(presence, fade, { duration, easing });
        Promise.all(launchAnimations.map((animation) => animation.finished)).then(finish, finish);
      }
      launchTimer = window.setTimeout(finish, duration + 100);
    } catch {
      finish();
    }
  });

  window.addEventListener('resize', () => carousel.repaint());
  screen.dataset.view = view;
  render();

  return {
    hide() {
      clearTimeout(entryTimer);
      entryTimer = 0;
      carousel.cancel();
      screen.classList.remove('is-entering');
      screen.hidden = true;
      artworkStates.forEach(clearArtworkMosaic);
    },
    show() {
      clearTimeout(entryTimer);
      screen.classList.remove('is-entering');
      screen.classList.remove('is-transitioning');
      launching = false;
      stage.inert = false;
      nextButton.disabled = false;
      nextButton.removeAttribute('aria-busy');
      if (!reduceMotion.matches) screen.classList.add('is-entering');
      screen.hidden = false;
      carousel.reset(0);
      lastArtworkIndex = null;
      prepareArtworkMosaics();
      view = 'focus';
      screen.dataset.view = view;
      render();
      if (reduceMotion.matches) return;
      entryTimer = window.setTimeout(() => {
        screen.classList.remove('is-entering');
        entryTimer = 0;
      }, 980);
    },
  };
}
