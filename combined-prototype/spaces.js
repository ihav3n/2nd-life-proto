import { mountHome } from './home.js';
import { modeIndex, modes, mountModeSelection } from './mode-selection.js';
import { makeProfileChart } from './profile-chart.js';
import { mountReflectionChat } from './reflection-chat.js';

const byId = (id) => document.getElementById(id);

export function mountSpaces({ casePanel, openCase, closeCase }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const profileEditor = byId('profile-editor');
  const profileForm = byId('profile-editor-form');
  const profileNameInput = byId('profile-name-input');
  const profileName = byId('profile-title');
  const profilePronouns = byId('profile-pronouns');
  const profileEditButton = byId('profile-edit-button');
  const tabs = byId('space-tabs');
  const tabButtons = [...tabs.querySelectorAll('[data-space]')];
  const practiceMode = modes[modeIndex('practice')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewport = window.visualViewport;
  const root = document.documentElement;
  let view;
  let selectedMode = 'practice';
  let lastCase = { id: 'private-messages', title: 'Личная переписка' };
  let transition;
  let fallbackMotion;
  let navigation = 0;

  function paintTabs(position) {
    tabButtons.forEach((button, index) => {
      const offset = index - position;
      const distance = Math.abs(offset);
      button.style.setProperty('--tab-offset', offset.toFixed(3));
      button.style.setProperty('--tab-angle', `${Math.max(-1, Math.min(1, offset)) * 7}deg`);
      button.style.setProperty('--tab-depth', `${Math.min(1, distance) ** 2 * 8}px`);
      button.style.setProperty('--tab-opacity', String(distance > 1 ? Math.max(0, .55 - (distance - 1) * .8) : 1 - distance * .45));
      button.hidden = distance >= 1.7;
    });
  }

  function select(id) {
    selectedMode = id;
    tabButtons.forEach((button, index) => {
      const active = button.dataset.space === id;
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
      button.tabIndex = Math.abs(index - modeIndex(id)) <= 1 ? 0 : -1;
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
    if (!tabs.hidden) paintTabs(modeIndex(selectedMode));

    if (destination === 'practice') practice.show(focus, caseId);
    if (destination === 'profile') {
      profile.hidden = false;
      byId('profile-last-title').textContent = lastCase.title;
      if (focus) profileName.focus({ preventScroll: true });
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
    delete root.dataset.spaceMotion;
    root.style.removeProperty('--space-direction');
  }

  function show(destination = 'chooser', options = {}) {
    interruptTransition();
    const from = view;
    if (from === destination && !options.caseId) return;
    if (!from || reducedMotion.matches) {
      render(destination, options);
      return;
    }

    const pair = [from, destination];
    const connectsEntities = pair.every((id) => ['chooser', 'practice', 'case'].includes(id))
      && (!pair.includes('chooser') || selectedMode === 'practice');
    const motion = from === 'case' || destination === 'chooser' ? 'pullback'
      : from === 'chooser' || destination === 'case' ? 'approach' : 'slide';
    const direction = destination === 'profile-edit' ? 1 : from === 'profile-edit' ? -1
      : Math.sign(modeIndex(destination) - modeIndex(from)) || 1;
    if (typeof document.startViewTransition !== 'function') {
      render(destination, options);
      const panel = destination === 'case' ? casePanel : shell.querySelector('.space-view:not([hidden])');
      fallbackMotion = panel.animate([
        { opacity: .12, transform: motion === 'slide' ? `translateX(${26 * direction}px)` : 'scale(.975)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 320, easing: getComputedStyle(root).getPropertyValue('--dialogue-ease').trim() });
      return;
    }

    const ticket = navigation;
    root.dataset.spaceMotion = connectsEntities ? `${motion} entity` : motion;
    root.style.setProperty('--space-direction', direction);
    const active = document.startViewTransition(() => {
      if (ticket !== navigation) return;
      render(destination, options);
    });
    transition = active;
    // An interrupted navigation can skip its animation before snapshots are ready.
    active.ready.catch(() => {});
    const finish = () => { if (transition === active) interruptTransition(); };
    active.finished.then(finish, finish);
  }

  const chooser = mountModeSelection({ onOpen: (id) => show(id), onSelection: select, paintTabs, tabs });
  const practice = mountHome({ practiceMode, onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    shell,
    onBack: () => show('chooser'),
    onAmbientChange(ambient) {
      tabs.hidden = !ambient;
      if (ambient) paintTabs(modeIndex('reflection'));
    },
    getLastCase: () => lastCase,
  });
  shell.addEventListener('pointerdown', () => shell.setAttribute('data-pointer-navigation', ''), { capture: true });
  shell.addEventListener('keydown', () => shell.removeAttribute('data-pointer-navigation'), { capture: true });
  byId('profile-chart').append(makeProfileChart());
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
    show('profile');
  });
  byId('profile-last').addEventListener('click', () => show('practice', { caseId: lastCase.id }));

  tabButtons.forEach((button) => button.addEventListener('click', (event) => {
    const { space } = button.dataset;
    if (view === 'chooser') {
      if (event.detail === 0) chooser.selectMode(space);
    }
    else if (view === 'reflection' && space === selectedMode) reflection.restore();
    else show(space === selectedMode ? 'chooser' : space);
  }));
  tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const tab = tabButtons[modeIndex(selectedMode) + step];
    if (!tab || tab.hidden) return;
    event.preventDefault();
    tab.focus({ preventScroll: true });
    tab.click();
  });

  return {
    show,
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
