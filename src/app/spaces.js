import { preloadSuccessWave, successRevealDelay } from '../shared/success-wave.js';
import { playSignupWave } from '../features/account/signup-wave.js';
import { getIdentity, saveIdentity } from '../features/account/identity.js';
import { loadPortrait, savePortrait } from '../features/profile/profile-quiz-data.js';
import { mountReview } from '../features/practice/review.js';
import { mountHome } from '../features/practice/home.js';
import { ease } from '../features/onboarding/motion/math.js';
import { createCardCarousel } from '../shared/card-carousel.js';
import { modeIndex, modes, mountModeSelection, paintModeArtwork, tabTravelWidth } from './mode-selection.js';
import { openSheet, closeSheet } from '../shared/BottomSheet.jsx';
import { mountPortrait } from '../features/profile/volume/volume.js';
import { mountReflectionChat } from '../features/reflection/reflection-chat.js';
import { createArtworkStage, revealSpaceElements } from './mode-flight.js';
import { createModeArtwork, dialogueArtwork, reviewArtwork, signupArtwork, signupSuccess } from '../entity/ModeEntity.jsx';
import { createScene } from './scene.js';
import { cameraProgressCurve, motionTime, profileDepth, profileEasing } from '../preview/preview-tuning.js';

const byId = (id) => document.getElementById(id);
const tabYaw = offset => offset * .72;
const tabDepth = angle => Math.cos(angle) - 1;

function tiltTabCopy(panel, offset) {
  const angle = tabYaw(offset);
  panel.style.setProperty('--tab-copy-pose',
    `perspective(var(--tab-perspective)) translateZ(calc(${tabDepth(angle)} * var(--tab-radius))) rotateY(${angle}rad)`);
}

