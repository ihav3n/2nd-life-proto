import { mountVerticalPager } from '../shared/vertical-pager.js';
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
  const tabs = document.getElementById('space-tabs');
  const shelf = document.getElementById('home-screen');
  const openTarget = document.getElementById('mode-open');
  const track = document.getElementById('mode-slides');
  const announcement = document.getElementById('mode-announcement');
  const heading = document.getElementById('practice-heading');
  const title = heading.querySelector('h1');
  const options = heading.querySelector('.mode-copy-options');
  const glow = document.getElementById('practice-glow');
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
  // Read both endpoints together, only on entry and when the viewport changes.
  // The title and artwork share a clock, even during momentum scrolling.
  let layout;
  function measure() {
    const distance = Math.max(1, shelf.offsetTop - stage.offsetTop);
    const y = scroll.scrollTop;
    const start = art.getBoundingClientRect();
    const end = glow.getBoundingClientRect();
    start.y += y;
    end.y += y - distance;
    const headingStyle = getComputedStyle(heading);
    const scale = parseFloat(headingStyle.fontSize) / parseFloat(getComputedStyle(title).fontSize);
    layout = {
      start, end, distance,
      travel: parseFloat(getComputedStyle(shelf).paddingTop) - parseFloat(headingStyle.top),
      shrink: scale - 1,
      optionsShift: title.offsetHeight * (scale - 1),
    };
  }
  function scrollFraction() {
    return clamp(scroll.scrollTop / layout.distance, 0, 1);
  }
  let progress = 0;
  let paintedTop;
  function paintPractice(top = scroll.scrollTop) {
    paintedTop = top;
    progress = clamp(top / layout.distance, 0, 1);
    heading.style.setProperty('--practice-heading-shift', `${layout.travel * progress}px`);
    title.style.transform = `scale(${1 + layout.shrink * progress})`;
    options.style.transform = `translateY(${layout.optionsShift * progress}px)`;
    hint.style.opacity = String(Math.max(0, 1 - progress * 2.4));
    categories.style.opacity = String(clamp((progress - .52) * 2.08, 0, 1));
    const showCategories = progress >= .62;
    if (categories.inert === showCategories) {
      if (!showCategories && categories.contains(document.activeElement)) scroll.focus({ preventScroll: true });
      categories.inert = !showCategories;
      hint.setAttribute('aria-hidden', String(showCategories));
    }
    const reveal = clamp((progress - .44) / .48, 0, 1);
    // Fade in with the cards, then uncover the action as it settles above the tabs.
    const cover = clamp(reveal * 1.6, 0, 1);
    const uncover = clamp((progress - .86) / .14, 0, 1);
    tabs.style.setProperty('--practice-opacity', String(cover * (1 - .7 * uncover)));
    const entry = reducedMotion.matches ? Number(showCategories) : reveal * reveal * (3 - 2 * reveal);
    caseCarousel.style.opacity = String(entry);
    caseCarousel.style.scale = String(.78 + .22 * entry);
    if (caseCarousel.inert !== (entry < .16)) {
      if (entry < .16 && caseCarousel.contains(document.activeElement)) scroll.focus({ preventScroll: true });
      caseCarousel.inert = entry < .16;
    }
  }
  const settle = mountVerticalPager(screen, scroll, () => layout.distance, update, {
    ignoreSelector: '.case-copy[data-scrollable]', allowPullDown: true,
  });
  openTarget.addEventListener('click', () => toShelf());
  function toShelf(instant = false) {
    settle(1, instant);
  }
  function toStart() {
    settle(0);
  }
  function update(top) {
    if (screen.hidden || !layout) return;
    paintPractice(top);
    onScroll();
  }
  scroll.addEventListener('scroll', () => {
    if (scroll.scrollTop !== paintedTop) update(scroll.scrollTop);
  }, { passive: true });
  new ResizeObserver(() => {
    if (screen.hidden || !stage.offsetWidth) return;
    const atShelf = layout && paintedTop === layout.distance;
    measure();
    if (atShelf) scroll.scrollTop = layout.distance;
    update();
  }).observe(stage);

  return {
    toStart, toShelf, scrollFraction,
    get heroRect() { return layout.start; },
    artworkPose(interpolate) {
      return { rect: interpolate(layout.start, layout.end, progress), opacity: 1 - progress * .24 };
    },
    show(focus, preserveScroll) {
      if (!preserveScroll) scroll.scrollTop = 0;
      measure();
      paintPractice();
      if (focus) (scrollFraction() > .5 ? caseCarousel : openTarget).focus({ preventScroll: true });
    },
  };
}
