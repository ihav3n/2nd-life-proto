import { dropPalettes } from '../entity/drop-palettes.js';
import { dropScenes } from './drop-scenes.js';
import { cubicBezier } from '../shared/cubic-bezier.js';
import { isTestFrame, storagePrefix } from './preview-environment.js';
import preset from '../entity/presets/color-drop-2.json';
import { emotionCatalog } from '../entity/emotion-map.js';
import { lightEffectPresets, lightingControls } from '../entity/light-effects.js';

const storageKey = storagePrefix + 'emsi-stand-tuning';
const changeEvent = 'emsi:stand-tuning';
const preview = isTestFrame();

export const dropControls = [
  { key: 'blobScale', label: 'Масштаб узора', min: .8, max: 4, step: .05 },
  { key: 'duration', label: 'Длина цикла', min: 5, max: 36, step: 1, unit: ' с' },
  { key: 'flow', label: 'Текучесть', min: 0, max: 1, step: .01 },
  { key: 'turbulence', label: 'Мраморность', min: 0, max: 1, step: .01 },
  { key: 'wobble', label: 'Деформация', min: 0, max: 8, step: .1 },
  { key: 'softness', label: 'Мягкость края', min: 0, max: .35, step: .01 },
  { key: 'chroma', label: 'Насыщенность', min: 0, max: 2, step: .01 },
  { key: 'refraction', label: 'Преломление', min: 0, max: .85, step: .01 },
  { key: 'glow', label: 'Свечение', min: 0, max: .8, step: .01 },
].map(field => ({ ...field, default: preset.settings[field.key] }));

export const highlightControls = [
  { key: 'haloDensity', label: 'Плотность свечения' },
  { key: 'haloBlur', label: 'Размытие свечения' },
  { key: 'highlightBrightness', label: 'Яркость бликов' },
].map(field => ({ ...field, min: 0, max: 200, step: 1, default: 100, unit: '%' }));

const materialControls = [...dropControls, ...highlightControls];

export const standLightControls = lightingControls.filter(field => field.id !== 'rotation')
  .map(({ id, ...field }) => ({ ...field, key: id, default: preset.lighting[id] }));

export const guideControls = [
  { key: 'length', label: 'Длина линий', min: 0, max: 180, step: 1, default: 100, unit: '%' },
  { key: 'angle', label: 'Угол от вертикали', min: -45, max: 45, step: 1, default: 20, unit: '°', automatic: true },
];

export const motionControls = [
  { key: 'modes', label: 'Смена режима', default: 520 },
  { key: 'catalog', label: 'Длительность перехода', default: 440 },
  { key: 'cases', label: 'Листание кейсов', default: 500 },
  { key: 'dive', label: 'Погружение', default: 960 },
  { key: 'retreat', label: 'Возврат из капли', default: 640 },
  { key: 'send', label: 'Полёт реплики', default: 560 },
  { key: 'intro', label: 'Листание онбординга', default: 440 },
  { key: 'fade', label: 'Затухание', default: 190 },
].map(field => ({ ...field, min: 80, max: 1800, step: 10, unit: ' мс' }));

export const catalogDuration = motionControls.find(field => field.key === 'catalog');
export const defaultCatalogCurve = [1 / 3, 0, 2 / 3, 1];
export const defaultProfileCurve = [.60, 0, .20, 1];

export const profilePerspective = {
  key: 'perspective', label: 'Перспектива', min: 0, max: 200, step: 1, default: 200, unit: '%',
};

export const standReplays = [
  { id: 'to-catalog', label: 'Практика → Каталог', scene: 'home' },
  { id: 'from-catalog', label: 'Каталог → Практика', scene: 'cases' },
  { id: 'to-profile', label: 'Практика → Профиль', scene: 'home' },
  { id: 'to-practice', label: 'Профиль → Практика', scene: 'portrait' },
  { id: 'modes', label: 'Практика → Рефлексия', scene: 'home' },
  { id: 'cases', label: 'Следующая карточка кейса', scene: 'cases' },
  { id: 'dive', label: 'Погружение в каплю', scene: 'reflection' },
  { id: 'retreat', label: 'Возврат к приветствию', scene: 'reflection' },
  { id: 'send', label: 'Отправка реплики в практике', scene: 'dialogue' },
  { id: 'intro', label: 'Следующая карточка онбординга', scene: 'intro' },
];

const dropTargets = dropScenes.filter(scene => scene.material).map(scene => scene.id);
const hexColor = /^#[0-9a-f]{6}$/i;
const speeds = [.25, .5, .75, 1, 1.5, 2];
const curves = {
  soft: 'cubic-bezier(.42, 0, .22, 1)',
  brisk: 'cubic-bezier(.16, .86, .32, 1)',
};

