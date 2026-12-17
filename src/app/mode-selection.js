import { modePalettes } from '../entity/mode-appearance.js';

export const modes = [
  {
    id: 'profile', title: 'Профиль', action: 'Профиль', description: '',
    colors: modePalettes.profile,
  },
  {
    id: 'practice', title: 'Практика', action: 'Практика', description: 'Свайпните для выбора кейса',
    colors: modePalettes.practice,
  },
  {
    id: 'reflection', title: 'Рефлексия', action: 'Рефлексия', description: '',
    colors: modePalettes.reflection,
  },
];
export const modeIndex = (id) => modes.findIndex((mode) => mode.id === id);
export const tabTravelWidth = (tabs) => Math.max(120, tabs.clientWidth * .43);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function paintModeArtwork(paint, position) {
  const offset = clamp(position, 0, modes.length - 1);
  const from = Math.floor(offset);
  const to = Math.ceil(offset);
  paint(modes[from], { to: modes[to], progress: offset - from });
}

export function mountModeSelection(onScroll) {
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

  const practice = modes[modeIndex('practice')];
  announcement.textContent = practice.title + '. ' + practice.description;
  function scrollFraction() {
    return clamp(scroll.scrollTop / Math.max(1, shelf.offsetTop - stage.offsetTop), 0, 1);
  }
  function paintPractice() {
    const scrollPosition = scrollFraction();
    const progress = scrollPosition * scrollPosition * (3 - 2 * scrollPosition);
    heading.style.setProperty('--practice-heading-progress', String(progress));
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
  openTarget.addEventListener('click', () => toShelf());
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
      onScroll();
    });
  }, { passive: true });

  return {
    toStart, toShelf, scrollFraction,
    show(focus, preserveScroll) {
      if (!preserveScroll) scroll.scrollTo({ top: 0, behavior: 'instant' });
      paintPractice();
      if (focus) (scrollFraction() > .5 ? caseCarousel : openTarget).focus({ preventScroll: true });
    },
  };
}
