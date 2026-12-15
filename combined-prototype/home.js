import { createCardCarousel } from './card-carousel.js';
import { makeCaseMotif } from './case-motifs.js';
import { CASE_CATEGORIES, INTRO_CASE_ID } from './home-data.js';

function makeCard(item, index, count, start, introLimited) {
  const locked = introLimited && item.id !== INTRO_CASE_ID;
  const card = document.createElement('article');
  card.className = 'case-card';
  card.classList.add('case-card--' + item.motif);
  card.toggleAttribute('data-locked', locked);
  const page = document.createElement('p');
  page.className = 'case-counter';
  page.textContent = introLimited && !locked ? 'Первый разговор' : `${index + 1} / ${count}`;
  const motif = makeCaseMotif(item.motif);
  motif.classList.add('case-motif');
  const copy = document.createElement('div');
  copy.className = 'case-copy';
  const title = document.createElement('h2');
  title.textContent = item.title;
  const description = document.createElement('p');
  description.textContent = locked ? 'Завершите первый разговор, чтобы открыть этот кейс.' : item.description;
  copy.append(title, description);
  const button = document.createElement('button');
  button.className = 'primary-button case-start';
  button.type = 'button';
  button.textContent = locked ? 'К первому кейсу' : 'Начать';
  if (!locked) button.setAttribute('aria-label', `Начать кейс «${item.title.replace('\n', ' ')}»`);
  button.addEventListener('click', (event) => { if (event.detail === 0) start(item); });
  const content = document.createElement('div');
  content.className = 'case-card-content';
  content.append(copy, button);
  card.append(page, motif, content);
  return card;
}

export function mountHome({ onStartCase, practiceMode, placeArtwork }) {
  const screen = document.getElementById('home-screen');
  const stage = document.getElementById('case-carousel');
  const pagination = document.getElementById('case-pagination');
  const categoryButtons = [...screen.querySelectorAll('[data-case-category]')];
  const glow = document.getElementById('practice-glow');
  let category = CASE_CATEGORIES[0];
  let activeIndex = 0;
  let moving = false;
  let cards = [];
  let spacing = 0;
  let cardWidth = 0;
  let categoryMotion;
  let introLimited = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function start(item) {
    if (moving || item !== category.cases[activeIndex]) return;
    if (introLimited && item.id !== INTRO_CASE_ID) {
      const firstCategory = CASE_CATEGORIES.find(({ cases }) => cases.some(({ id }) => id === INTRO_CASE_ID));
      const firstIndex = firstCategory.cases.findIndex(({ id }) => id === INTRO_CASE_ID);
      renderCategory(firstCategory, firstIndex);
      cards[firstIndex].querySelector('.case-start').focus({ preventScroll: true });
    } else {
      onStartCase(item);
    }
  }

  function syncSelection() {
    const item = category.cases[activeIndex];
    pagination.textContent = `${activeIndex + 1} из ${category.cases.length}. ${item.title.replace('\n', ' ')}`;
    stage.dataset.edge = activeIndex === 0 ? 'start' : activeIndex === cards.length - 1 ? 'end' : '';
    if (cards.some((card, index) => index !== activeIndex && card.contains(document.activeElement))) {
      stage.focus({ preventScroll: true });
    }
    cards.forEach((card, index) => {
      card.inert = index !== activeIndex;
      card.setAttribute('aria-hidden', String(card.inert));
    });
  }

  function resizeCards() {
    cardWidth = cards[0]?.offsetWidth ?? 0;
    spacing = cardWidth + 18;
    carousel.repaint();
  }

  function paint(index, phase) {
    stage.style.setProperty('--case-edge-opacity', Math.max(0, 1 - Math.abs(phase) * 3));
    cards.forEach((card, item) => {
      const offset = item - index - phase;
      const distance = Math.abs(offset);
      const near = Math.min(distance, 1);
      const side = Math.sign(offset);
      const travel = reducedMotion.matches ? 0 : 4 * near * (1 - near);
      const depth = travel * 58;
      // Receding cards narrow in perspective. Keep the side peeks aligned at rest.
      const x = offset * spacing + side * (spacing * (depth / 920) - cardWidth * .034 * travel);
      card.style.setProperty('--case-x', `${x}px`);
      card.style.setProperty('--case-y', `${travel * 8}px`);
      card.style.setProperty('--case-z', `${-depth}px`);
      card.style.setProperty('--case-turn', `${-side * travel * 21}deg`);
      card.style.setProperty('--case-parallax', `${side * near * -13}px`);
      card.style.setProperty('--case-opacity', String(Math.max(0, 1 - near * .36 - (distance - near) * .9)));
      card.style.setProperty('--case-content-opacity', String(Math.max(0, 1 - distance ** 1.35 * 1.04)));
      card.style.zIndex = Math.round((2 - Math.min(2, distance)) * 50);
    });
  }

  const carousel = createCardCarousel({
    stage, paint,
    getCount: () => category.cases.length,
    onChange(index) { activeIndex = index; syncSelection(); },
    onMovingChange(value) { moving = value; },
    getTappedIndex(event) {
      const { left, width } = stage.getBoundingClientRect();
      const offset = event.clientX - left - width / 2;
      if (Math.abs(offset) <= cardWidth / 2) return activeIndex;
      return activeIndex + Math.sign(offset);
    },
    onTap(target) {
      if (target?.closest('.case-start')) start(category.cases[activeIndex]);
    },
    wheel: true,
    lockAxis: true,
  });

  function renderCategory(next, index = 0, direction = 0) {
    categoryMotion?.cancel();
    category = next;
    activeIndex = index;
    categoryButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.caseCategory === category.id)));
    cards = category.cases.map((item, order) => makeCard(item, order, category.cases.length, start, introLimited));
    stage.replaceChildren(...cards);
    carousel.reset(index);
    resizeCards();
    syncSelection();
    if (direction && !reducedMotion.matches) {
      categoryMotion = stage.animate([
        { opacity: .35, transform: `translateX(${direction * 18}px) scale(.985)` },
        { opacity: 1, transform: 'none' },
      ], { duration: 360, easing: getComputedStyle(screen).getPropertyValue('--dialogue-ease').trim() });
    }
  }

  categoryButtons.forEach((button) => button.addEventListener('click', () => {
    const next = CASE_CATEGORIES.find(({ id }) => id === button.dataset.caseCategory);
    if (next !== category) renderCategory(next, 0, Math.sign(CASE_CATEGORIES.indexOf(next) - CASE_CATEGORIES.indexOf(category)));
  }));
  new ResizeObserver(resizeCards).observe(stage);
  renderCategory(category);

  return {
    setIntroLimited(value) {
      if (introLimited === value) return;
      introLimited = value;
      renderCategory(category, activeIndex);
    },
    hide() {
      if (screen.hidden) return;
      screen.hidden = true;
      categoryMotion?.cancel();
      carousel.cancel();
    },
    show(focus, caseId) {
      screen.hidden = false;
      if (caseId) {
        const match = CASE_CATEGORIES.find(({ cases }) => cases.some(({ id }) => id === caseId));
        if (match) renderCategory(match, match.cases.findIndex(({ id }) => id === caseId));
      }
      placeArtwork(glow, practiceMode);
      resizeCards();
      if (focus) stage.focus({ preventScroll: true });
    },
  };
}