function numericOverrides(source, fields) {
  return Object.fromEntries(fields.flatMap(({ key, min, max }) => {
    const value = source?.[key];
    return Number.isFinite(value) ? [[key, Math.min(max, Math.max(min, value))]] : [];
  }));
}

function normalizeDropAppearance(source) {
  const style = source?.lighting?.style;
  const lighting = numericOverrides(source?.lighting, standLightControls);
  if (lightEffectPresets.some(entry => entry.id === style)) lighting.style = style;
  const rotation = numericOverrides(source?.rotation, [{ key: 'speed', min: 0, max: 60 }]);
  if (typeof source?.rotation?.enabled === 'boolean') rotation.enabled = source.rotation.enabled;
  return { settings: numericOverrides(source?.settings, materialControls), lighting, rotation };
}

function normalizeCurve(points) {
  return Array.isArray(points) && points.length === 4 && points.every(Number.isFinite)
    ? points.map(value => Math.min(1, Math.max(0, value))) : null;
}

export function normalizeStandSettings(input) {
  const palettes = {};
  const appearances = {};
  for (const key of Object.keys(dropPalettes)) {
    const colors = input?.drop?.palettes?.[key];
    if (Array.isArray(colors) && colors.length === 4 && colors.every(color => typeof color === 'string' && hexColor.test(color))) {
      palettes[key] = colors;
    }
  }
  for (const key of dropTargets) {
    // Keep legacy shared adjustments on the original Practice preview.
    const source = input?.drop?.appearances?.[key] ?? (key === 'practice' ? input?.drop : undefined);
    appearances[key] = normalizeDropAppearance(source);
  }
  return {
    drop: {
      originalPractice: input?.drop?.originalPractice === true,
      palettes,
      appearances,
      emotion: emotionCatalog.some(entry => entry.id === input?.drop?.emotion) ? input.drop.emotion : '',
    },
    guides: numericOverrides(input?.guides, guideControls),
    motion: {
      profileCurve: normalizeCurve(input?.motion?.profileCurve),
      catalogCurve: normalizeCurve(input?.motion?.catalogCurve),
      ...numericOverrides(input?.motion, [profilePerspective]),
      durations: numericOverrides(input?.motion?.durations, motionControls),
      speed: speeds.includes(input?.motion?.speed) ? input.motion.speed : 1,
      curve: Object.hasOwn(curves, input?.motion?.curve) ? input.motion.curve : '',
    },
  };
}

export function readStandSettings() {
  try { return normalizeStandSettings(JSON.parse(sessionStorage.getItem(storageKey))); }
  catch { return normalizeStandSettings(); }
}

export function writeStandSettings(value, frame) {
  const settings = normalizeStandSettings(value);
  try { sessionStorage.setItem(storageKey, JSON.stringify(settings)); } catch {}
  if (frame.contentDocument) frame.contentWindow.dispatchEvent(new CustomEvent(changeEvent, { detail: settings }));
}

let active = preview ? readStandSettings() : normalizeStandSettings();
const listeners = new Set();
const durations = new Map(motionControls.map(field => [field.key, field.default]));

// Mode animations have individual lengths relative to the original 490 ms baseline.
const referenceTimes = new Map(durations).set('modes', 490);

export function motionTime(key, fallback = referenceTimes.get(key)) {
  const duration = active.motion.durations[key] ?? durations.get(key);
  return fallback * (duration / referenceTimes.get(key)) / active.motion.speed;
}

export function profileDepth() {
  return (active.motion.perspective ?? profilePerspective.default) / 100;
}

export function profileEasing(fallback = defaultProfileCurve) {
  return cubicBezier(...(active.motion.profileCurve ?? fallback));
}

export function catalogEasing() {
  const points = active.motion.catalogCurve;
  return points ? cubicBezier(...points) : undefined;
}

export function cameraEasing(fallback) {
  return curves[active.motion.curve] ?? fallback;
}

export function cameraProgressCurve() {
  if (active.motion.curve === 'soft') return t => t ** 3 * (t * (6 * t - 15) + 10);
  if (active.motion.curve === 'brisk') return t => 1 - (1 - t) ** 3;
  return t => t * t * (3 - 2 * t);
}

export function portraitGuides() {
  return active.guides;
}

export function observePortraitGuides(redraw, signal) {
  if (preview) window.addEventListener(changeEvent, redraw, { signal });
}

export function inspectDrop(listener) {
  if (!preview) return;
  listeners.add(listener);
  listener(active.drop);
}

function syncFade() {
  document.documentElement.style.setProperty('--stand-scene-fade', `${motionTime('fade')}ms`);
}

if (preview) {
  syncFade();
  window.addEventListener(changeEvent, event => {
    const next = normalizeStandSettings(event.detail);
    const changed = JSON.stringify(active.drop) !== JSON.stringify(next.drop);
    active = next;
    syncFade();
    if (changed) listeners.forEach(listener => listener(active.drop));
  });
}
