import { actionButtonClass } from '../../shared/ActionButton.jsx';
import { closeSheet, openSheet } from '../../shared/BottomSheet.jsx';
import { makeNavIcon } from '../../shared/NavIcon.jsx';
import { isTestFrame } from '../../preview/preview-environment.js';
import { caseSession, levels, previewCase, progressLabel } from './case-session.js';
import { interfaceCopy } from '../../shared/interface-copy.js';
import { createCardCarousel, wrapCarouselOffset } from '../../shared/card-carousel.js';
import { makeCaseMotif } from '../../shared/case-motifs.js';
import { CASE_CATEGORIES, INTRO_CASE_ID } from './home-data.js';
import { fadeAway } from '../../shared/visual-fade.js';
import { motionTime } from '../../preview/preview-tuning.js';

function chooseLevel(session, select) {
  const dialog = document.getElementById('case-levels');
  for (const option of dialog.querySelectorAll('[data-level]')) {
    const level = levels.find(level => level.id === option.dataset.level);
    option.setAttribute('aria-pressed', String(level === session.level));
    const status = option.querySelector('.level-progress');
    status.textContent = progressLabel(session, level);
    status.hidden = !status.textContent;
    option.onclick = () => {
      if (dialog.hasAttribute('data-closing')) return;
      dialog.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
      option.setAttribute('aria-pressed', 'true');
      select(level);
      closeSheet(dialog);
    };
  }
  openSheet(dialog);
}

function caseOptions(item, startButton, syncPreview) {
  let session = caseSession(item.id);
  const options = document.createElement('div');
  options.className = 'case-options';
  const status = document.createElement('p');
  status.className = 'case-progress';
  status.setAttribute('role', 'status');
  const levelButton = document.createElement('button');
  const levelLabel = document.createElement('span');
  levelButton.append(levelLabel, makeNavIcon('down'));
  levelButton.type = 'button';
  levelButton.className = 'case-level';
  levelButton.setAttribute('aria-haspopup', 'dialog');
  levelButton.onclick = () => {
    levelButton.focus({ preventScroll: true });
    chooseLevel(session, selectLevel);
  };
  function selectLevel(level) {
    if (session.previewState && session.level !== level) {
      previewCase(item.id, session.previewState, level.id);
      session = caseSession(item.id);
    } else {
      session.level = level;
      session.save();
    }
    refresh();
    syncPreview();
  }

  const hints = document.createElement('button');
  hints.type = 'button';
  hints.className = 'case-hints';
  hints.setAttribute('role', 'switch');
  hints.textContent = 'Подсказки';
  hints.append(document.createElement('span'));
  hints.onclick = () => {
    session.hints = !session.hints;
    session.save();
    refresh();
  };
  options.append(status, levelButton, hints);

  function refresh() {
    const { level, progress } = session;
    const { count, completed } = progress[level.id];
    const last = count || completed ? level : levels.find(({ id }) => progress[id].count || progress[id].completed);
    status.hidden = !last;
    status.textContent = last ? progressLabel(session, last) + ' · ' + last.title + ' уровень' : '';
    levelLabel.textContent = level.title;
    levelButton.setAttribute('aria-label', 'Сложность. ' + level.title + ' уровень');
    hints.setAttribute('aria-checked', String(session.hints));
    startButton.textContent = count ? 'Продолжить' : completed ? 'Пройти ещё раз' : 'Начать разговор';
    startButton.setAttribute('aria-label', startButton.textContent + ' «' + item.title.replace('\n', ' ') + '»');
  }
  refresh();
  return { options, refresh };
}

function makeCard(item, start, introLimited, syncPreview) {
  const locked = introLimited && item.id !== INTRO_CASE_ID && !caseSession(item.id).previewState;
  const card = document.createElement('article');
  card.className = 'case-card';
  card.classList.add('case-card--' + item.motif);
  card.toggleAttribute('data-locked', locked);
  const motif = makeCaseMotif(item.motif);
  motif.classList.add('case-motif');
  const copy = document.createElement('div');
  copy.className = 'case-copy';
  const title = document.createElement('h2');
  title.textContent = interfaceCopy(item.title.replace('\n', ' '));
  const description = document.createElement('p');
  description.textContent = interfaceCopy(locked ? 'Завершите первый разговор, чтобы открыть этот кейс' : item.description);
  copy.append(title, description);
  const button = document.createElement('button');
  button.className = actionButtonClass({ compact: true, className: 'case-start' });
  button.type = 'button';
  if (locked) button.textContent = 'К первому кейсу';
  button.addEventListener('click', () => start(item));
  const content = document.createElement('div');
  content.className = 'case-card-content';
  const settings = locked ? null : caseOptions(item, button, syncPreview);
  content.append(copy);
  if (settings) content.append(settings.options);
  content.append(button);
  card.append(motif, content);
  return { card, motif, content, copy, button, refresh: settings?.refresh };
}

