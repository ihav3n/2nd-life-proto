import { mountHome } from './home.js';
import { createCardCarousel } from './card-carousel.js';
import { modeIndex, modes, mountModeSelection, paintModeArtwork, tabTravelWidth } from './mode-selection.js';
import { makeProfileChart, profileMetricColor } from './profile-chart.js';
import { mountProfileInvitation } from './profile-quiz.js';
import { mountReflectionChat } from './reflection-chat.js';
import { createArtworkStage, revealSpaceElements } from './mode-flight.js';
import { createModeArtwork, dialogueArtwork } from './src/ModeEntity.jsx';
import { createScene } from './scene.js';

const profileHeatMode = {
  ...modes[modeIndex('profile')],
  colors: ['#172951', '#c73229', '#ffce32', '#602548'],
};

const byId = (id) => document.getElementById(id);

export function mountSpaces({ model, casePanel, openCase, closeCase, onStartQuiz, onResumeIntro }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const resumeIntro = byId('mode-resume-intro');
  const practiceScreen = byId('home-screen');
  const reflectionScreen = byId('reflection-screen');
  const scene = createScene(shell);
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
  const practiceAnchor = byId('practice-glow');
  const reflectionAnchor = byId('reflection-entity');
  const caseAnchor = byId('presence');
  const layer = byId('scene-art');
  const artwork = createModeArtwork(layer, model);
  const stage = createArtworkStage(layer, artwork.material);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewport = window.visualViewport;
  let selectedMode = 'practice';
  let lastCase;
  let portraitPreview;
  let sectionPreview = false;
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
      review: ['.eyebrow', '.review-content', '.review-actions'],
    }[destination];
    if (!selectors) return;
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
      const action = scene.current === 'reflection' ? 'Вернуться к разговору' : 'К выбору режима';
      button.setAttribute('aria-label', active && scene.current !== 'chooser' ? `${label}. ${action}` : label);
    });
  }

  function clearPortraitPreview() {
    if (!portraitPreview) return;
    portraitPreview.removeAttribute('data-mode-preview');
    portraitPreview.style.removeProperty('--mode-preview');
    portraitPreview = undefined;
  }

  function render(destination, { focus = true, item, caseId, background }) {
    const from = scene.current;
    sectionPreview = false;
    clearPortraitPreview();
    if (['case', 'review'].includes(from) && !['case', 'review'].includes(destination)) closeCase();
    if (from === 'chooser') chooser.hide();
    if (from === 'practice') practice.hide();
    if (from === 'reflection') reflection.hide();
    scene.show(destination, background);
    resizeProfileEditor();
    tabs.hidden = !['chooser', 'practice', 'profile', 'reflection'].includes(destination);
    artwork.setDialogue(destination === 'case' || destination === 'review');

    if (destination === 'case') {
      if (item) openCase(item, focus);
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
      profileLast.hidden = !lastCase;
      byId('profile-last-title').textContent = lastCase?.title ?? '';
      if (focus) focusProfile();
    }
    if (destination === 'profile-edit') {
      profileNameInput.value = profileName.textContent;
      profileForm.elements.pronouns.value = profilePronouns.textContent;
      if (focus) byId('profile-editor-title').focus({ preventScroll: true });
    }
    if (destination === 'reflection') reflection.show(focus);
  }

  function resizeProfileEditor() {
    const editingName = document.activeElement === profileNameInput || shell.hasAttribute('data-profile-keyboard');
    const keyboard = scene.current === 'profile-edit' && editingName && viewport
      && viewport.scale < 1.1 && innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-profile-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--profile-viewport-height', `${Math.round(viewport.height)}px`);
    else shell.style.removeProperty('--profile-viewport-height');
  }

  function artworkAnchor(name) {
    if (name === 'chooser') return shell.querySelector('.mode-art');
    if (name === 'practice') return practiceAnchor;
    if (name === 'reflection') return reflectionAnchor;
    if (name === 'profile') return profileChart.hidden ? profileEmpty.querySelector('.quiz-chart') : profileChart;
    if (name === 'case') return caseAnchor;
    if (name === 'review') return byId('review-art');
    return null;
  }

  function show(destination = 'chooser', options = {}) {
    const previous = scene.current;
    if (previous === destination && !options.caseId && !options.item && !options.reset) return;

    const sourceArtwork = options.sourceArtwork ||
      (previous === 'profile' && !portraitPreview && !stage.isOrbVisible() ? artworkAnchor(previous)?.querySelector('svg') : null);
    const origin = stage.capture(sourceArtwork);
    arrival.forEach((animation) => animation.cancel());
    arrival = [];
    sectionWheel.cancel();
    render(destination, options);

    const anchor = artworkAnchor(destination);
    const destinationArt = destination === 'profile' ? anchor.querySelector('svg') : null;
    if (destinationArt && options.sourceArtwork) {
      // The result itself slides into its spot in the profile.
      anchor.replaceChildren(options.sourceArtwork);
      stage.show(null, { animate: false });
      stage.moveArtwork(options.sourceArtwork, origin, anchor);
    } else {
      const modeId = destination === 'chooser' ? selectedMode : destination;
      if (destination === 'case' || destination === 'review') artwork.setMode(dialogueArtwork);
      else if (destination === 'profile') artwork.setMode(profileHeatMode);
      else if (modeIndex(modeId) !== -1) artwork.setMode(modes[modeIndex(modeId)]);
      stage.show(anchor, {
        from: origin,
        sourceArtwork: destinationArt || !anchor ? null : sourceArtwork,
        destinationArt,
        immersion: destination === 'reflection',
        animate: Boolean(previous || sourceArtwork),
      });
    }
    if (anchor && previous) {
      revealView(destination, { delay: destination === 'reflection' ? 135 : 90, duration: 205, stagger: 18, distance: 0, anchor });
    }
  }

  const chooser = mountModeSelection({ onOpen: (id) => show(id), onSelection: select, paintTabs, tabs, paintArtwork: artwork.setMode });
  const practice = mountHome({ onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    shell,
    onArtworkLayout: () => stage.sync(true),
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
    if (scene.current === 'chooser') {
      chooser.selectMode(space);
    }
    else if (scene.current === 'reflection' && space === selectedMode) reflection.restore();
    else show(space === selectedMode ? 'chooser' : space);
  }

  const sectionWheelVisible = () => scene.current !== 'chooser' && !tabs.hidden && !shell.hidden && !shell.inert;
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
      const anchor = artworkAnchor(scene.current);
      if (!anchor) return;
      const distance = Math.abs(position - modeIndex(selectedMode));
      if (distance === 0) {
        if (sectionPreview && scene.current !== 'profile') paintModeArtwork(artwork.setMode, position);
        sectionPreview = false;
        if (portraitPreview) stage.show(null, { animate: false });
        clearPortraitPreview();
        return;
      }
      sectionPreview = true;
      if (scene.current === 'profile') {
        portraitPreview = anchor;
        anchor.setAttribute('data-mode-preview', '');
        anchor.style.setProperty('--mode-preview', String(Math.min(1, distance * 2.8)));
        stage.show(anchor, { animate: false });
      }
      paintModeArtwork(artwork.setMode, position);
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
    focusProfile,
    layoutArtwork: () => stage.sync(true),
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
    clearBackdrop: scene.clearBackdrop,
  };
}
