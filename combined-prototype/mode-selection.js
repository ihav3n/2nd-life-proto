import { createCardCarousel } from './card-carousel.js';
import { createOnboardingScene } from './onboarding-camera.js';
import { mountModeEntity } from './src/ModeEntity.jsx';

export const modes = [
  {
    id: 'profile', title: 'Профиль', action: 'Открыть профиль', description: 'Ваш портрет и прошлые разговоры',
    size: 365, center: 364, pose: [-1.3, .15], colors: ['#151519', '#3b3c41', '#c5c7cd', '#202025'],
    fallback: 'linear-gradient(135deg, #25262a 30%, #a4a8b0 56%, #2f3035 76%)',
  },
  {
    id: 'practice', title: 'Практика', action: 'Выбрать кейс', description: 'Тренажёр сложных разговоров',
    size: 370, center: 364, pose: [-.8, .38], colors: ['#be0d80', '#f02f9e', '#ffdb32', '#483087'],
    fallback: 'linear-gradient(137deg, #7b33d8 16%, #d92b92 42%, #fac65a 56%, #a01771 74%)',
  },
  {
    id: 'reflection', title: 'Рефлексия', action: 'Начать разговор', description: 'Разговор о том, что волнует',
    size: 430, center: 389, pose: [.65, .55], colors: ['#222c94', '#4e62ed', '#bbdefd', '#29399f'],
    fallback: 'linear-gradient(135deg, #2534b7 28%, #a6ccff 51%, #303eb9 72%)',
  },
];
export const modeIndex = (id) => modes.findIndex((mode) => mode.id === id);
export const tabTravelWidth = (tabs) => Math.max(120, tabs.clientWidth * .43);
export const tabGlideDuration = 880;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const chooserGlideDuration = 1160;

function makeSlide(mode) {
  const slide = document.createElement('article');
  slide.className = 'mode-slide';
  slide.dataset.mode = mode.id;
  const art = document.createElement('div');
  art.className = 'mode-art';
  art.setAttribute('aria-hidden', 'true');
  art.style.setProperty('--entity-center', `${mode.center / 844 * 100}%`);
  art.style.setProperty('--entity-size', `${mode.size}px`);
  art.style.setProperty('--entity-width', `${mode.size / 390 * 100}vw`);
  art.style.setProperty('--entity-height', `${mode.size / 844 * 100}dvh`);
  art.style.setProperty('--entity-fallback', mode.fallback);

  const copy = document.createElement('div');
  copy.className = 'mode-copy';
  const title = document.createElement('h1');
  const description = document.createElement('p');
  title.textContent = mode.action;
  description.textContent = mode.description;
  copy.append(title, description);
  slide.append(art, copy);
  return { ...mode, slide, art };
}

export function mountModeSelection({ onOpen, onSelection, paintTabs, tabs }) {
  const screen = document.getElementById('mode-selection');
  const stage = document.getElementById('mode-stage');
  const openTarget = document.getElementById('mode-open');
  const enter = document.getElementById('mode-enter');
  const track = document.getElementById('mode-slides');
  const announcement = document.getElementById('mode-announcement');
  const slides = modes.map(makeSlide);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  track.replaceChildren(...slides.map(({ slide }) => slide));

  let selected = modeIndex('practice');
  let moving = false;
  let entitiesMounted = false;
  let scene;

  function measureScene() {
    const width = stage.clientWidth;
    if (!width) return;
    const perspective = Number.parseFloat(getComputedStyle(track).perspective);
    scene = createOnboardingScene({
      count: slides.length,
      viewportWidth: width,
      cardWidth: width * .55,
      cardHeight: 0,
      perspective,
      overviewCenterY: 0,
      closeDepth: perspective,
    });
  }

  function paint(index, phase) {
    if (screen.hidden || !scene) return;
    const position = reducedMotion.matches ? index : index + phase;
    const camera = scene.camera(position, 0);
    slides.forEach(({ slide, art }, item) => {
      const offset = item - position;
      const distance = Math.abs(offset);
      const near = Math.min(distance, 1);
      const { x, z, yaw } = scene.project(item, camera);
      art.style.setProperty('--entity-x', `${x}px`);
      art.style.setProperty('--entity-z', `${z}px`);
      art.style.setProperty('--entity-turn', `${yaw}deg`);
      art.style.setProperty('--entity-scale', String(1 - near * .15));
      art.style.setProperty('--entity-opacity', String(Math.max(0, 1 - near * .55 - Math.max(0, distance - 1) * .9)));
      slide.style.setProperty('--copy-opacity', String(Math.max(0, 1 - distance * 2.15)));
      slide.style.setProperty('--copy-x', `${clamp(offset, -1, 1) * 24}px`);
    });
    paintTabs(position);
  }

  function select(index) {
    selected = index;
    if (screen.hidden) return;
    const { id, title, action, description } = slides[index];
    screen.dataset.mode = id;
    announcement.textContent = `${title}. ${description}`;
    openTarget.setAttribute('aria-label', action);
    enter.setAttribute('aria-label', action);
    slides.forEach(({ slide }, item) => slide.setAttribute('aria-hidden', String(item !== index)));
    onSelection(id);
  }

  function open() {
    if (!moving) onOpen(slides[selected].id);
  }

  const carousel = createCardCarousel({
    stage,
    gestureSurfaces: [stage, tabs],
    keyboardTarget: screen,
    getCount: () => screen.hidden ? 0 : slides.length,
    getWidth: (surface) => surface === tabs ? tabTravelWidth(tabs) : Math.max(230, stage.clientWidth * .75),
    getDragDuration: (surface) => surface === tabs ? tabGlideDuration : chooserGlideDuration,
    glideDuration: chooserGlideDuration,
    paint,
    onChange: select,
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
      if (tab) carousel.moveTo(modeIndex(tab.dataset.space), tabGlideDuration);
      if (openTarget.contains(target) || enter.contains(target)) open();
    },
    onSwipeUp(target) {
      if (!tabs.contains(target)) open();
    },
    wheel: true,
    lockAxis: true,
  });

  openTarget.addEventListener('click', (event) => { if (event.detail === 0) open(); });
  enter.addEventListener('click', (event) => { if (event.detail === 0) open(); });
  new ResizeObserver(() => {
    measureScene();
    carousel.repaint();
  }).observe(stage);

  return {
    selectMode(id) { carousel.moveTo(modeIndex(id), tabGlideDuration); },
    show(id, focus) {
      screen.hidden = false;
      measureScene();
      // Keep each material and its animation phase when the camera changes focus.
      // Orb stops its render loop on its own while the chooser is hidden.
      if (!entitiesMounted) {
        slides.forEach((slide) => mountModeEntity(slide.art, slide).paint(false));
        entitiesMounted = true;
      }
      carousel.reset(modeIndex(id));
      select(carousel.getIndex());
      if (focus) openTarget.focus({ preventScroll: true });
    },
    hide() {
      if (screen.hidden) return;
      screen.hidden = true;
      carousel.cancel();
    },
  };
}
