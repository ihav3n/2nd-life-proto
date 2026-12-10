import { createCardCarousel } from './card-carousel.js';
import { clearArtworkMosaic, revealArtworkMosaic } from './card-artwork.js';
import { CASE_CATEGORIES, getCategory } from './home-data.js';

export function mountHome({ onStartCase }) {
  const screen = document.getElementById('home-screen');
  const stage = document.getElementById('case-carousel');
  const startButton = document.getElementById('home-start');
  const pagination = document.getElementById('case-pagination');
  const previousButton = document.getElementById('case-previous');
  const nextButton = document.getElementById('case-next');
  const categoryButtons = [...document.querySelectorAll('[data-case-category]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const revealedArtwork = new Set();
  const artworkStates = new Map();
  let activeCategoryId = CASE_CATEGORIES[0].id;
  let activeIndex = 0;
  let moving = false;
  let carousel;

  function selectedCase() {
    return getCategory(activeCategoryId).cases[activeIndex];
  }

  function syncSelection() {
    const category = getCategory(activeCategoryId);
    const item = selectedCase();
    if (!item) return;

    pagination.setAttribute('aria-label', `Карточка ${activeIndex + 1} из ${category.cases.length}`);
    [...pagination.querySelectorAll('.case-page-dot')].forEach((dot, index) => {
      dot.classList.toggle('is-active', index === activeIndex);
    });

    startButton.classList.toggle('is-unavailable', !item.playable);
    startButton.setAttribute('aria-disabled', String(item.playable && moving));
    startButton.setAttribute('aria-label', `Начать кейс «${item.title}»`);

    previousButton.hidden = category.cases.length < 2;
    nextButton.hidden = category.cases.length < 2;
    previousButton.setAttribute('aria-disabled', String(activeIndex === 0));
    nextButton.setAttribute('aria-disabled', String(activeIndex >= category.cases.length - 1));
  }

  function revealSelectedArtwork() {
    if (screen.hidden || moving) return;
    const item = selectedCase();
    const state = artworkStates.get(item?.id);
    if (!state?.image.complete || !state.image.naturalWidth || revealedArtwork.has(item.id)) return;
    revealedArtwork.add(item.id);
    if (reduceMotion.matches) return;
    revealArtworkMosaic(state);
    state.art.parentElement.classList.add('has-revealed-art');
  }

  function paint(index, phase) {
    const cards = [...stage.children];
    const width = Math.max(1, stage.clientWidth);
    const cardWidth = Math.min(560, Math.max(1, width - 44));
    const edgePeek = Math.max(24, Math.min(42, width * 0.06));
    const baseOffset = width / 2 + cardWidth * 0.43 - edgePeek;
    cards.forEach((card, cardIndex) => {
      const relative = cardIndex - index - phase;
      const distance = Math.abs(relative);
      const isCurrent = cardIndex === index;
      const offset = relative * baseOffset;
      const scale = 1 - Math.min(distance, 1) * 0.06;
      const opacity = Math.max(0, 1 - Math.min(distance, 1) * 0.38 - Math.max(0, distance - 1) * 0.62);
      card.style.setProperty('--case-x', `${offset}px`);
      card.style.setProperty('--case-scale', String(scale));
      card.style.setProperty('--case-depth', `${-Math.min(distance, 1.5) * 72}px`);
      card.style.setProperty('--case-yaw', `${-Math.sign(relative) * Math.min(distance, 1.5) * 16}deg`);
      card.style.setProperty('--case-opacity', String(opacity));
      card.style.setProperty('--case-copy-opacity', String(Math.max(0, 1 - distance * 3)));
      card.style.zIndex = String(Math.max(0, 3 - Math.round(distance)));
      card.classList.toggle('is-current', isCurrent);
      card.classList.toggle('is-nearby', Math.abs(cardIndex - index) === 1);
      card.setAttribute('aria-hidden', String(cardIndex !== index));
    });
  }

  function renderCategory(categoryId) {
    artworkStates.forEach(clearArtworkMosaic);
    artworkStates.clear();
    activeCategoryId = categoryId;
    activeIndex = 0;
    moving = false;
    const category = getCategory(categoryId);
    const dots = category.cases.map((_, index) => {
      const dot = document.createElement('span');
      dot.className = `case-page-dot${index === 0 ? ' is-active' : ''}`;
      dot.setAttribute('aria-hidden', 'true');
      return dot;
    });
    pagination.replaceChildren(...dots);

    categoryButtons.forEach((button) => {
      const selected = button.dataset.caseCategory === category.id;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });

    const cards = category.cases.map((item, index) => {
      const card = document.createElement('article');
      card.className = 'case-card';
      card.setAttribute('role', 'group');
      card.setAttribute('aria-roledescription', 'карточка');
      card.setAttribute('aria-label', `${index + 1} из ${category.cases.length}: ${item.title}`);

      if (item.artwork) {
        const art = document.createElement('div');
        art.className = 'case-art';
        art.setAttribute('aria-hidden', 'true');
        const image = document.createElement('img');
        image.alt = '';
        image.decoding = 'async';
        image.draggable = false;
        const mosaic = document.createElement('canvas');
        mosaic.className = 'case-art-mosaic';
        artworkStates.set(item.id, { art, image, canvas: mosaic, frame: 0 });
        image.addEventListener('load', revealSelectedArtwork, { once: true });
        image.addEventListener('error', () => {
          if (artworkStates.get(item.id)?.art === art) artworkStates.delete(item.id);
          art.remove();
        }, { once: true });
        art.append(image, mosaic);
        card.append(art);
        image.src = item.artwork;
      }

      const copy = document.createElement('div');
      copy.className = 'case-copy';
      const title = document.createElement('h2');
      title.className = 'case-title';
      title.textContent = item.title;
      const description = document.createElement('p');
      description.className = 'case-description';
      description.textContent = item.description;
      copy.append(title, description);
      if (!item.playable) {
        const status = document.createElement('p');
        status.className = 'case-status';
        status.textContent = 'Скоро';
        copy.append(status);
      }
      card.append(copy);
      return card;
    });

    stage.replaceChildren(...cards);
    carousel.reset(0);
    syncSelection();
    revealSelectedArtwork();
  }

  carousel = createCardCarousel({
    stage,
    keyboardTarget: stage,
    getCount: () => getCategory(activeCategoryId).cases.length,
    getWidth: () => stage.clientWidth,
    paint,
    onChange(index) {
      activeIndex = index;
      syncSelection();
    },
    onMovingChange(isMoving) {
      moving = isMoving;
      stage.classList.toggle('is-dragging', moving);
      syncSelection();
      if (!isMoving) revealSelectedArtwork();
    },
    getTappedIndex(event) {
      const card = event.target.closest('.case-card');
      if (!card || !stage.contains(card)) return undefined;
      return [...stage.children].indexOf(card);
    },
    wheel: true,
    lockAxis: true,
  });

  categoryButtons.forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.caseCategory === activeCategoryId) return;
    renderCategory(button.dataset.caseCategory);
  }));
  previousButton.addEventListener('click', () => carousel.moveBy(-1, { deliberate: true }));
  nextButton.addEventListener('click', () => carousel.moveBy(1, { deliberate: true }));

  startButton.addEventListener('click', () => {
    const item = selectedCase();
    if (item?.playable && !moving) onStartCase(item);
  });

  renderCategory(activeCategoryId);
  new ResizeObserver(() => carousel.repaint()).observe(stage);
  reduceMotion.addEventListener('change', () => {
    if (reduceMotion.matches) artworkStates.forEach(clearArtworkMosaic);
  });

  return {
    hide() {
      screen.hidden = true;
      carousel.cancel();
      artworkStates.forEach(clearArtworkMosaic);
    },
    show() {
      screen.hidden = false;
      carousel.repaint();
      syncSelection();
      revealSelectedArtwork();
    },
  };
}
