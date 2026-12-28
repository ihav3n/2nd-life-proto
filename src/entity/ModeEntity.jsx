import { emotionCatalog } from './emotion-map.js';
import { deriveFeelingAppearance } from './emotion-appearance.js';
import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { animateReviewFallback, createReviewColors } from './review-colors.js';
import Orb, { rgbToOklab } from './Orb.tsx';
import preset from './presets/color-drop-2.json';
import { createPortraitField } from './portrait-field.js';
import { inspectDrop, motionTime } from '../preview/preview-tuning.js';
import { softContour } from '../shared/study-routes.js';
import { modeAppearance, modePalettes } from './mode-appearance.js';
import { dropPalettes, paletteFor, rgbChannels, shaderPalette } from './drop-palettes.js';

// Approximate the opening card's light when WebGL is unavailable.
const opalFallback = [[135, 164, 222], [199, 183, 251], [255, 242, 240], [142, 175, 229]];
const dropShape = [ -16, 1.07, .96, 53, 47, 44, 56, 41, 37, 63, 59 ];
const silhouettes = {
  profile: [ -32, .90, .82, 49, 51, 66, 34, 61, 64, 36, 39 ],
  practice: dropShape,
  reflection: dropShape,
};
const mix = (from, to, progress) => from.map((value, index) => value + (to[index] - value) * progress);

function interpolateGroup(from, to, progress) {
  return Object.fromEntries(Object.entries(from).map(([key, start]) => {
    const end = to[key];
    return [key, typeof start === 'number' ? start + (end - start) * progress : (progress < .5 ? start : end)];
  }));
}

function interpolate(from, to, progress) {
  if (from === to || progress === 0) return from;
  if (progress === 1) return to;
  return {
    palette: mix(from.palette, to.palette, progress),
    colors: mix(from.colors, to.colors, progress),
    silhouette: mix(from.silhouette, to.silhouette, progress),
    fallback: mix(from.fallback, to.fallback, progress),
    appearance: {
      settings: interpolateGroup(from.appearance.settings, to.appearance.settings, progress),
      lighting: interpolateGroup(from.appearance.lighting, to.appearance.lighting, progress),
      rotation: interpolateGroup(from.appearance.rotation, to.appearance.rotation, progress),
    },
  };
}

const catalog = { id: 'practice', paletteKey: 'cases', colors: modePalettes.practice };
export const dialogueArtwork = { id: 'practice', paletteKey: 'dialogue', colors: modePalettes.dialogue };
export const reviewArtwork = { id: 'practice', paletteKey: 'review', colors: modePalettes.dialogue };
export const signupArtwork = { id: 'reflection', paletteKey: 'signup', colors: dropPalettes.signup };
export const signupSuccess = { id: 'reflection', paletteKey: 'success', colors: dropPalettes.success };

function SceneOrb({ model, dialogue, material, palette, portrait, camera, appearance, invalidate }) {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot, model.getSnapshot);
  const reviewing = state.phase === 'review' && !dialogue;
  const reviewColors = useMemo(() => reviewing ? createReviewColors() : undefined, [reviewing]);
  useEffect(() => {
    if (reviewing) return animateReviewFallback(material);
  }, [reviewing, material]);
  return <Orb size="100%" {...preset.settings} paletteLab={palette} portrait={portrait} camera={camera} appearance={appearance}
    lighting={preset.lighting} rotation={preset.rotation} invalidate={invalidate}
    reactions={dialogue ? model : reviewColors}
    clock={dialogue ? model.now : undefined} paused={dialogue && state.paused} />;
}

