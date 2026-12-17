import { successRevealDelay } from '../shared/success-wave.js';
import { playSignupWave } from '../features/account/signup-wave.js';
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

const signupSuccess = { id: 'reflection', colors: ['#087a75', '#25dda1', '#c5ffe4', '#18bb81'] };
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
  let profilePronouns = '';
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
  const practiceScreen = byId('mode-selection');
  const practiceStage = byId('mode-stage');
  const signup = byId('signup');
  const signupAnchor = byId('signup-art');
  const panels = [profile, practiceScreen, reflectionScreen];
  let selectedMode = 'practice';
  let lastCaseId;
  let travel;
  let morphAmount = 0;
  let morphFrame = 0;
  let reflectionDepth = 0;
  let reflectionFrame = 0;
  let arrival = [];
  let stopSignupWave;

  function focusProfile() {
    (profileEmpty.hidden ? profile : profileEmptyTitle).focus({ preventScroll: true });
  }

  function revealView(destination, options = {}) {
    const { anchor, ...motion } = options;
    const selectors = {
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

  function render(destination, { focus = true, item, caseId, background, catalog, fromTab }) {
    const from = scene.current;
    if (['case', 'review'].includes(from) && !['case', 'review'].includes(destination)) closeCase();
    if (from === 'chooser') practice.hide();
    if (from === 'reflection') reflection.hide();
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
      select('practice');
      chooser.show(focus, fromTab);
      sectionWheel.reset(modeIndex('practice'));
      practice.show(false, caseId);
      if (catalog) chooser.toShelf(true);
      return;
    }
    if (modeIndex(destination) !== -1) select(destination);
    if (!tabs.hidden) sectionWheel.reset(modeIndex(selectedMode));

    if (destination === 'profile' && focus) focusProfile();
    if (destination === 'signup' && focus) byId('signup-title').focus({ preventScroll: true });
    if (destination === 'profile-edit') {
      profileNameInput.value = getIdentity().name ?? '';
      profileForm.elements.pronouns.value = profilePronouns;
      if (focus) byId('profile-editor-title').focus({ preventScroll: true });
    }
    if (destination === 'reflection') reflection.show(focus);
  }

  function resizeProfileEditor() {
    if (scene.current !== 'profile-edit' && !shell.hasAttribute('data-profile-keyboard')) return;
    const editingName = document.activeElement === profileNameInput || shell.hasAttribute('data-profile-keyboard');
    const keyboard = scene.current === 'profile-edit' && editingName && viewport
      && viewport.scale < 1.1 && innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-profile-keyboard', Boolean(keyboard));
    if (keyboard) shell.style.setProperty('--profile-keyboard-inset', `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`);
    else shell.style.removeProperty('--profile-keyboard-inset');
  }

  function artworkAnchor(name) {
    if (name === 'chooser') return chooser.scrollFraction() > .99 ? practiceAnchor : shell.querySelector('.mode-art');
    if (name === 'reflection') return reflectionDepth === 1 ? reflectionInterior : reflectionAnchor;
    if (name === 'profile') return profileChart.hidden ? profileEmpty.querySelector('.quiz-chart') : profileChart;
    if (name === 'signup') return ['welcome', 'done'].includes(signup.dataset.step) ? signupAnchor : null;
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

  function setReflectionLight(depth) {
    artwork.setDive(depth);
    shell.toggleAttribute('data-reflection-lit', depth >= .76);
  }

  function animateReflectionDepth(to, { duration, draw, done } = {}) {
    cancelAnimationFrame(reflectionFrame);
    const from = reflectionDepth;
    let previousFrame = performance.now();
    let elapsed = 0;
    const ease = cameraProgressCurve();

    function paint(progress) {
      reflectionDepth = from + (to - from) * progress;
      setReflectionLight(reflectionDepth);
      reflectionScreen.style.setProperty('--reflection-depth', String(reflectionDepth));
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
    const opacity = inside ? 1 : Number(getComputedStyle(reflectionAnchor).opacity);
    animateReflectionDepth(inside ? 1 : 0, {
      duration: instant ? 0 : inside ? motionTime('dive', 960) : motionTime('retreat', 640) * Math.max(.45, reflectionDepth),
      draw(progress) {
        if (start) stage.follow(boxBetween(start.rect, anchor.getBoundingClientRect(), progress), start.opacity + (opacity - start.opacity) * progress);
      },
      done() {
        stage.show(anchor, { animate: false });
        complete();
      },
    });
  }

  // A keyboard may resize the conversation while its entrance is in flight.
  const conversationLayout = new ResizeObserver(entries => {
    if (travel || (scene.current !== 'case' && scene.current !== 'reflection')) return;
    for (const entry of entries) stage.sync(false, entry.target);
  });
  conversationLayout.observe(caseAnchor);
  conversationLayout.observe(reflectionInterior);

  function followPractice() {
    if (scene.current !== 'chooser' || travel) return;
    // The first ResizeObserver delivery is a measurement, not a swipe.
    if (stage.isFlying() && chooser.scrollFraction() === 0) return;
    const pose = chooser.artworkPose(boxBetween);
    stage.follow(pose.rect, pose.opacity);
  }

  function landInPractice(previous) {
    const outgoing = byId(previous === 'quiz' ? 'profile-quiz' : 'onboarding');
    const exit = outgoing.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateY(-16px) scale(.91)' },
    ], { duration: motionTime('modes', 320), easing: 'cubic-bezier(.35,0,.45,1)', fill: 'both' });
    exit.onfinish = () => {
      // A tab swipe may already have replaced the outgoing panel.
      if (!outgoing.hidden) scene.clearBackdrop('chooser');
      exit.cancel();
    };
    arrival = [exit, ...revealSpaceElements([
      byId('practice-heading'), resumeIntro, tabs,
    ], { delay: motionTime('modes', 245), stagger: motionTime('modes', 65),
      duration: motionTime('modes', 385), distance: 16 })];
  }

  function show(destination = 'chooser', options = {}) {
    const previous = scene.current;
    if (destination === 'practice') {
      destination = 'chooser';
      options = { ...options, reset: true, catalog: Boolean(options.catalog || options.caseId) };
    }
    if (previous === destination && !options.caseId && !options.item && !options.reset) return;
    const fromTab = options.fromTab && Boolean(travel);
    const landing = destination === 'chooser' && (previous === 'intro' || previous === 'quiz') && !reducedMotion.matches;
    const sourceArtwork = options.sourceArtwork ||
      (!fromTab && previous === 'profile' && !stage.isOrbVisible() ? artworkAnchor(previous)?.querySelector('.portrait-model') : null);
    stopSignupWave?.();
    stopSignupWave = undefined;
    const origin = stage.capture(sourceArtwork);
    arrival.forEach(animation => animation.cancel());
    arrival = [];
    finishTravel(false);
    if (!options.fromTab) sectionWheel.reset(modeIndex(selectedMode));
    animateReflectionDepth(0, { duration: fromTab ? 0 : motionTime('retreat', 610) });
    render(destination, landing ? { ...options, background: previous } : options);
    if (fromTab) {
      if (destination === 'chooser') followPractice();
      else stage.show(destination === 'profile' ? null : artworkAnchor(destination), { animate: false });
      morph(0);
      return;
    }

    const anchor = artworkAnchor(destination);
    if (destination === 'profile' && options.sourceArtwork) {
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
      stage.show(anchor, {
        from: origin,
        sourceArtwork: destination === 'profile' || !anchor ? null : sourceArtwork,
        destinationArt: destination === 'profile' ? anchor : null,
        immersion: destination === 'reflection',
        landing,
        duration: landing ? motionTime('modes', 810) : undefined,
        animate: Boolean(previous || sourceArtwork),
      });
      morph(destination === 'profile' ? 1 : 0, Boolean(previous));
    }
    if (landing) landInPractice(previous);
    if (anchor && previous && !['profile', 'chooser', 'reflection'].includes(destination)) {
      revealView(destination, { delay: 90, duration: 205, stagger: 18, distance: 0, anchor });
    }
  }

  const chooser = mountModeSelection(followPractice);
  const practice = mountHome({ onStartCase: (item) => show('case', { item }) });
  const reflection = mountReflectionChat({
    onDive: moveInsideReflection,
    onConversationChange(inside) {
      artwork.setDialogue(inside);
      reflectionTab.setAttribute('aria-label', inside ? 'Рефлексия. К приветствию' : 'Рефлексия');
    },
  });
  shell.addEventListener('pointerdown', () => shell.setAttribute('data-pointer-navigation', ''), { capture: true });
  shell.addEventListener('keydown', () => shell.removeAttribute('data-pointer-navigation'), { capture: true });
  resumeIntro.addEventListener('click', onResumeIntro);
  // Keep the shared canvas out of the form while the keyboard is resizing.
  new MutationObserver(() => {
    if (scene.current !== 'signup') return;
    const anchor = artworkAnchor('signup');
    if (signup.dataset.step === 'done') {
      // Place the orb at its final centre before the first visible frame.
      // Never interpolate from the previous keyboard-height rectangle.
      stage.show(anchor, { animate: false });
      artwork.setMode(signupSuccess, null, 2480);
      if (reducedMotion.matches) return;
      stopSignupWave = playSignupWave(layer, anchor);
      const delay = layer.querySelector(':scope > canvas') ? successRevealDelay : 180;
      // Let the wave lead. The orb stays fixed as the keyboard retreats.
      arrival = [
        artwork.material.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay, duration: 960, easing: 'cubic-bezier(.19,.64,.37,1)', fill: 'backwards',
        }),
        ...revealSpaceElements([
          byId('signup-title'), signup.querySelector('.signup-copy p'), signup.querySelector('.primary-button'),
        ], { delay: delay + 360, duration: 620, stagger: 180, distance: 16 }),
      ];
      return;
    }
    artwork.setMode(modes[modeIndex('reflection')]);
    if (anchor || stage.isOrbVisible()) stage.show(anchor, { duration: motionTime('modes', 520) });
  }).observe(signup, { attributeFilter: ['data-step'] });
  new ResizeObserver(() => {
    if (scene.current === 'signup' && artworkAnchor('signup')) stage.sync(signup.dataset.step !== 'done');
  }).observe(signupAnchor);
  profile.addEventListener('scroll', () => { if (scene.current === 'profile') stage.sync(); }, { passive: true });
  byId('profile-start-quiz').addEventListener('click', onStartQuiz);
  byId('profile-retake').addEventListener('click', onStartQuiz);
  viewport?.addEventListener('resize', resizeProfileEditor);
  viewport?.addEventListener('scroll', resizeProfileEditor);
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
    profilePronouns = profileForm.elements.pronouns.value;
    show('profile');
  });
  profileLast.addEventListener('click', () => { if (lastCaseId) show('practice', { caseId: lastCaseId }); });

  function activateTab(space) {
    if (space !== selectedMode) sectionWheel.moveTo(modeIndex(space));
    else if (space === 'practice') chooser.toStart();
    else if (space === 'reflection') reflection.activateTab();
    else sectionWheel.moveTo(modeIndex('practice'));
  }

  function finishTravel(clear = true) {
    if (!travel) return;
    for (const panel of [travel.source, travel.destination]) {
      panel.style.removeProperty('opacity');
      panel.style.removeProperty('translate');
    }
    tabs.style.removeProperty('--fade-opacity');
    if (clear) scene.clearBackdrop(scene.current);
    travel = null;
  }

  function tabPose(index) {
    if (modes[index].id === 'practice') return chooser.artworkPose(boxBetween);
    const anchor = artworkAnchor(modes[index].id);
    return { rect: anchor.getBoundingClientRect(), opacity: index === 0 ? 0 : Number(getComputedStyle(anchor).opacity) };
  }

  // The visible panels, tab labels and Color Drop all follow the same gesture.
  // Measure once at the start, including the current scroll position of the shelf.
  function paintTravel(index, phase) {
    const position = Math.min(modes.length - 1, Math.max(0, index + phase));
    paintTabs(position);
    if (reducedMotion.matches) return;
    const offset = Math.max(-1, Math.min(1, position - modeIndex(selectedMode)));
    const amount = Math.abs(offset);
    if (amount === 0 && !travel) return;
    const direction = Math.sign(offset);
    const from = modeIndex(selectedMode);
    if (direction && travel?.direction !== direction) {
      finishTravel();
      const to = from + direction;
      scene.preview(panels[to].dataset.scenePanel);
      if (to === 1) chooser.show(false, true);
      if (to === 2) reflection.show(false);
      const start = stage.capture();
      morph(0);
      travel = {
        source: panels[from], destination: panels[to], direction,
        start: start && from !== 0 ? start : tabPose(from),
        end: tabPose(to), depth: reflectionDepth,
      };
    }
    const { source, destination, start, end, depth } = travel;
    source.style.opacity = String(Math.max(0, 1 - amount * 1.65));
    destination.style.opacity = String(Math.max(0, (amount - .32) / .68));
    source.style.translate = `${-direction * amount * 28}px 0`;
    destination.style.translate = `${direction * (1 - amount) * 28}px 0`;
    const profileWeight = Math.max(0, 1 - position);
    const practiceWeight = 1 - Math.abs(position - 1);
    tabs.style.setProperty('--fade-opacity',
      `calc(var(--profile-opacity) * ${profileWeight} + var(--practice-opacity, 0) * ${practiceWeight})`);
    paintModeArtwork(artwork.setMode, position);
    if (depth) {
      setReflectionLight(depth * (1 - amount));
    }
    stage.follow(boxBetween(start.rect, end.rect, amount), start.opacity + (end.opacity - start.opacity) * amount);
    if (!amount) {
      finishTravel();
      stage.show(from === 0 ? null : artworkAnchor(scene.current), { animate: false });
      if (from === 1) followPractice();
    }
  }

  const sectionWheel = createCardCarousel({
    stage: tabs,
    gestureSurfaces: [tabs, practiceStage, reflectionScreen, profile],
    nativeTapSelector: '#space-tabs button, #mode-open, #mode-resume-intro',
    keyboardTarget: practiceStage,
    getCount: () => modes.length,
    getWidth: surface => surface === tabs ? tabTravelWidth(tabs) : Math.max(220, shell.clientWidth * .72),
    canStartPointer(event) {
      if (tabs.hidden || shell.hidden || shell.inert) return false;
      if (event.currentTarget === practiceStage) return event.target !== resumeIntro;
      return event.currentTarget === tabs || (!event.currentTarget.hasAttribute('data-composing') &&
        !event.target.closest('button, input, textarea, dialog'));
    },
    paint: paintTravel,
    onMovingChange(moving) {
      tabs.classList.toggle('is-turning', moving);
    },
    onSettle(index, changed) {
      if (changed) show(modes[index].id, { fromTab: true });
    },
    wheel: true,
    lockAxis: true,
    glideDuration: () => motionTime('modes', 420),
    commitDistance: .26,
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
    get current() { return scene.current; },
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
      profile.scrollTop = 0;
      profileChart.hidden = !portrait;
      byId('profile-metrics').hidden = !portrait;
      profileEmpty.hidden = Boolean(portrait);
      if (!portrait) return;
      profileChart.replaceChildren(makeProfileChart(portrait.metrics));
      renderProfileMetrics(byId('profile-metrics'), portrait.metrics);
      profilePronouns = portrait.pronouns ?? '';
    },
    recordCase(item) {
      lastCaseId = item.id;
      profileLast.hidden = false;
      byId('profile-last-title').textContent = item.title.replace('\n', ' ');
    },
    clearBackdrop: scene.clearBackdrop,
  };
}
