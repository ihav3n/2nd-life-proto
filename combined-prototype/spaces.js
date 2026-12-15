import { mountHome } from './home.js';
import { createCardCarousel } from './card-carousel.js';
import { modeIndex, modes, mountModeSelection, tabTravelWidth } from './mode-selection.js';
import { makeProfileChart, profileMetricColor } from './profile-chart.js';
import { mountProfileInvitation } from './profile-quiz.js';
import { mountReflectionChat } from './reflection-chat.js';
import { playModeTravel, revealSpaceElements } from './mode-flight.js';
import { createModeArtwork } from './src/ModeEntity.jsx';

const byId = (id) => document.getElementById(id);

export function mountSpaces({ casePanel, openCase, closeCase, onStartQuiz }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const practiceScreen = byId('home-screen');
  const reflectionScreen = byId('reflection-screen');
  const profileEditor = byId('profile-editor');
  const profileForm = byId('profile-editor-form');
  const profileNameInput = byId('profile-name-input');
  const profileName = byId('profile-title');
  const profilePronouns = byId('profile-pronouns');
  const profileLast = byId('profile-last');
  const profileEditButton = byId('profile-edit-button');
  const profileEmpty = byId('profile-empty');
  const profileEmptyTitle = mountProfileInvitation(byId('profile-empty-card'), 'profile-empty-title');
  const profileChart = byId('profile-chart');
  const tabs = byId('space-tabs');
  const tabButtons = [...tabs.querySelectorAll('[data-space]')];
  const practiceMode = modes[modeIndex('practice')];
  const practiceAnchor = byId('practice-glow');
  const reflectionAnchor = byId('reflection-entity');
  const caseAnchor = byId('presence');
  const placeArtwork = createModeArtwork();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewport = window.visualViewport;
  const root = document.documentElement;
  let view;
  let selectedMode = 'practice';
  let lastCase;
  let transition;
  let fallbackMotion;
  let modeTravel;
  let arrival = [];
  let navigation = 0;

  function focusProfile() {
    (profileEmpty.hidden ? profileName : profileEmptyTitle).focus({ preventScroll: true });
  }

  function revealView(destination, options) {
    const selectors = {
      chooser: ['.mode-slide[aria-hidden="false"] .mode-copy', '.mode-enter', '.space-tabs'],
      practice: ['.home-categories', '.case-carousel'],
      profile: ['.profile-heading', '.profile-chart', '.profile-empty, .profile-metrics', '.profile-last'],
      'profile-edit': ['.space-conversation-header', '.profile-editor-form'],
      reflection: ['.reflection-header', '.reflection-transcript', '.reflection-actions', '.reflection-reply'],
      case: ['.call-header', '.utterance'],
    }[destination];
    const panel = destination === 'case' ? casePanel : shell;
    arrival.forEach((animation) => animation.cancel());
    arrival = revealSpaceElements(selectors.map((selector) =>
      [...panel.querySelectorAll(selector)].find((element) => element.getClientRects().length)), options);
  }

  function paintTabs(position) {
    tabButtons.forEach((button, index) => {
      const offset = index - position;
      const distance = Math.abs(offset);
      const angle = offset * .85;
      const depth = 1 - Math.cos(angle);
      button.style.setProperty('--tab-x', `${Math.sin(angle) * 145}%`);
      button.style.setProperty('--tab-y', `${depth * 26}px`);
      button.style.setProperty('--tab-z', `${depth * -96}px`);
      button.style.setProperty('--tab-yaw', `${-angle * 39}deg`);
      button.style.setProperty('--tab-roll', `${Math.sin(angle) * 9}deg`);
      button.style.setProperty('--tab-opacity', String(Math.max(0, 1 - distance * .36 - Math.max(0, distance - 1) * 1.28)));
      button.style.visibility = distance < 1.5 ? 'visible' : 'hidden';
    });
  }

  function select(id) {
    selectedMode = id;
    tabButtons.forEach((button, index) => {
      const active = button.dataset.space === id;
      button.tabIndex = Math.abs(index - modeIndex(id)) <= 1 ? 0 : -1;
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      const label = button.textContent.trim();
      const action = view === 'reflection' ? 'Вернуться к разговору' : 'К выбору режима';
      button.setAttribute('aria-label', active && view !== 'chooser' ? `${label}. ${action}` : label);
    });
  }

  function clearView() {
    if (view === 'case') closeCase();
    chooser.hide();
    practice.hide();
    reflection.hide();
    profile.hidden = true;
    profileEditor.hidden = true;
    resizeProfileEditor();
  }

  function render(destination, { focus = true, item, caseId }) {
    clearView();
    view = destination;
    shell.dataset.view = destination;
    shell.hidden = destination === 'case';
    tabs.hidden = ['reflection', 'case', 'profile-edit'].includes(destination);

    if (destination === 'case') {
      openCase(item, focus);
      return;
    }
    if (destination === 'chooser') {
      chooser.show(selectedMode, focus);
      return;
    }
    if (modeIndex(destination) !== -1) select(destination);
    if (!tabs.hidden) sectionWheel.reset(modeIndex(selectedMode));

    if (destination === 'practice') practice.show(focus, caseId);
    if (destination === 'profile') {
      profile.hidden = false;
      profileLast.hidden = !lastCase;
      byId('profile-last-title').textContent = lastCase?.title ?? '';
      if (focus) focusProfile();
    }
    if (destination === 'profile-edit') {
      profileEditor.hidden = false;
      profileNameInput.value = profileName.textContent;
      profileForm.elements.pronouns.value = profilePronouns.textContent;
      if (focus) byId('profile-editor-title').focus({ preventScroll: true });
    }
    if (destination === 'reflection') reflection.show(focus);
  }

  function resizeProfileEditor() {
    const editingName = document.activeElement === profileNameInput || shell.hasAttribute('data-profile-keyboard');
    const keyboard = !profileEditor.hidden && editingName && viewport
      && viewport.scale < 1.1 && innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-profile-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--profile-viewport-height', `${Math.round(viewport.height)}px`);
    else shell.style.removeProperty('--profile-viewport-height');
  }

  function interruptTransition() {
    navigation += 1;
    transition?.skipTransition();
    transition = undefined;
    fallbackMotion?.cancel();
    fallbackMotion = undefined;
    modeTravel?.cancel();
    modeTravel = undefined;
    sectionWheel.cancel();
    arrival.forEach((animation) => animation.cancel());
    arrival = [];
    shell.inert = false;
    clearMotionStyle();
  }

  function clearMotionStyle() {
    delete root.dataset.spaceMotion;
    root.style.removeProperty('--space-direction');
  }

  function modeRoute(from, to) {
    const room = from === 'chooser' ? to : from;
    if ((from === 'chooser' || to === 'chooser') && ['practice', 'reflection'].includes(room)) {
      if (selectedMode !== room) return null;
      const chooserAnchor = shell.querySelector(`.mode-slide[data-mode="${room}"] .mode-art`);
      const roomAnchor = room === 'practice' ? practiceAnchor : reflectionAnchor;
      return {
        source: from === 'chooser' ? chooserAnchor : roomAnchor,
        target: to === 'chooser' ? chooserAnchor : roomAnchor,
        mode: modes[modeIndex(room)],
      };
    }
    if (from === 'practice' && to === 'case') {
      return { source: practiceAnchor, target: caseAnchor, mode: practiceMode };
    }
    if (from === 'case' && to === 'practice') {
      return { source: caseAnchor, target: practiceAnchor, mode: practiceMode };
    }
    return null;
  }

  function travelWithArtwork({ target, mode }, from, sourceOpacity, destination, options) {
    if (!from?.width || !target?.animate) return false;
    render(destination, options);

    const material = placeArtwork(target, mode);
    const dialogue = destination === 'case' ? target.querySelector('.dialogue-entity') : null;
    const restore = () => {
      if (destination === 'case' && material.parentElement === caseAnchor) {
        placeArtwork(practiceAnchor, practiceMode);
      }
    };
    const travel = playModeTravel({
      material, from, to: target, sourceOpacity, targetOpacity: getComputedStyle(target).opacity, dialogue,
      onFinish() {
        restore();
        modeTravel = undefined;
      },
    });
    if (travel) {
      modeTravel = {
        cancel() {
          travel.cancel();
          restore();
        },
      };
      revealView(destination, { delay: 130, duration: 230, stagger: 26, distance: 0 });
    } else {
      restore();
    }
    return true;
  }

  function show(destination = 'chooser', options = {}) {
    const from = view;
    const route = reducedMotion.matches ? null : modeRoute(from, destination);
    // Take the currently rendered position before interrupting an in-progress trip.
    const sourceMaterial = route?.source?.querySelector('.mode-material') ?? route?.source;
    const origin = sourceMaterial?.getBoundingClientRect();
    const originOpacity = route?.source ? getComputedStyle(route.source).opacity : undefined;
    interruptTransition();
    if (from === destination && !options.caseId) return;
    if (!from || reducedMotion.matches) {
      render(destination, options);
      return;
    }
    if (route && travelWithArtwork(route, origin, originOpacity, destination, options)) return;

    const pair = [from, destination];
    const sectionTurn = pair.every((id) => modeIndex(id) >= 0);
    const connectsEntities = pair.every((id) => ['chooser', 'practice', 'case'].includes(id))
      && (!pair.includes('chooser') || selectedMode === 'practice');
    const motion = sectionTurn ? 'section-turn' : from === 'case' || destination === 'chooser' ? 'pullback'
      : from === 'chooser' || destination === 'case' ? 'approach' : 'slide';
    const direction = destination === 'profile-edit' ? 1 : from === 'profile-edit' ? -1
      : Math.sign(modeIndex(destination) - modeIndex(from)) || 1;
    root.dataset.spaceMotion = connectsEntities ? `${motion} entity` : motion;
    root.style.setProperty('--space-direction', direction);
    if (typeof document.startViewTransition !== 'function') {
      render(destination, options);
      const panel = destination === 'case' ? casePanel : shell.querySelector('.space-view:not([hidden])');
      const styles = getComputedStyle(root);
      const frames = sectionTurn ? [
        { opacity: 0, transform: styles.getPropertyValue('--space-turn-approach').trim() },
        { offset: .24, opacity: .45 },
        { opacity: 1, transform: 'none' },
      ] : [
        { opacity: .12, transform: motion === 'slide' ? `translateX(${26 * direction}px)` : 'scale(.975)' },
        { opacity: 1, transform: 'none' },
      ];
      const active = panel.animate(frames, {
        duration: sectionTurn ? parseFloat(styles.getPropertyValue('--space-travel-duration')) : 320,
        easing: styles.getPropertyValue(sectionTurn ? '--space-turn-ease' : '--dialogue-ease').trim(),
      });
      fallbackMotion = active;
      if (!sectionTurn) revealView(destination, { delay: 100 });
      const finish = () => {
        if (fallbackMotion !== active) return;
        fallbackMotion = undefined;
        clearMotionStyle();
      };
      active.finished.then(finish, finish);
      return;
    }

    const ticket = navigation;
    const active = document.startViewTransition(() => {
      if (ticket !== navigation) return;
      render(destination, options);
      if (!sectionTurn) revealView(destination, { delay: 155 });
    });
    transition = active;
    // An interrupted navigation can skip its animation before snapshots are ready.
    active.ready.catch(() => {});
    const finish = () => {
      if (transition !== active) return;
      transition = undefined;
      clearMotionStyle();
    };
    active.finished.then(finish, finish);
  }

  const chooser = mountModeSelection({ onOpen: (id) => show(id), onSelection: select, paintTabs, tabs, placeArtwork });
  const practice = mountHome({ practiceMode, placeArtwork, onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    shell,
    mode: modes[modeIndex('reflection')],
    placeArtwork,
    onBack: () => show('chooser'),
    onPractice: () => show('practice'),
    onAmbientChange(ambient) {
      tabs.hidden = !ambient;
      if (ambient) sectionWheel.reset(modeIndex('reflection'));
    },
    getLastCase: () => lastCase,
  });
  shell.addEventListener('pointerdown', () => shell.setAttribute('data-pointer-navigation', ''), { capture: true });
  shell.addEventListener('keydown', () => shell.removeAttribute('data-pointer-navigation'), { capture: true });
  byId('profile-start-quiz').addEventListener('click', onStartQuiz);
  viewport?.addEventListener('resize', resizeProfileEditor);
  profileNameInput.addEventListener('focus', resizeProfileEditor);
  profileNameInput.addEventListener('blur', resizeProfileEditor);
  profileEditButton.addEventListener('click', () => show('profile-edit'));
  byId('profile-editor-back').addEventListener('click', () => show('profile'));
  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!profileNameInput.value.trim()) {
      profileNameInput.value = '';
      profileNameInput.reportValidity();
      return;
    }
    profileName.textContent = profileNameInput.value.trim();
    profilePronouns.textContent = profileForm.elements.pronouns.value;
    profilePronouns.hidden = !profilePronouns.textContent;
    show('profile');
  });
  profileLast.addEventListener('click', () => { if (lastCase) show('practice', { caseId: lastCase.id }); });

  function activateTab(space) {
    if (view === 'chooser') {
      chooser.selectMode(space);
    }
    else if (view === 'reflection' && space === selectedMode) reflection.restore();
    else show(space === selectedMode ? 'chooser' : space);
  }

  const sectionWheelVisible = () => view !== 'chooser' && !tabs.hidden && !shell.hidden && !shell.inert;
  const sectionWheel = createCardCarousel({
    stage: tabs,
    keyboardTarget: null,
    getCount: () => sectionWheelVisible() ? modes.length : 0,
    getWidth: () => tabTravelWidth(tabs),
    paint(index, phase) { if (sectionWheelVisible()) paintTabs(index + phase); },
    onMovingChange(moving) {
      tabs.classList.toggle('is-turning', moving);
      if (moving || !sectionWheelVisible()) return;
      const destination = modes[sectionWheel.getIndex()].id;
      if (destination !== selectedMode) show(destination);
    },
    onTap(target) {
      const button = target.closest('[data-space]');
      if (button) activateTab(button.dataset.space);
    },
    wheel: true,
    lockAxis: true,
    glideDuration: 550,
    multiStep: true,
  });

  tabButtons.forEach((button) => button.addEventListener('click', (event) => {
    if (event.detail === 0) activateTab(button.dataset.space);
  }));
  tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const tab = tabButtons[modeIndex(selectedMode) + step];
    if (!tab) return;
    event.preventDefault();
    tab.focus({ preventScroll: true });
    tab.click();
  });

  return {
    show,
    revealView,
    focusProfile,
    setPortrait(portrait) {
      profile.toggleAttribute('data-no-portrait', !portrait);
      profileChart.hidden = !portrait;
      byId('profile-metrics').hidden = !portrait;
      profileEmpty.hidden = Boolean(portrait);
      if (!portrait) return;
      profileChart.replaceChildren(makeProfileChart(portrait.metrics));
      for (const value of profile.querySelectorAll('[data-metric]')) {
        const score = portrait.metrics[value.dataset.metric];
        value.textContent = `${score}%`;
        value.parentElement.style.setProperty('--metric', profileMetricColor(score));
      }
      profilePronouns.textContent = portrait.pronouns ?? '';
      profilePronouns.hidden = !profilePronouns.textContent;
    },
    recordCase(item) {
      lastCase = { id: item.id, title: item.title.replace('\n', ' ') };
    },
    hide() {
      interruptTransition();
      clearView();
      view = undefined;
      shell.hidden = true;
    },
  };
}