export function createModeArtwork(layer, model) {
  let poses = new WeakMap();
  const paletteLab = new Float32Array(12);
  const portrait = { amount: 0, field: null };
  const camera = { depth: 0 };
  const appearance = { current: undefined };
  const invalidate = { current: null };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const material = document.createElement('span');
  material.className = 'mode-material';
  layer.append(material);
  const root = createRoot(material);
  let dialogue = false;
  let tuning;
  function paintOrb() {
    root.render(<SceneOrb model={model} dialogue={dialogue} material={material} palette={paletteLab} portrait={portrait}
      camera={camera} appearance={appearance} invalidate={invalidate} />);
  }
  paintOrb();
  function paintFallbackEmotion(id) {
    if (material.querySelector('canvas')) return;
    const emotion = emotionCatalog.find(item => item.id === id);
    if (!emotion || id === 'Neutral') {
      material.style.removeProperty('--speaker-tint');
      return;
    }
    const { low, high, shape } = deriveFeelingAppearance(emotion.core, emotion.extra, emotion.nuance);
    const [calm, curiosity, , guard] = emotion.core;
    const [play, trust, fear, , overload, , focus] = emotion.extra;
    const a = shape[3] ? (low[0] + high[0]) / 2 : -.07*calm - .1*curiosity + .11*guard + .13*play + .12*trust - .09*focus;
    const b = shape[3] ? (low[1] + high[1]) / 2 : .035*calm - .1*curiosity - .09*guard - .1*play + .12*trust - .09*fear - .07*overload;
    material.style.setProperty('--speaker-tint', `oklab(72% ${a} ${b} / .76)`);
  }

  const publishPresence = () => {
    const state = model.getSnapshot();
    material.dataset.presencePaused = String(state.paused);
    material.dataset.presencePhase = state.phase;
    material.dataset.targetEmotion = state.emotionId;
    paintFallbackEmotion(tuning?.emotion || state.emotionId);
    material.dataset.emotion = model.getEmotion();
  };
  model.subscribe(publishPresence);
  model.observeFrames(({ frame, time, emotion }) => {
    material.dataset.frame = String(frame);
    material.dataset.clock = time.toFixed(1);
    material.dataset.emotion = emotion;
  });
  let current;
  let target;
  let frame = 0;
  let poseRequest;
  let catalogProgress = 0;
  let separateCatalog = false;
  function pose(mode) {
    const start = basePose(mode);
    if (!separateCatalog || mode.id !== 'practice' || mode.paletteKey || !catalogProgress) return start;
    return interpolate(start, basePose(catalog), catalogProgress);
  }

  function basePose(mode) {
    if (!poses.has(mode)) {
      const key = mode.paletteKey ?? mode.id;
      const original = key === 'practice' && tuning?.originalPractice;
      const custom = original ? undefined : tuning?.palettes[key];
      const palette = custom ?? mode.colors;
      const defaults = modeAppearance(mode === reviewArtwork ? 'review' : mode.id, original);
      const edited = original ? undefined : tuning?.appearances[key];
      const settings = {
        surfaceFocus: 0, opal: 0, paletteTint: 0, customPalette: custom ? 1 : 0, haloDensity: 100, haloBlur: 100, highlightBrightness: 100,
        ...preset.settings, ...defaults?.settings, ...edited?.settings,
      };
      const colors = palette.map(rgbChannels);
      const practice = mode.id === 'practice';
      const baseChroma = defaults?.settings.chroma ?? preset.settings.chroma;
      const fallback = softContour
        ? (practice ? [settings.chroma, 1.26] : [settings.chroma / baseChroma, 1])
        : (settings.opal ? [Math.min(1.6, settings.chroma / .07), 1.04] : [settings.chroma / preset.settings.chroma, 1]);
      poses.set(mode, {
        palette: colors.flatMap(rgbToOklab),
        colors: !softContour && practice && !custom ? mix(opalFallback.flat(), colors.flat(), .08) : colors.flat(),
        silhouette: silhouettes[mode.id],
        fallback,
        appearance: {
          settings,
          lighting: { ...preset.lighting, ...defaults?.lighting, ...edited?.lighting },
          rotation: { ...preset.rotation, ...defaults?.rotation, ...edited?.rotation },
        },
      });
    }
    return poses.get(mode);
  }

  function paintShape([angle, x, y]) {
    const outside = (1 - portrait.amount) * (1 - camera.depth);
    material.style.setProperty('--orb-shape', `rotate(${angle * outside}deg) scale(${1 + (x - 1) * outside}, ${1 + (y - 1) * outside})`);
  }

  function paint(value) {
    current = value;
    appearance.current = value.appearance;
    material.style.setProperty('--orb-fallback-saturation', String(value.fallback[0]));
    material.style.setProperty('--orb-fallback-brightness', String(value.fallback[1]));
    material.style.setProperty('--orb-fallback-focus', String(value.appearance.settings.surfaceFocus));
    paletteLab.set(value.palette);
    paintShape(value.silhouette);
    const radii = value.silhouette.slice(3);
    const horizontal = radii.slice(0, 4).map((radius) => radius + '%').join(' ');
    const vertical = radii.slice(4).map((radius) => radius + '%').join(' ');
    material.style.setProperty('--orb-outline', `${horizontal} / ${vertical}`);
    for (let index = 0; index < 4; index += 1) {
      const color = value.colors.slice(index * 3, index * 3 + 3).map(Math.round);
      material.style.setProperty(`--orb-color-${index + 1}`, `rgb(${color.join(' ')})`);
    }
    invalidate.current?.();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function setMode(mode, blend, transitionMs = 610) {
    poseRequest = { mode, blend };
    if (blend) {
      stop();
      const { to, progress } = blend;
      target = progress === 0 ? mode : progress === 1 ? to : null;
      material.dataset.mode = (progress < .5 ? mode : to).id;
      paint(interpolate(pose(mode), pose(to), progress));
    } else if (target !== mode) {
      stop();
      material.dataset.mode = mode.id;
      target = mode;
      const next = pose(mode);
      if (!current || reduceMotion.matches) {
        paint(next);
      } else {
        const from = current;
        const start = performance.now();
        const duration = motionTime('modes', transitionMs);
        const tick = (now) => {
          const time = Math.min(1, (now - start) / duration);
          paint(interpolate(from, next, time * time * (3 - 2 * time)));
          frame = time < 1 ? requestAnimationFrame(tick) : 0;
        };
        frame = requestAnimationFrame(tick);
      }
    }
  }

  function refreshPose() {
    if (!poseRequest) return;
    stop();
    const { mode, blend } = poseRequest;
    paint(blend ? interpolate(pose(mode), pose(blend.to), blend.progress) : pose(mode));
  }

  inspectDrop(settings => {
    tuning = settings;
    separateCatalog = settings.originalPractice || ['practice', 'cases'].some(key =>
      settings.palettes[key] || Object.values(settings.appearances[key]).some(group => Object.keys(group).length));
    const sky = paletteFor('interior', settings.palettes);
    camera.sky = shaderPalette(sky);
    sky.forEach((value, i) => layer.parentElement.style.setProperty('--sky-' + i, value));
    model.setPreviewEmotion(settings.emotion);
    if (dialogue) publishPresence();
    poses = new WeakMap();
    refreshPose();
    if (dialogue && model.getSnapshot().paused) paintOrb();
  });

  return {
    material,
    setMode,
    setCatalogProgress(progress) {
      if (!tuning || progress === catalogProgress) return;
      catalogProgress = progress;
      if (separateCatalog) refreshPose();
    },
    setDive(depth) {
      camera.depth = depth;
      if (current) paintShape(current.silhouette);
      material.style.setProperty('--reflection-depth', String(depth));
      invalidate.current?.();
    },
    setPortraitField(points, ramp) {
      portrait.field = { ...createPortraitField(points), ramp };
      invalidate.current?.();
    },
    morphPortrait(amount) {
      if (portrait.amount === amount) return;
      portrait.amount = amount;
      material.style.setProperty('--portrait-morph', String(amount));
      material.dataset.portraitPlane = String(amount);
      if (current) paint(current);
    },
    setDialogue(active) {
      if (dialogue === active) return;
      dialogue = active;
      material.classList.toggle('dialogue-entity', active);
      if (active) publishPresence();
      paintOrb();
    },
  };
}
