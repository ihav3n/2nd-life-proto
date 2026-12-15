import { createCardCarousel } from './card-carousel.js';

export const modes = [
  {
    id: 'profile', title: 'Профиль', action: 'Профиль', description: '',
    colors: ['#151519', '#3b3c41', '#c5c7cd', '#202025'],
  },
  {
    id: 'practice', title: 'Практика', action: 'Практика', description: 'Свайпните для выбора кейса',
    colors: ['#be0d80', '#f02f9e', '#ffdb32', '#483087'],
  },
  {
    id: 'reflection', title: 'Рефлексия', action: 'Рефлексия', description: '',
    colors: ['#459fd1', '#65c5f6', '#c9edff', '#4a99c4'],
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

export function mountModeSelection({ onOpen, onSelection, paintTabs, tabs, paintArtwork, onPosition, onScroll }) {
  const screen = document.getElementById('mode-selection');
  const stage = document.getElementById('mode-stage');
  const scroll = document.getElementById('practice-scroll');
  const shelf = document.getElementById('home-screen');
  const openTarget = document.getElementById('mode-open');
  const track = document.getElementById('mode-slides');
  const announcement = document.getElementById('mode-announcement');
  const heading = document.getElementById('practice-heading');
  const hint = document.getElementById('practice-hint');
  const categories = document.getElementById('practice-categories');
  const caseCarousel = document.getElementById('case-carousel');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const art = document.createElement('div');
  art.className = 'mode-art';
  art.setAttribute('aria-hidden', 'true');
  track.replaceChildren(art);

  let selected = modeIndex('practice');
  let moving = false;
  let position = 1;
  function scrollFraction() {
    return clamp(scroll.scrollTop / Math.max(1, shelf.offsetTop - stage.offsetTop), 0, 1);
  }
  function paintPractice() {
    const scrollPosition = scrollFraction();
    const progress = scrollPosition * scrollPosition * (3 - 2 * scrollPosition);
    const offset = modeIndex('practice') - position;
    heading.style.setProperty('--practice-heading-progress', String(progress));
    heading.style.setProperty('--copy-opacity', String(Math.max(0, 1 - Math.abs(offset) * 2.15)));
    heading.style.setProperty('--copy-x', `${clamp(offset, -1, 1) * 24}px`);
    const showCategories = scrollPosition >= .62;
    if (!showCategories && categories.contains(document.activeElement)) scroll.focus({ preventScroll: true });
    categories.inert = !showCategories;
    hint.setAttribute('aria-hidden', String(showCategories));
    const reveal = clamp((scrollPosition - .44) / .48, 0, 1);
    const entry = reducedMotion.matches ? Number(showCategories) : reveal * reveal * (3 - 2 * reveal);
    caseCarousel.style.setProperty('--case-entry', String(entry));
    if (entry < .16 && caseCarousel.contains(document.activeElement)) scroll.focus({ preventScroll: true });
    caseCarousel.inert = entry < .16;
  }
  function paint(index, phase) {
    if (screen.hidden) return;
    position = reducedMotion.matches ? index : index + phase;
    paintModeArtwork(paintArtwork, position);
    paintPractice();
    paintTabs(position);
    onPosition(position);
  }

  function select(index) {
    selected = index;
    if (screen.hidden) return;
    const { id, title, action, description } = modes[index];
    screen.dataset.mode = id;
    announcement.textContent = description ? `${title}. ${description}` : title;
    openTarget.setAttribute('aria-label', id === 'practice' ? 'Выбрать кейс' : action);
    heading.inert = id !== 'practice';
    onSelection(id);
  }

  function open() {
    if (moving) return;
    if (modes[selected].id === 'practice') toShelf();
    else onOpen(modes[selected].id);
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
    getCount: () => screen.hidden ? 0 : modes.length,
    nativeTapSelector: '#space-tabs button',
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
      if (x > width - edge) return Math.min(modes.length - 1, selected + 1);
      return selected;
    },
    onTap(target) {
      if (openTarget.contains(target)) open();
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
      if (screen.hidden) return;
      paintPractice();
      onScroll(position);
    });
  }, { passive: true });

  return {
    selectMode, toShelf,
    scrollFraction,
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