export function mountSpaces({ model, casePanel, openCase, closeCase, onStartQuiz, onResumeIntro }) {
  const shell = byId('space-shell');
  const profile = byId('profile-screen');
  const resumeIntro = byId('mode-resume-intro');
  const reflectionScreen = byId('reflection-screen');
  const scene = createScene(shell);
  const review = mountReview(byId('review'));
  const editor = byId('profile-editor');
  const profileForm = byId('profile-editor-form');
  const profileNameInput = byId('profile-name-input');
  let profilePronouns;
  const profileEditButton = byId('profile-edit-button');
  const profileEmpty = byId('profile-empty');
  const profileEmptyTitle = byId('profile-empty-title');
  const profileChart = byId('profile-chart');
  let profileView;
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
  let travel;
  let queuedTab;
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
      review: ['.review-phrase'],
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
      const angle = tabYaw(offset);
      // The label follows the cylinder's tangent. The hit area stays facing the viewer.
      button.style.setProperty('--tab-x', String(Math.sin(angle)));
      button.style.setProperty('--tab-depth', String(tabDepth(angle)));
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
      button.setAttribute('aria-label', active && scene.current === 'profile' ? `${label}. К практике` : label);
    });
  }

  function syncTabs() {
    tabs.hidden = !['chooser', 'practice', 'profile', 'reflection'].includes(scene.current)
      || (scene.current === 'profile' && profileChart.classList.contains('detail'));
    tabs.inert = tabs.hidden;
  }

  function render(destination, { focus = true, item, background, catalog, fromTab }) {
    const from = scene.current;
    if (['case', 'review'].includes(from) && !['case', 'review'].includes(destination)) closeCase();
    if (from === 'review') review.hide();
    if (from === 'chooser') practice.hide();
    if (from === 'reflection') reflection.hide();
    scene.show(destination, background);
    if (destination === 'review') review.show(item);
    resizeProfileEditor();
    syncTabs();
    artwork.setDialogue(destination === 'case');

    if (destination === 'case') {
      if (item) openCase(item, focus);
      return;
    }
    if (destination === 'chooser') {
      select('practice');
      chooser.show(focus && !catalog, fromTab);
      sectionWheel.reset(modeIndex('practice'));
      if (catalog) chooser.toShelf(true);
      practice.show(focus && catalog);
      return;
    }
    if (modeIndex(destination) !== -1) select(destination);
    if (!tabs.hidden) sectionWheel.reset(modeIndex(selectedMode));

    if (destination === 'profile' && focus) focusProfile();
    if (destination === 'signup' && focus) byId('signup-title').focus({ preventScroll: true });
    if (destination === 'reflection') reflection.show(focus);
  }

  function resizeProfileEditor() {
    if (!editor.open && !shell.hasAttribute('data-profile-keyboard')) return;
    const editingName = document.activeElement === profileNameInput || shell.hasAttribute('data-profile-keyboard');
    const keyboard = editor.open && editingName && viewport
      && viewport.scale < 1.1 && innerHeight - viewport.height > 90;
    shell.toggleAttribute('data-profile-keyboard', Boolean(keyboard));
    if (keyboard) {
      shell.style.setProperty('--profile-keyboard-inset', `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`);
      shell.style.setProperty('--profile-visible-height', `${viewport.height}px`);
    } else {
      shell.style.removeProperty('--profile-keyboard-inset');
      shell.style.removeProperty('--profile-visible-height');
    }
  }

  function artworkAnchor(name) {
    if (name === 'chooser') return chooser.scrollFraction() > .99 ? practiceAnchor : shell.querySelector('.mode-art');
    if (name === 'reflection') return reflectionDepth === 1 ? reflectionInterior : reflectionAnchor;
    if (name === 'signup') return ['welcome', 'done'].includes(signup.dataset.step) ? signupAnchor : null;
    if (name === 'case') return caseAnchor;
    if (name === 'review') return byId('review-art');
    return null;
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

  let reflectionGeometry = 0;
  function moveInsideReflection(inside, complete, instant = false) {
    const anchor = inside ? reflectionInterior : reflectionAnchor;
    const start = stage.capture();
    let target = anchor.getBoundingClientRect();
    let geometry = reflectionGeometry;
    const opacity = inside ? 1 : Number(getComputedStyle(reflectionAnchor).opacity);
    animateReflectionDepth(inside ? 1 : 0, {
      duration: instant ? 0 : inside ? motionTime('dive', 960) : motionTime('retreat', 640) * Math.max(.45, reflectionDepth),
      draw(progress) {
        if (!start) return;
        if (geometry !== reflectionGeometry) {
          target = anchor.getBoundingClientRect();
          geometry = reflectionGeometry;
        }
        stage.follow(boxBetween(start.rect, target, progress), start.opacity + (opacity - start.opacity) * progress);
      },
      done() {
        stage.show(anchor, { animate: false });
        complete();
      },
    });
  }

  // A keyboard may resize the conversation while its entrance is in flight.
  const conversationLayout = new ResizeObserver(entries => {
    if (entries.some(({ target }) => target === reflectionAnchor || target === reflectionInterior)) {
      reflectionGeometry += 1;
    }
    if (travel || (scene.current !== 'case' && scene.current !== 'reflection')) return;
    for (const entry of entries) stage.sync(false, entry.target);
  });
  conversationLayout.observe(caseAnchor);
  conversationLayout.observe(reflectionInterior);
  conversationLayout.observe(reflectionAnchor);

  function followPractice() {
    if (scene.current !== 'chooser' || travel) return;
    // The first ResizeObserver delivery is a measurement, not a swipe.
    if (stage.isFlying() && chooser.scrollFraction() === 0) return;
    artwork.setCatalogProgress(chooser.scrollFraction());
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
    if (destination === 'profile-edit') {
      profileNameInput.value = getIdentity().name ?? '';
      const pronouns = profilePronouns ?? getIdentity().pronouns ?? '';
      // A RadioNodeList may ignore setting its value to the empty choice.
      for (const choice of profileForm.elements.pronouns) choice.checked = choice.value === pronouns;
      openSheet(editor);
      return;
    }
    const previous = scene.current;
    if (!options.fromTab) queuedTab = undefined;
    if (destination === 'practice') {
      destination = 'chooser';
      options = { ...options, reset: true };
    }
    if (previous === destination && !options.item && !options.reset) return;
    const profileSwitch = options.fromTab && (destination === 'profile' || previous === 'profile');
    const fromTab = options.fromTab && Boolean(travel);
    const landing = destination === 'chooser' && (previous === 'intro' || previous === 'quiz') && !reducedMotion.matches;
    const sourceArtwork = options.sourceArtwork;
    stopSignupWave?.();
    stopSignupWave = undefined;
    const origin = stage.capture(sourceArtwork);
    arrival.forEach(animation => animation.cancel());
    arrival = [];
    finishTravel(false);
    if (!options.fromTab) sectionWheel.reset(modeIndex(selectedMode));
    animateReflectionDepth(0, { duration: fromTab ? 0 : motionTime('retreat', 610) });
    render(destination, landing ? { ...options, background: previous } : options);
    if (profileSwitch) {
      // The profile owns its own artwork. Switch panels with no shared flight.
      if (destination === 'chooser') {
        paintModeArtwork(artwork.setMode, modeIndex('practice'));
        followPractice();
      } else {
        stage.show(null, { animate: false });
      }
      return;
    }
    if (fromTab) {
      if (destination === 'chooser') followPractice();
      else stage.show(artworkAnchor(destination), { animate: false });
      return;
    }

    const anchor = artworkAnchor(destination);
    const modeId = destination === 'chooser' ? selectedMode : destination;
    if (destination === 'case') artwork.setMode(dialogueArtwork);
    else if (destination === 'review') artwork.setMode(reviewArtwork);
    else if (destination === 'signup') {
      preloadSuccessWave();
      artwork.setMode(signup.dataset.step === 'done' ? signupSuccess : signupArtwork);
    }
    else if (modeIndex(modeId) !== -1) artwork.setMode(modes[modeIndex(modeId)]);
    stage.show(anchor, {
      from: origin,
      sourceArtwork: destination === 'profile' || !anchor ? null : sourceArtwork,
      immersion: destination === 'reflection',
      landing,
      duration: landing ? motionTime('modes', 810) : undefined,
      animate: Boolean(previous || sourceArtwork),
    });
    if (landing) landInPractice(previous);
    if (destination === 'review') {
      revealView(destination, { delay: previous ? motionTime('modes', 180) : 0, duration: 340, distance: 6, anchor });
    } else if (anchor && previous && !['profile', 'chooser', 'reflection'].includes(destination)) {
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
    artwork.setMode(signupArtwork);
    if (anchor || stage.isOrbVisible()) stage.show(anchor, { duration: motionTime('modes', 520) });
  }).observe(signup, { attributeFilter: ['data-step'] });
  new ResizeObserver(() => {
    if (scene.current === 'signup' && artworkAnchor('signup')) stage.sync(signup.dataset.step !== 'done');
  }).observe(signupAnchor);
  // Either the complete profile or the small-screen invitation can scroll.
  profile.addEventListener('scroll', () => {
    if (scene.current === 'profile' && !travel) stage.sync();
  }, { passive: true, capture: true });
  byId('profile-start-quiz').addEventListener('click', onStartQuiz);
  byId('profile-retake').addEventListener('click', () => closeSheet(editor, onStartQuiz));
  viewport?.addEventListener('resize', resizeProfileEditor);
  viewport?.addEventListener('scroll', resizeProfileEditor);
  profileNameInput.addEventListener('focus', resizeProfileEditor);
  profileNameInput.addEventListener('blur', resizeProfileEditor);
  profileEditButton.addEventListener('click', () => {
    profileEditButton.focus({ preventScroll: true });
    show('profile-edit');
  });
  // Native metric scrolling owns the trackpad while the mode tabs are hidden.
  profile.addEventListener('wheel', event => {
    if (tabs.hidden) event.stopImmediatePropagation();
  }, { passive: true });
  editor.addEventListener('close', resizeProfileEditor);
  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!profileNameInput.value.trim()) {
      profileNameInput.value = '';
      profileNameInput.reportValidity();
      return;
    }
    const pronouns = profileForm.elements.pronouns.value;
    const portrait = loadPortrait();
    profilePronouns = portrait || profileView ? pronouns : undefined;
    if (portrait) savePortrait({ ...portrait, pronouns });
    // Before the first quiz there is no saved portrait to hold this choice.
    saveIdentity({ ...getIdentity(), name: profileNameInput.value.trim(), pronouns: portrait ? undefined : pronouns });
    closeSheet(editor);
  });

  function activateTab(space) {
    queuedTab = undefined;
    if (space !== selectedMode) {
      const current = modeIndex(selectedMode);
      const target = modeIndex(space);
      // A far tab can become tappable before the first leg settles.
      // Complete the adjacent leg so its layout and artwork stay in sync.
      if (Math.abs(target - current) > 1) {
        queuedTab = space;
        sectionWheel.moveTo(modeIndex('practice'));
      } else {
        sectionWheel.moveTo(target);
      }
    } else if (space === 'profile') sectionWheel.moveTo(modeIndex('practice'));
    else if (space === 'practice') chooser.toStart();
    else if (space === 'reflection') reflection.activateTab();
  }

  function finishTravel(clear = true) {
    if (!travel) return;
    for (const panel of [travel.source, travel.destination]) {
      panel.style.removeProperty('opacity');
      panel.style.removeProperty('translate');
      panel.style.removeProperty('--tab-copy-pose');
    }
    if (travel.map) {
      travel.map.style.removeProperty('transform');
      practiceScreen.style.removeProperty('scale');
      profile.removeAttribute('data-forming');
      profile.style.removeProperty('--profile-chrome');
      profileView?.setFormation(1, 1, true);
    }
    tabs.style.removeProperty('--fade-opacity');
    if (clear) scene.clearBackdrop(scene.current);
    travel = null;
  }

  function tabPose(index) {
    if (modes[index].id === 'practice') return chooser.artworkPose(boxBetween);
    const anchor = artworkAnchor(modes[index].id);
    return { rect: anchor.getBoundingClientRect(), opacity: Number(getComputedStyle(anchor).opacity) };
  }

  // Use one camera position in both directions, including a mid-swipe reversal.
  function paintProfileTravel(profileWeight) {
    const { map, width, height, practice, detail } = travel;
    const depth = profileDepth() / 2;
    // First pull back from the selected peak. Keep the canvas edge outside
    // the viewport until the relief fits, even when reversing a swipe.
    const departure = 1 - profileWeight;
    const away = detail ? ease(.28, 1, departure) : departure;
    const progress = 1 - away;
    const mapArc = Math.sin(away * Math.PI / 2);
    const dropArc = Math.sin(progress * Math.PI / 2);
    const rise = Math.min(height * .125, width * .28) * depth;
    const orbit = width * .32;

    // Clear the reading plane before the other set of labels comes forward.
    const chrome = detail ? 1 - ease(0, .45, departure) : ease(.6, .98, progress);
    practiceScreen.style.opacity = String(1 - ease(0, .41 - .1 * travel.shelf, progress));
    practiceScreen.style.translate = `${width * .24 * progress}px 0`;
    practiceScreen.style.scale = String(1 - .38 * depth * progress);
    profile.style.setProperty('--profile-chrome', chrome);
    profile.style.opacity = String(ease(.16, .63, progress));
    profileView?.setFormation(1 - depth * away, chrome, true);

    map.style.transform = `translate3d(${-orbit * mapArc}px, ${rise * mapArc}px, 0)
      perspective(900px) translateZ(${-1130 * depth * away}px) rotateY(${-30 * depth * away}deg)`;

    // The compact drop above the catalog joins the same arc as the home drop.
    const unfold = ease(.16, .61, progress);
    const rect = boxBetween(practice.rect, travel.hero, unfold);
    const lift = rise * dropArc * (1 - travel.shelf * (1 - unfold));
    const scale = 1 / (1 + depth * progress);
    stage.follow({
      left: rect.left + rect.width * (1 - scale) / 2 + orbit * dropArc,
      top: rect.top + rect.height * (1 - scale) / 2 - lift,
      width: rect.width * scale,
      height: rect.height * scale,
    }, practice.opacity * (1 - ease(.27, 1, progress)), 30 * depth * progress);
  }

  // The visible panels, tab labels and Color Drop all follow the same gesture.
  // Measure once at the start, including the current scroll position of the shelf.
  function paintTravel(index, phase) {
    const position = Math.min(modes.length - 1, Math.max(0, index + phase));
    paintTabs(position);
    if (reducedMotion.matches) {
      if (travel) {
        finishTravel();
        stage.show(artworkAnchor(scene.current), { animate: false });
        if (selectedMode === 'practice') followPractice();
      }
      return;
    }
    const offset = Math.max(-1, Math.min(1, position - modeIndex(selectedMode)));
    const amount = Math.abs(offset);
    if (amount === 0 && !travel) return;
    const direction = Math.sign(offset);
    const from = modeIndex(selectedMode);
    if (direction && travel?.direction !== direction) {
      // A reversed swipe can cross zero between two pointer events. Reuse
      // the original practice pose instead of capturing the departing drop.
      const origin = travel?.practice ?? travel?.start ?? stage.capture();
      finishTravel();
      const to = from + direction;
      scene.preview(panels[to].dataset.scenePanel);
      if (to === 1) chooser.show(false, true);
      if (to === 2) reflection.show(false);
      if (from === 0 || to === 0) {
        const map = profileChart.hidden ? profileEmpty.querySelector('.quiz-chart') : profileChart.querySelector('.volume-scene');
        profile.setAttribute('data-forming', '');
        travel = {
          source: panels[from], destination: panels[to], direction, map,
          detail: profileChart.classList.contains('detail'),
          practice: from === 1 && origin ? origin : tabPose(1),
          hero: chooser.heroRect, shelf: chooser.scrollFraction(),
          width: shell.clientWidth, height: shell.clientHeight,
        };
      } else {
        travel = {
          source: panels[from], destination: panels[to], direction,
          start: origin ?? tabPose(from), end: tabPose(to), depth: reflectionDepth,
        };
      }
    }
    const { source, destination, start, end, depth, map } = travel;
    const practiceWeight = 1 - Math.abs(position - 1);
    const profileWeight = Math.max(0, 1 - position);
    tabs.style.setProperty('--fade-opacity',
      `calc(var(--profile-opacity) * ${profileWeight} + var(--practice-opacity, 0) * ${practiceWeight})`);
    paintModeArtwork(artwork.setMode, Math.max(modeIndex('practice'), position));
    tiltTabCopy(source, -offset);
    tiltTabCopy(destination, direction - offset);
    if (map) {
      paintProfileTravel(profileWeight);
    } else {
      source.style.opacity = String(Math.max(0, 1 - amount * 1.65));
      destination.style.opacity = String(Math.max(0, (amount - .32) / .68));
      source.style.translate = `${-direction * amount * 28}px 0`;
      destination.style.translate = `${direction * (1 - amount) * 28}px 0`;
      if (depth) setReflectionLight(depth * (1 - amount));
      stage.follow(boxBetween(start.rect, end.rect, amount), start.opacity + (end.opacity - start.opacity) * amount);
    }
    if (!amount) {
      finishTravel();
      stage.show(artworkAnchor(scene.current), { animate: false });
      if (from === 1) followPractice();
    }
  }

  function movesProfileDetail(from, to) {
    return (from === 0 || to === 0) && profileChart.classList.contains('detail');
  }

  const sectionWheel = createCardCarousel({
    stage: tabs,
    gestureSurfaces: [tabs, practiceStage, reflectionScreen, profile],
    nativeTapSelector: '#space-tabs button, #mode-open, #mode-resume-intro',
    keyboardTarget: practiceStage,
    getCount: () => modes.length,
    getWidth: surface => surface === tabs ? tabTravelWidth(tabs) : Math.max(220, shell.clientWidth * .72),
    canStartPointer(event) {
      if (tabs.hidden || shell.hidden || shell.inert || event.target.closest('.volume-scene')) return false;
      if (event.currentTarget === practiceStage) return event.target !== resumeIntro;
      return event.currentTarget === tabs || (!event.currentTarget.hasAttribute('data-composing') &&
        !event.target.closest('button, input, textarea, dialog'));
    },
    onInput(source) {
      if (source !== 'programmatic') queuedTab = undefined;
    },
    paint: paintTravel,
    onMovingChange(moving) {
      tabs.classList.toggle('is-turning', moving);
    },
    onSettle(index, changed) {
      if (!changed) return;
      const next = queuedTab;
      queuedTab = undefined;
      show(modes[index].id, { fromTab: true });
      if (next) activateTab(next);
    },
    wheel: true,
    lockAxis: true,
    glideEasing(from, to, phase) {
      // On release let the carousel carry the gesture's velocity into the glide.
      if (phase && (from === 0 || to === 0)) return undefined;
      if (movesProfileDetail(from, to)) return profileEasing([.25, .15, .68, .94]);
      return to === modeIndex('practice') || from === 0 || to === 0 ? profileEasing() : undefined;
    },
    glideDuration(from, to) {
      if (movesProfileDetail(from, to)) return motionTime('modes', 980);
      return motionTime('modes', from === 0 || to === 0 ? 700 : 420);
    },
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
      resumeIntro.querySelector('[data-resume]').hidden = status !== 'skipped';
      resumeIntro.querySelector('[data-replay]').hidden = status === 'skipped';
      practice.setIntroLimited(status === 'skipped');
    },
    setPortrait(saved) {
      const portrait = saved?.skipped ? null : saved;
      profile.toggleAttribute('data-no-portrait', !portrait);
      byId('profile-retake-label').textContent = portrait ? 'Пройти тест заново' : 'Начать тест';
      profile.scrollTop = 0;
      profileChart.hidden = !portrait;
      profileEmpty.hidden = Boolean(portrait);
      profileView?.destroy();
      profileView = undefined;
      profilePronouns = saved?.pronouns;
      if (!portrait) return;
      profileView = mountPortrait(profileChart, portrait.metrics, {
        previousMetrics: portrait.previousMetrics,
        onDetailChange: syncTabs,
      });
    },
    clearBackdrop: scene.clearBackdrop,
  };
}
