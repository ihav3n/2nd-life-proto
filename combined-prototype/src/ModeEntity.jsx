import { createRoot } from 'react-dom/client';
import { useSyncExternalStore } from 'react';
import Orb, { rgbToOklab } from './Orb.tsx';
import preset from '../presets/color-drop-2.json';
import { profileAxes } from '../profile-chart.js';
import { inspectDrop, motionTime } from '../preview-tuning.js';
import { modePalettes, practiceMenuAppearance } from './mode-appearance.js';

const silhouettes = {
  profile: [ -32, .90, .82, 49, 51, 66, 34, 61, 64, 36, 39 ],
  practice: [ -16, 1.07, .96, 53, 47, 44, 56, 41, 37, 63, 59 ],
  reflection: [ 12, .94, 1.13, 43, 57, 47, 53, 61, 45, 55, 39 ],
};
const mix = (from, to, progress) => from.map((value, index) => value + (to[index] - value) * progress);

function interpolate(from, to, progress) {
  return {
    palette: mix(from.palette, to.palette, progress),
    colors: mix(from.colors, to.colors, progress),
    silhouette: mix(from.silhouette, to.silhouette, progress),
    practice: from.practice + (to.practice - from.practice) * progress,
  };
}

export const dialogueArtwork = { id: 'practice', colors: modePalettes.dialogue };

function SceneOrb({ model, dialogue, palette, portrait, camera, tuning, appearance }) {
  const state = useSyncExternalStore(model.subscribe, model.getSnapshot, model.getSnapshot);
  return <Orb size="100%" {...preset.settings} {...tuning?.settings} paletteLab={palette} portrait={portrait} camera={camera} appearance={appearance}
    lighting={tuning ? { ...preset.lighting, ...tuning.lighting } : preset.lighting}
    rotation={tuning ? { ...preset.rotation, ...tuning.rotation } : preset.rotation}
    reactions={dialogue ? model : undefined}
    clock={dialogue ? model.now : undefined} paused={dialogue && state.paused} />;
}

export function createModeArtwork(layer, model) {
  const poses = new WeakMap();
  const paletteLab = new Float32Array(12);
  const portrait = { amount: 0, scores: new Float32Array(6), hasData: false };
  const camera = { depth: 0 };
  const appearance = { current: undefined };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const material = document.createElement('span');
  material.className = 'mode-material';
  layer.append(material);
  const root = createRoot(material);
  let dialogue = false;
  let tuning;
  function paintOrb() {
    root.render(<SceneOrb model={model} dialogue={dialogue} palette={paletteLab} portrait={portrait}
      camera={camera} tuning={tuning} appearance={appearance} />);
  }
  paintOrb();
  const publishPresence = () => {
    const state = model.getSnapshot();
    material.dataset.presencePaused = String(state.paused);
    material.dataset.presencePhase = state.phase;
    material.dataset.targetEmotion = state.emotionId;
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
  let lastPractice;
  let lastTuning;

  function pose(mode) {
    const palette = tuning?.palettes[mode === dialogueArtwork ? 'dialogue' : mode.id] ?? mode.colors;
    if (poses.get(mode)?.source !== palette) {
      const colors = palette.map((hex) => {
        const value = Number.parseInt(hex.slice(1), 16);
        return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
      });
      poses.set(mode, {
        source: palette,
        palette: colors.flatMap(rgbToOklab),
        colors: colors.flat(),
        silhouette: silhouettes[mode.id],
        practice: Number(mode.id === 'practice' && mode !== dialogueArtwork),
      });
    }
    return poses.get(mode);
  }

  function applyAppearance(practice) {
    if (practice === lastPractice && tuning === lastTuning) return;
    lastPractice = practice;
    lastTuning = tuning;
    const chroma = tuning?.settings.chroma ?? practiceMenuAppearance.settings.chroma;
    material.style.setProperty('--orb-fallback-saturation', String(1 + (chroma - 1) * practice));
    material.style.setProperty('--orb-fallback-brightness', String(1 + .26 * practice));
    if (!practice) {
      appearance.current = undefined;
      return;
    }
    const blend = (group) => Object.fromEntries(Object.entries(practiceMenuAppearance[group]).map(([key, target]) => {
      const start = preset[group][key];
      return [key, tuning?.[group][key] ?? (start + (target - start) * practice)];
    }));
    appearance.current = {
      settings: blend('settings'),
      lighting: { ...preset.lighting, ...tuning?.lighting, ...blend('lighting') },
      rotation: { ...preset.rotation, ...tuning?.rotation, ...blend('rotation') },
    };
  }

  function paint(value) {
    current = value;
    applyAppearance(value.practice);
    paletteLab.set(value.palette);
    const [angle, x, y, ...radii] = value.silhouette;
    const horizontal = radii.slice(0, 4).map((radius) => radius + '%').join(' ');
    const vertical = radii.slice(4).map((radius) => radius + '%').join(' ');
    const outside = 1 - portrait.amount;
    material.style.setProperty('--orb-shape', `rotate(${angle * outside}deg) scale(${1 + (x - 1) * outside}, ${1 + (y - 1) * outside})`);
    material.style.setProperty('--orb-outline', `${horizontal} / ${vertical}`);
    for (let index = 0; index < 4; index += 1) {
      const color = value.colors.slice(index * 3, index * 3 + 3).map(Math.round);
      material.style.setProperty(`--orb-color-${index + 1}`, `rgb(${color.join(' ')})`);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function setMode(mode, blend) {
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
        const duration = motionTime('modes', 610);
        const tick = (now) => {
          const time = Math.min(1, (now - start) / duration);
          paint(interpolate(from, next, time * time * (3 - 2 * time)));
          frame = time < 1 ? requestAnimationFrame(tick) : 0;
        };
        frame = requestAnimationFrame(tick);
      }
    }
  }

  inspectDrop(settings => {
    const paletteChanged = JSON.stringify(tuning?.palettes ?? {}) !== JSON.stringify(settings.palettes);
    tuning = settings;
    model.setPreviewEmotion(settings.emotion);
    if (paletteChanged && poseRequest) {
      stop();
      const { mode, blend } = poseRequest;
      paint(blend ? interpolate(pose(mode), pose(blend.to), blend.progress) : pose(mode));
    } else if (current) applyAppearance(current.practice);
    paintOrb();
  });

  return {
    material,
    setMode,
    setDive(depth) {
      camera.depth = depth;
      material.style.setProperty('--reflection-depth', String(depth));
    },
    setPortraitMetrics(metrics) {
      portrait.hasData = Boolean(metrics);
      portrait.scores.set(profileAxes.map(([key]) => (metrics?.[key] ?? 0) / 100));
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
