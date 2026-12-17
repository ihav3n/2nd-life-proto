import { getIdentity, saveIdentity } from '../features/account/identity.js';
import { mountHome } from '../features/practice/home.js';
import { createCardCarousel } from '../shared/card-carousel.js';
import { modeIndex, modes, mountModeSelection, paintModeArtwork, tabTravelWidth } from './mode-selection.js';
import { makeProfileChart, renderProfileMetrics } from '../features/profile/profile-chart.js';
import { mountReflectionChat } from '../features/reflection/reflection-chat.js';
import { createArtworkStage, revealSpaceElements } from './mode-flight.js';
import { createModeArtwork, dialogueArtwork } from '../entity/ModeEntity.jsx';
import { createScene } from './scene.js';
import { cameraProgressCurve, motionTime } from '../preview/preview-tuning.js';

const profileHeatMode = {
  ...modes[modeIndex('profile')],
  colors: ['#172951', '#c73229', '#ffce32', '#602548'],
};

const byId = (id) => document.getElementById(id);

export function mountSpaces({ model, casePanel, openCase, closeCase, onStartQuiz, onResumeIntro }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const resumeIntro = byId('mode-resume-intro');
  const reflectionScreen = byId('reflection-screen');
  const scene = createScene(shell);
  const profileForm = byId('profile-editor-form');
  const profileNameInput = byId('profile-name-input');
  const profileName = byId('profile-title');
  const profilePronouns = byId('profile-pronouns');
  const profileLast = byId('profile-last');
  const profileEditButton = byId('profile-edit-button');
  const profileEmpty = byId('profile-empty');
  const profileEmptyTitle = byId('profile-empty-title');
  const profileChart = byId('profile-chart');
  const tabs = byId('space-tabs');
  const tabButtons = [...tabs.querySelectorAll('[data-space]')];
  const reflectionTab = tabs.querySelector('[data-space="reflection"]');
  const practiceAnchor = byId('practice-glow');
  const reflectionAnchor = byId('reflection-entity');
  const reflectionInterior = byId('reflection-interior');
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
  let profilePreview = false;
  let morphAmount = 0;
  let morphFrame = 0;
  let reflectionDepth = 0;
  let reflectionFrame = 0;
  let returningToPractice = false;
  let practiceWheelPosition = modeIndex('practice');
  let arrival = [];

  function focusProfile() {
    (profileEmpty.hidden ? profileName : profileEmptyTitle).focus({ preventScroll: true });
  }

  function revealView(destination, options = {}) {
    const { anchor, ...motion } = options;
    const selectors = {
      chooser: ['.mode-copy', '.space-tabs'],
      practice: ['.mode-copy', '.case-carousel'],
      profile: ['.profile-heading', '.profile-chart', '.profile-empty, .profile-metrics', '.profile-last'],
      'profile-edit': ['.space-conversation-header', '.profile-editor-form'],
      reflection: ['.reflection-transcript', '.reflection-footer'],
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
      const angle = offset * .72;
      // The label follows the cylinder's tangent. The hit area stays facing the viewer.
      button.style.setProperty('--tab-x', String(Math.sin(angle)));
      button.style.setProperty('--tab-depth', String(Math.cos(angle) - 1));
      button.style.setProperty('--tab-yaw', `${angle}rad`);
      button.style.setProperty('--tab-opacity', String(Math.max(0, 1 - distance * .29 - Math.max(0, distance - 1) * 1.42)));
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
      button.setAttribute('aria-label', active && scene.current === 'profile' ? `${label}. К выбору режима` : label);
    });
  }

  function clearPortraitPreview() {
    if (!portraitPreview) return;
    portraitPreview.removeAttribute('data-mode-preview');
    portraitPreview.style.removeProperty('--mode-preview');
    portraitPreview = undefined;
  }

  function render(destination, { focus = true, item, caseId, background, catalog }) {
    const from = scene.current;
    sectionPreview = false;
    clearPortraitPreview();
    if (['case', 'review'].includes(from) && !['case', 'review'].includes(destination)) closeCase();
    if (from === 'chooser') { chooser.hide(); practice.hide(); }
    if (from === 'reflection') reflection.hide();
    profilePreview = false;
    profile.removeAttribute('data-profile-preview');
    profile.style.removeProperty('--profile-preview');
    scene.show(destination, background);
    resizeProfileEditor();
    tabs.hidden = !['chooser', 'practice', 'profile', 'reflection'].includes(destination);
    tabs.inert = tabs.hidden;
    artwork.setDialogue(destination === 'case' || destination === 'review');

    if (destination === 'case') {
      if (item) openCase(item, focus);
      return;
    }
    if (destination === 'chooser') {
      chooser.show('practice', focus);
      practice.show(false, caseId);
      if (catalog) chooser.toShelf(true);
      return;
    }
    if (modeIndex(destination) !== -1) select(destination);
    if (!tabs.hidden) sectionWheel.reset(modeIndex(selectedMode));

    if (destination === 'profile') {
      profileLast.hidden = !lastCase;
      byId('profile-last-title').textContent = lastCase?.title ?? '';
      if (focus) focusProfile();
    }
    if (destination === 'signup' && focus) byId('signup-title').focus({ preventScroll: true });
    if (destination === 'profile-edit') {
      profileNameInput.value = getIdentity().name ?? '';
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
    if (name === 'chooser') return chooser.scrollFraction() > .99 ? practiceAnchor : shell.querySelector('.mode-art');
    if (name === 'reflection') return reflectionDepth === 1 ? reflectionInterior : reflectionAnchor;
    if (name === 'profile') return profileChart.hidden ? profileEmpty.querySelector('.quiz-chart') : profileChart;
    if (name === 'signup') return byId('signup-art');
    if (name === 'case') return caseAnchor;
    if (name === 'review') return byId('review-art');
    return null;
  }

  function morph(to, animate = false) {
    cancelAnimationFrame(morphFrame);
    const from = morphAmount;
    function frame(value) {
      morphAmount = value;
      artwork.morphPortrait(value);
    }
    if (!animate || reducedMotion.matches || Math.abs(to - from) < .001) {
      frame(to);
      return;
    }
    const start = performance.now();
    const duration = motionTime('modes', 570);
    const update = (now) => {
      const t = Math.min(1, (now - start) / duration);
      frame(from + (to - from) * (t * t * (3 - 2 * t)));
      if (t < 1) morphFrame = requestAnimationFrame(update);
    };
    morphFrame = requestAnimationFrame(update);
  }

  function boxBetween(a, b, t) {
    const mix = (x, y) => x + (y - x) * t;
    return {
      left: mix(a.left, b.left), top: mix(a.top, b.top),
      width: mix(a.width, b.width), height: mix(a.height, b.height),
    };
  }

  function animateReflectionDepth(to, { duration, draw, done } = {}) {
    cancelAnimationFrame(reflectionFrame);
    const from = reflectionDepth;
    let previousFrame = performance.now();
    let elapsed = 0;
    const ease = cameraProgressCurve();

    function paint(progress) {
      reflectionDepth = from + (to - from) * progress;
      artwork.setDive(reflectionDepth);
      reflectionScreen.style.setProperty('--reflection-depth', String(reflectionDepth));
      shell.toggleAttribute('data-reflection-lit', reflectionDepth >= .76);
      draw?.(progress);
    }

    if (!duration || reducedMotion.matches || (!draw && Math.abs(to - from) < .001)) {
      paint(1);
      done?.();
      return;
    }
    function tick(now) {
      elapsed += Math.min(Math.max(0, now - previousFrame), 80);
      previousFrame = now;
      const time = Math.min(1, elapsed / duration);
      paint(ease(time));
      if (time < 1) reflectionFrame = requestAnimationFrame(tick);
      else done?.();
    }
    reflectionFrame = requestAnimationFrame(tick);
  }

  function moveInsideReflection(inside, complete, instant = false) {
    const anchor = inside ? reflectionInterior : reflectionAnchor;
    const start = stage.capture();
    const destination = anchor.getBoundingClientRect();
    const opacity = inside ? 1 : Number(getComputedStyle(reflectionAnchor).opacity);
    animateReflectionDepth(inside ? 1 : 0, {
      duration: instant ? 0 : inside ? motionTime('dive', 960) : motionTime('retreat', 640) * Math.max(.45, reflectionDepth),
      draw(progress) {
        if (start) stage.follow(boxBetween(start.rect, destination, progress), start.opacity + (opacity - start.opacity) * progress);
      },
      done() {
        stage.show(anchor, { animate: false });
        complete();
      },
    });
  }

  function practiceArtworkPose() {
    const scroller = byId('practice-scroll');
    const hero = shell.querySelector('.mode-art').getBoundingClientRect();
    const shelf = practiceAnchor.getBoundingClientRect();
    const scrollY = scroller.scrollTop;
    const distance = byId('home-screen').offsetTop - byId('mode-stage').offsetTop;
    const start = { ...hero.toJSON(), top: hero.top + scrollY };
    const end = { ...shelf.toJSON(), top: shelf.top + scrollY - distance };
    const scrollProgress = chooser.scrollFraction();
    const easedScroll = scrollProgress * scrollProgress * (3 - 2 * scrollProgress);
    return { rect: boxBetween(start, end, easedScroll), opacity: 1 - easedScroll * .24 };
  }

  function followPractice(position) {
    practiceWheelPosition = position;
    if (scene.current !== 'chooser' || returningToPractice) return;
    const practicePose = practiceArtworkPose();
    const t = Math.max(0, Math.min(1, 1 - position));
    if (t > .001) {
      scene.preview('profile');
      profilePreview = true;
      profile.setAttribute('data-profile-preview', '');
      profile.style.setProperty('--profile-preview', String(t));
      shell.setAttribute('data-live-portrait', '');
      morph(t);
      const chart = artworkAnchor('profile').getBoundingClientRect();
      stage.follow(boxBetween(practicePose.rect, chart, t));
    } else {
      if (profilePreview) {
        profilePreview = false;
        scene.clearBackdrop('chooser');
        profile.removeAttribute('data-profile-preview');
        profile.style.removeProperty('--profile-preview');
      }
      shell.removeAttribute('data-live-portrait');
      morph(0);
      stage.follow(practicePose.rect, practicePose.opacity);
    }
  }

  function show(destination = 'chooser', options = {}) {
    const previous = scene.current;
    if (destination === 'practice') {
      destination = 'chooser';
      options = { ...options, reset: true, catalog: Boolean(options.catalog || options.caseId) };
    }
    if (previous === destination && !options.caseId && !options.item && !options.reset) return;
    const arrivedWithSwipe = destination === 'profile' && profilePreview;
    const leavingPortrait = previous === 'profile' ? morphAmount : 0;

    const sourceArtwork = options.sourceArtwork ||
      (previous === 'profile' && !portraitPreview && !stage.isOrbVisible() ? artworkAnchor(previous)?.querySelector('.portrait-model') : null);
    const origin = stage.capture(sourceArtwork);
    arrival.forEach((animation) => animation.cancel());
    arrival = [];
    sectionWheel.cancel();
    returningToPractice = previous === 'reflection' && destination === 'chooser' && Boolean(origin);
    if (destination === 'reflection') animateReflectionDepth(0);
    else if (!returningToPractice) animateReflectionDepth(0, { duration: motionTime('retreat', 610) });
    render(destination, options);
    if (leavingPortrait && destination === 'chooser') morph(leavingPortrait);

    const anchor = artworkAnchor(destination);
    if (destination === 'profile' && options.sourceArtwork) {
      shell.removeAttribute('data-live-portrait');
      morph(0);
      // The result itself slides into its spot in the profile.
      anchor.replaceChildren(options.sourceArtwork);
      stage.show(null, { animate: false });
      stage.moveArtwork(options.sourceArtwork, origin, anchor);
    } else {
      const modeId = destination === 'chooser' ? selectedMode : destination;
      if (destination === 'case' || destination === 'review') artwork.setMode(dialogueArtwork);
      else if (destination === 'signup') artwork.setMode(modes[modeIndex('reflection')]);
      else if (destination === 'profile') artwork.setMode(profileHeatMode);
      else if (modeIndex(modeId) !== -1) artwork.setMode(modes[modeIndex(modeId)]);
      if (returningToPractice) {
        // Keep the stage attached to the same camera flight while the scroll view mounts and resets.
        animateReflectionDepth(0, {
          duration: motionTime('retreat', 660),
          draw(progress) {
            const target = practiceArtworkPose();
            stage.follow(boxBetween(origin.rect, target.rect, progress), origin.opacity + (target.opacity - origin.opacity) * progress);
          },
          done() {
            returningToPractice = false;
            paintModeArtwork(artwork.setMode, practiceWheelPosition);
            followPractice(practiceWheelPosition);
          },
        });
      } else {
        stage.show(anchor, {
          from: origin,
          sourceArtwork: destination === 'profile' || !anchor ? null : sourceArtwork,
          destinationArt: destination === 'profile' ? anchor : null,
          immersion: destination === 'reflection',
          animate: !arrivedWithSwipe && Boolean(previous || sourceArtwork),
        });
      }
      shell.removeAttribute('data-live-portrait');
      morph(destination === 'profile' ? 1 : 0, !arrivedWithSwipe && Boolean(previous));
    }
    if (anchor && previous && !arrivedWithSwipe && !['profile', 'chooser', 'reflection'].includes(destination)) {
      revealView(destination, { delay: destination === 'reflection' ? 135 : 90, duration: 205, stagger: 18, distance: 0, anchor });
    }
  }

  const chooser = mountModeSelection({
    onOpen: (id) => show(id), onSelection: select, paintTabs, tabs,
    paintArtwork(mode, blend) { if (!returningToPractice) artwork.setMode(mode, blend); },
    onPosition: followPractice, onScroll: followPractice,
  });
  const practice = mountHome({ onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    onDive: moveInsideReflection,
    onConversationChange: (inside) => reflectionTab.setAttribute('aria-label', inside ? 'Рефлексия. К приветствию' : 'Рефлексия'),
  });
  shell.addEventListener('pointerdown', () => shell.setAttribute('data-pointer-navigation', ''), { capture: true });
  shell.addEventListener('keydown', () => shell.removeAttribute('data-pointer-navigation'), { capture: true });
  resumeIntro.addEventListener('click', onResumeIntro);
  const signupLayout = new ResizeObserver(() => {
    if (scene.current === 'signup') stage.sync(true);
  });
  signupLayout.observe(byId('signup-art'));
  signupLayout.observe(shell.querySelector('.signup-copy'));
  profile.addEventListener('scroll', () => { if (scene.current === 'profile') stage.sync(); }, { passive: true });
  byId('profile-start-quiz').addEventListener('click', onStartQuiz);
  byId('profile-retake').addEventListener('click', onStartQuiz);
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
    saveIdentity({ ...getIdentity(), name: profileNameInput.value.trim() });
    profilePronouns.textContent = profileForm.elements.pronouns.value;
    profilePronouns.hidden = !profilePronouns.textContent;
    show('profile');
  });
  profileLast.addEventListener('click', () => { if (lastCase) show('practice', { caseId: lastCase.id }); });

  function activateTab(space) {
    if (scene.current === 'chooser') {
      chooser.selectMode(space);
    }
    else if (scene.current === 'reflection' && space === selectedMode) reflection.activateTab();
    else show(space === selectedMode ? 'chooser' : space);
  }

  const sectionWheelVisible = () => scene.current !== 'chooser' && !tabs.hidden && !shell.hidden && !shell.inert;
  const sectionWheel = createCardCarousel({
    stage: tabs,
    gestureSurfaces: [tabs, reflectionScreen],
    nativeTapSelector: '#space-tabs button',
    keyboardTarget: null,
    getCount: () => sectionWheelVisible() ? modes.length : 0,
    getWidth: (surface) => surface === reflectionScreen ? Math.max(220, reflectionScreen.clientWidth * .72) : tabTravelWidth(tabs),
    canStartPointer(event) {
      return event.currentTarget !== reflectionScreen ||
        (!reflectionScreen.hasAttribute('data-composing') && !event.target.closest('button'));
    },
    paint(index, phase) {
      if (!sectionWheelVisible()) return;
      const position = reducedMotion.matches ? index : index + phase;
      paintTabs(position);
      if (reducedMotion.matches) return;
      const anchor = artworkAnchor(scene.current);
      if (!anchor) return;
      const distance = Math.abs(position - modeIndex(selectedMode));
      if (distance === 0) {
        if (sectionPreview && scene.current !== 'profile') paintModeArtwork(artwork.setMode, position);
        sectionPreview = false;
        if (portraitPreview) {
          morph(1);
          stage.show(null, { animate: false });
        }
        clearPortraitPreview();
        return;
      }
      sectionPreview = true;
      if (scene.current === 'profile') {
        portraitPreview = anchor;
        anchor.setAttribute('data-mode-preview', '');
        anchor.style.setProperty('--mode-preview', String(Math.min(1, distance * 2.8)));
        morph(Math.max(0, 1 - distance));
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
    wheel: true,
    lockAxis: true,
    glideDuration: () => motionTime('modes', 560),
    commitDistance: .26,
    multiStep: true,
  });

  tabButtons.forEach((button) => button.addEventListener('click', () => activateTab(button.dataset.space)));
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
    prepareReflection() { reflection.prepare(); },
    reviewInReflection(title) {
      show('reflection');
      reflection.review(title);
    },
    focusProfile,
    layoutArtwork: () => stage.sync(true),
    setIntroProgress(status) {
      resumeIntro.hidden = !status;
      resumeIntro.textContent = status === 'skipped' ? 'Продолжить знакомство' : 'Знакомство с э́мси';
      practice.setIntroLimited(status === 'skipped');
    },
    setPortrait(portrait) {
      artwork.setPortraitMetrics(portrait?.metrics);
      profile.toggleAttribute('data-no-portrait', !portrait);
      byId('profile-scale').hidden = !portrait;
      profileChart.hidden = !portrait;
      byId('profile-metrics').hidden = !portrait;
      profileEmpty.hidden = Boolean(portrait);
      if (!portrait) return;
      profileChart.replaceChildren(makeProfileChart(portrait.metrics));
      renderProfileMetrics(byId('profile-metrics'), portrait.metrics);
      profilePronouns.textContent = portrait.pronouns ?? '';
      profilePronouns.hidden = !profilePronouns.textContent;
    },
    recordCase(item) {
      lastCase = { id: item.id, title: item.title.replace('\n', ' ') };
    },
    clearBackdrop: scene.clearBackdrop,
  };
}