export function mountHome({ onStartCase }) {
  const screen = document.getElementById('home-screen');
  const stage = document.getElementById('case-carousel');
  const pagination = document.getElementById('case-pagination');
  const categoryButtons = [...document.querySelectorAll('#practice-categories [data-case-category]')];
  const stand = isTestFrame();
  let category = CASE_CATEGORIES[0];
  let activeIndex = 0;
  let moving = false;
  let cards = [];
  let stageWidth = 0;
  let spacing = 0;
  let cardWidth = 0;
  let visibleRange = 0;
  let categoryMotion;
  let outgoingCategory;
  let introLimited = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function start(item) {
    if (moving || item !== category.cases[activeIndex]) return;
    if (cards[activeIndex].card.hasAttribute('data-locked')) {
      const firstCategory = CASE_CATEGORIES.find(({ cases }) => cases.some(({ id }) => id === INTRO_CASE_ID));
      const firstIndex = firstCategory.cases.findIndex(({ id }) => id === INTRO_CASE_ID);
      renderCategory(firstCategory, firstIndex);
      cards[firstIndex].button.focus({ preventScroll: true });
    } else {
      onStartCase(item);
    }
  }

  function syncPreview() {
    if (!stand) return;
    const { id } = category.cases[activeIndex];
    const session = caseSession(id);
    stage.dataset.caseId = id;
    stage.dataset.caseState = session.previewState;
    stage.dataset.caseLevel = session.level.id;
  }

  function syncSelection() {
    syncPreview();
    const item = category.cases[activeIndex];
    pagination.textContent = `${activeIndex + 1} из ${category.cases.length}. ${item.title.replace('\n', ' ')}`;
    if (cards.some(({ card }, index) => index !== activeIndex && card.contains(document.activeElement))) {
      stage.focus({ preventScroll: true });
    }
    cards.forEach(({ card }, index) => {
      card.inert = index !== activeIndex;
      card.setAttribute('aria-hidden', String(card.inert));
    });
  }

  function resizeCards() {
    stageWidth = stage.clientWidth;
    cardWidth = cards[0]?.card.offsetWidth ?? 0;
    spacing = cardWidth + 8;
    if (stageWidth) {
      for (const { copy } of cards) copy.toggleAttribute('data-scrollable', copy.scrollHeight > copy.clientHeight);
    }
    visibleRange = ((stageWidth + cardWidth) / 2 + 1) / spacing;
    carousel.repaint();
  }

  // The same poses drive direct manipulation and the browser's release animation.
  function pose(offset) {
    const distance = Math.abs(offset);
    const near = Math.min(distance, 1);
    const side = Math.sign(offset);
    const travel = reducedMotion.matches ? 0 : 4 * near * (1 - near);
    const depth = travel * 58;
    const x = offset * spacing + side * (spacing * (depth / 920) - cardWidth * .034 * travel);
    return {
      card: {
        transform: `translate3d(${x}px, ${travel * 8}px, ${-depth}px) rotateY(${-side * travel * 21}deg)`,
        opacity: Math.max(0, 1 - near * .36 - (distance - near) * .9),
      },
      face: { opacity: Math.max(0, 1 - distance ** 1.35 * 1.04) },
    };
  }

  function paint(index, phase) {
    stage.toggleAttribute('data-swiping', stageWidth > 0 && phase !== 0);
    if (!stageWidth) return;
    cards.forEach(({ card, motif, content }, item) => {
      const offset = wrapCarouselOffset(item - index - phase, cards.length);
      const visible = Math.abs(offset) <= visibleRange;
      card.toggleAttribute('data-in-range', visible);
      if (!visible) {
        if (card.style.opacity) card.style.opacity = '';
        return;
      }
      const frame = pose(offset);
      card.style.transform = frame.card.transform;
      card.style.opacity = frame.card.opacity;
      motif.style.opacity = content.style.opacity = frame.face.opacity;
    });
  }

  function animateGlide(index, position, duration) {
    if (!stageWidth || !stage.animate) return;
    stage.toggleAttribute('data-swiping', true);
    const frames = Array.from({ length: 25 }, (_, i) => position(i / 24));
    const center = (frames[0] + frames.at(-1)) / 2;
    const radius = Math.abs(frames[0] - center);
    const options = { duration, fill: 'both' };
    const animations = [];
    cards.forEach(({ card, motif, content }, item) => {
      // Unwrap once so the looping neighbour never crosses the viewport.
      const offset = wrapCarouselOffset(item - index - center, cards.length);
      if (Math.abs(offset) - radius > visibleRange) return;
      card.toggleAttribute('data-in-range', true);
      const poses = frames.map(phase => pose(offset + center - phase));
      animations.push(card.animate(poses.map(frame => frame.card), options));
      if (poses.some(frame => frame.face.opacity > 0)) {
        const opacity = poses.map(frame => frame.face);
        animations.push(motif.animate(opacity, options), content.animate(opacity, options));
      }
    });
    return animations;
  }

  const carousel = createCardCarousel({
    stage, paint, animateGlide,
    nativeTapSelector: '.case-card button',
    getWidth: () => stageWidth,
    getCount: () => category.cases.length,
    onChange(index) { activeIndex = index; syncSelection(); },
    onMovingChange(value) { moving = value; },
    getTappedIndex(event) {
      const { left, width } = stage.getBoundingClientRect();
      const offset = event.clientX - left - width / 2;
      if (Math.abs(offset) <= cardWidth / 2) return activeIndex;
      return activeIndex + Math.sign(offset);
    },
    wheel: true,
    lockAxis: true,
    loop: true,
    glideDuration: () => motionTime('cases'),
  });

  function renderCategory(next, index = 0, direction = 0) {
    outgoingCategory?.();
    outgoingCategory = direction ? fadeAway(stage, screen, 235) : undefined;
    categoryMotion?.cancel();
    category = next;
    activeIndex = index;
    categoryButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.caseCategory === category.id)));
    cards = category.cases.map((item) => makeCard(item, start, introLimited, syncPreview));
    stage.replaceChildren(...cards.map(({ card }) => card));
    carousel.reset(index);
    resizeCards();
    syncSelection();
    if (direction && !reducedMotion.matches) {
      categoryMotion = stage.animate([
        { opacity: 0, transform: `translateX(${direction * 8}px)` },
        { opacity: 1, transform: 'none' },
      ], { duration: motionTime('cases', 420), easing: getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim() });
    }
  }

  categoryButtons.forEach((button) => button.addEventListener('click', () => {
    const next = CASE_CATEGORIES.find(({ id }) => id === button.dataset.caseCategory);
    if (next !== category) renderCategory(next, 0, Math.sign(CASE_CATEGORIES.indexOf(next) - CASE_CATEGORIES.indexOf(category)));
  }));
  new ResizeObserver(resizeCards).observe(stage);
  document.fonts.ready.then(resizeCards);
  if (stand) {
    const params = new URLSearchParams(location.search);
    if (params.get('caseState')) {
      const id = params.get('caseId');
      category = CASE_CATEGORIES.find(group => group.cases.some(item => item.id === id)) ?? category;
      activeIndex = Math.max(0, category.cases.findIndex(item => item.id === id));
      previewCase(category.cases[activeIndex].id, params.get('caseState'), params.get('caseLevel'));
    }
    stage.addEventListener('preview:case', event => {
      closeSheet(document.getElementById('case-levels'));
      previewCase(category.cases[activeIndex].id, event.detail);
      renderCategory(category, activeIndex);
    });
  }
  renderCategory(category, activeIndex);

  return {
    setIntroLimited(value) {
      if (introLimited === value) return;
      introLimited = value;
      renderCategory(category, activeIndex);
    },
    hide() {
      if (screen.hidden) return;
      categoryMotion?.cancel();
      outgoingCategory?.();
      outgoingCategory = undefined;
      carousel.cancel();
    },
    show(focus) {
      syncPreview();
      cards.forEach(card => card.refresh?.());
      resizeCards();
      if (focus) stage.focus({ preventScroll: true });
    },
  };
}
