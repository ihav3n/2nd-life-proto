import { mountHome } from './home.js';
import { createCardCarousel } from './card-carousel.js';
import { modeIndex, modes, mountModeSelection, paintModeArtwork, tabTravelWidth } from './mode-selection.js';
import { makeProfileChart, profileMetricColor } from './profile-chart.js';
import { mountProfileInvitation } from './profile-quiz.js';
import { mountReflectionChat } from './reflection-chat.js';
import { playModeTravel, revealSpaceElements } from './mode-flight.js';
import { createModeArtwork } from './src/ModeEntity.jsx';

const profileHeatMode = {
  ...modes[modeIndex('profile')],
  colors: ['#172951', '#c73229', '#ffce32', '#602548'],
};

const byId = (id) => document.getElementById(id);

export function mountSpaces({ casePanel, openCase, closeCase, onStartQuiz, onResumeIntro }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const resumeIntro = byId('mode-resume-intro');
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
  let view;
  let selectedMode = 'practice';
  let lastCase;
  let modeTravel;
  let portraitPreview;
  let sectionArtwork;
  let arrival = [];

  function focusProfile() {
    (profileEmpty.hidden ? profileName : profileEmptyTitle).focus({ preventScroll: true });
  }

  function revealView(destination, options = {}) {
    const { anchor, ...motion } = options;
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
      [...panel.querySelectorAll(selector)].find((element) => element.getClientRects().length
        && (!anchor || !element.contains(anchor)))), motion);
  }

  function paintTabs(position) {
    tabButtons.forEach((button, index) => {
      const offset = index - position;
      const distance = Math.abs(offset);
      const angle = offset * .85;
      button.style.setProperty('--tab-x', `${Math.sin(angle) * 145}%`);
      button.style.setProperty('--tab-width', String(.56 + .34 * Math.max(0, Math.cos(angle))));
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

  function clearPortraitPreview() {
    if (!portraitPreview) return;
    portraitPreview.removeAttribute('data-mode-preview');
    portraitPreview.style.removeProperty('--mode-preview');
    const material = portraitPreview.querySelector('.mode-material');
    if (material) artworkAnchor('chooser').append(material);
    portraitPreview = undefined;
  }

  function clearView() {
    sectionArtwork = undefined;
    clearPortraitPreview();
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
    tabs.hidden = ['case', 'profile-edit'].includes(destination);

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

  function interruptTravel() {
    modeTravel?.cancel();
    modeTravel = undefined;
    sectionWheel.cancel();
    arrival.forEach((animation) => animation.cancel());
    arrival = [];
    shell.inert = false;
  }

  function artworkAnchor(view) {
    if (view === 'chooser') return shell.querySelector('.mode-art');
    if (view === 'practice') return practiceAnchor;
    if (view === 'reflection') return reflectionAnchor;
    if (view === 'profile') return profileChart.hidden ? profileEmpty.querySelector('.quiz-chart') : profileChart;
    if (view === 'case') return caseAnchor;
    return null;
  }

  function modeRoute(from, to) {
    const source = artworkAnchor(from);
    if (!source || !artworkAnchor(to) || from === to) return null;
    const modeId = to === 'chooser' ? selectedMode : to === 'case' ? 'practice' : to;
    const mode = to === 'profile' ? profileHeatMode : modes[modeIndex(modeId)];
    return mode ? { source, mode } : null;
  }

  function travelWithArtwork({ mode }, from, sourceOpacity, destination, options) {
    if (!from?.width) return false;
    render(destination, options);
    const target = artworkAnchor(destination);
    const movingPortrait = destination === 'profile' && options.sourceArtwork;
    if (movingPortrait) target.replaceChildren(movingPortrait);
    const material = movingPortrait || placeArtwork(target, mode);
    const destinationArt = destination === 'case' ? target.querySelector('.dialogue-entity')
      : destination === 'profile' && !movingPortrait ? target.querySelector('svg') : null;
    const restore = () => {
      if (destinationArt && material.parentElement === target) artworkAnchor('chooser').append(material);
    };
    const travel = playModeTravel({
      material, from, to: target, sourceOpacity, targetOpacity: getComputedStyle(target).opacity, destinationArt,
      sourceArtwork: movingPortrait ? undefined : options.sourceArtwork,
      immersion: destination === 'reflection',
      heatmap: destination === 'profile',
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
      revealView(destination, {
        delay: destination === 'reflection' ? 200 : 130,
        duration: 230, stagger: 26, distance: 0, anchor: target,
      });
    } else {
      restore();
    }
    return true;
  }

  function show(destination = 'chooser', options = {}) {
    const from = view;
    const source = options.sourceArtwork;
    const route = reducedMotion.matches ? null : source
      ? { source, mode: modes[modeIndex(selectedMode)] }
      : modeRoute(from, destination);
    // Retarget from the live artwork, including its current on-screen position mid-flight.
    const sourceMaterial = route?.source?.querySelector('.mode-material') ?? route?.source;
    const origin = sourceMaterial?.getBoundingClientRect();
    const originOpacity = route?.source ? getComputedStyle(route.source).opacity : undefined;
    interruptTravel();
    if (from === destination && !options.caseId && !source) return;
    if (route && travelWithArtwork(route, origin, originOpacity, destination, options)) return;
    render(destination, options);
  }

  const chooser = mountModeSelection({ onOpen: (id) => show(id), onSelection: select, paintTabs, tabs, placeArtwork });
  const practice = mountHome({ practiceMode, placeArtwork, onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    shell,
    mode: modes[modeIndex('reflection')],
    placeArtwork,
    onBack: () => show('chooser'),
    onPractice: () => show('practice'),
    getLastCase: () => lastCase,
  });
  shell.addEventListener('pointerdown', () => shell.setAttribute('data-pointer-navigation', ''), { capture: true });
  shell.addEventListener('keydown', () => shell.removeAttribute('data-pointer-navigation'), { capture: true });
  resumeIntro.addEventListener('click', onResumeIntro);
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
    paint(index, phase) {
      if (!sectionWheelVisible()) return;
      const position = index + phase;
      paintTabs(position);
      if (reducedMotion.matches) return;
      const anchor = artworkAnchor(view);
      if (!anchor) return;
      const distance = Math.abs(position - modeIndex(selectedMode));
      if (distance === 0) {
        if (sectionArtwork === anchor && view !== 'profile') {
          paintModeArtwork(placeArtwork, anchor, position);
        }
        sectionArtwork = undefined;
        clearPortraitPreview();
        return;
      }
      sectionArtwork = anchor;
      if (view === 'profile') {
        portraitPreview = anchor;
        anchor.setAttribute('data-mode-preview', '');
        anchor.style.setProperty('--mode-preview', String(Math.min(1, distance * 2.8)));
      }
      paintModeArtwork(placeArtwork, anchor, position);
    },
    onMovingChange(moving) {
      tabs.classList.toggle('is-turning', moving);
    },
    onSettle(index, changed) {
      if (changed && sectionWheelVisible()) show(modes[index].id);
    },
    onTap(target) {
      const button = target.closest('[data-space]');
      if (button) activateTab(button.dataset.space);
    },
    wheel: true,
    lockAxis: true,
    glideDuration: 480,
    commitDistance: .26,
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
    setIntroProgress(status) {
      resumeIntro.hidden = !status;
      resumeIntro.textContent = status === 'skipped' ? 'Продолжить знакомство' : 'Знакомство с Uptou';
      practice.setIntroLimited(status === 'skipped');
    },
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
      interruptTravel();
      clearView();
      view = undefined;
      shell.hidden = true;
    },
  };
}
