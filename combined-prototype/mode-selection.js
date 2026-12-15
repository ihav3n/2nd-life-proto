import { createCardCarousel } from './card-carousel.js';

export const modes = [
  {
    id: 'profile', title: 'Профиль', action: 'Профиль', description: '',
    colors: ['#151519', '#3b3c41', '#c5c7cd', '#202025'],
  },
  {
    id: 'practice', title: 'Практика', action: 'Практика', description: 'Прокрутите вниз, чтобы выбрать кейс',
    colors: ['#be0d80', '#f02f9e', '#ffdb32', '#483087'],
  },
  {
    id: 'reflection', title: 'Рефлексия', action: 'Рефлексия', description: '',
    colors: ['#222c94', '#4e62ed', '#bbdefd', '#29399f'],
  },
];
export const modeIndex = (id) => modes.findIndex((mode) => mode.id === id);
export const tabTravelWidth = (tabs) => Math.max(120, tabs.clientWidth * .43);
export const tabGlideDuration = 490;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const chooserGlideDuration = tabGlideDuration;

export function paintModeArtwork(paint, position) {
  const offset = clamp(position, 0, modes.length - 1);
  const from = Math.floor(offset);
  const to = Math.ceil(offset);
  paint(modes[from], { to: modes[to], progress: offset - from });
}

function makeSlide(mode) {
  const slide = document.createElement('article');
  slide.className = 'mode-slide';
  slide.dataset.mode = mode.id;
  if (mode.id !== 'practice') return { ...mode, slide };
  const copy = document.createElement('div');
  copy.className = 'mode-copy';
  const title = document.createElement('h1');
  const description = document.createElement('p');
  title.textContent = mode.action;
  description.textContent = mode.description;
  copy.append(title, description);
  slide.append(copy);
  return { ...mode, slide };
}

export function mountModeSelection({ onOpen, onSelection, paintTabs, tabs, paintArtwork, onPosition, onScroll }) {
  const screen = document.getElementById('mode-selection');
  const stage = document.getElementById('mode-stage');
  const scroll = document.getElementById('practice-scroll');
  const shelf = document.getElementById('home-screen');
  const openTarget = document.getElementById('mode-open');
  const track = document.getElementById('mode-slides');
  const announcement = document.getElementById('mode-announcement');
  const slides = modes.map(makeSlide);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const art = document.createElement('div');
  art.className = 'mode-art';
  art.setAttribute('aria-hidden', 'true');
  track.replaceChildren(art, ...slides.map(({ slide }) => slide));

  let selected = modeIndex('practice');
  let moving = false;
  let position = 1;
  function paint(index, phase) {
    if (screen.hidden) return;
    position = reducedMotion.matches ? index : index + phase;
    paintModeArtwork(paintArtwork, position);
    slides.forEach(({ slide }, item) => {
      const offset = item - position;
      slide.style.setProperty('--copy-opacity', String(Math.max(0, 1 - Math.abs(offset) * 2.15)));
      slide.style.setProperty('--copy-x', `${clamp(offset, -1, 1) * 24}px`);
    });
    paintTabs(position);
    onPosition(position);
  }

  function select(index) {
    selected = index;
    if (screen.hidden) return;
    const { id, title, action, description } = slides[index];
    screen.dataset.mode = id;
    announcement.textContent = description ? `${title}. ${description}` : title;
    openTarget.setAttribute('aria-label', id === 'practice' ? 'Прокрутить к кейсам' : action);
    slides.forEach(({ slide }, item) => slide.setAttribute('aria-hidden', String(item !== index)));
    onSelection(id);
  }

  function open() {
    if (moving) return;
    if (slides[selected].id === 'practice') toShelf();
    else onOpen(slides[selected].id);
  }

  function selectMode(id) {
    const index = modeIndex(id);
    if (index === selected && id === 'practice') toStart();
    else if (index === selected && !moving) open();
    else carousel.moveTo(index, tabGlideDuration);
  }

  const carousel = createCardCarousel({
    stage,
    gestureSurfaces: [stage, tabs],
    keyboardTarget: stage,
    getCount: () => screen.hidden ? 0 : slides.length,
    getWidth: (surface) => surface === tabs ? tabTravelWidth(tabs) : Math.max(230, stage.clientWidth * .75),
    getDragDuration: (surface) => surface === tabs ? tabGlideDuration : chooserGlideDuration,
    glideDuration: chooserGlideDuration,
    paint,
    onChange: select,
    onSettle(index, changed) {
      if (changed && index !== modeIndex('practice') && !screen.hidden) open();
    },
    onMovingChange(value) {
      moving = value;
      stage.classList.toggle('is-dragging', value);
    },
    getTappedIndex(event) {
      if (tabs.contains(event.target)) return undefined;
      const { left, width } = stage.getBoundingClientRect();
      const x = event.clientX - left;
      const edge = Math.max(44, width * .14);
      if (x < edge) return Math.max(0, selected - 1);
      if (x > width - edge) return Math.min(slides.length - 1, selected + 1);
      return selected;
    },
    onTap(target) {
      const tab = target.closest('[data-space]');
      if (tab) selectMode(tab.dataset.space);
      else if (openTarget.contains(target)) open();
    },
    wheel: true,
    lockAxis: true,
    commitDistance: .26,
  });

  openTarget.addEventListener('click', (event) => { if (event.detail === 0) open(); });
  function toShelf(instant = false) {
    scroll.scrollTo({ top: shelf.offsetTop - stage.offsetTop, behavior: instant || reducedMotion.matches ? 'instant' : 'smooth' });
  }
  function toStart() {
    scroll.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
  let scrollFrame = 0;
  scroll.addEventListener('scroll', () => {
    if (screen.hidden || scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!screen.hidden) onScroll(position);
    });
  }, { passive: true });

  return {
    selectMode, toShelf,
    scrollFraction() { return clamp(scroll.scrollTop / Math.max(1, shelf.offsetTop - stage.offsetTop), 0, 1); },
    show(id, focus) {
      scroll.scrollTo({ top: 0, behavior: 'instant' });
      carousel.reset(modeIndex(id));
      select(carousel.getIndex());
      if (focus) openTarget.focus({ preventScroll: true });
    },
    hide() {
      if (screen.hidden) return;
      carousel.cancel();
    },
  };
}
