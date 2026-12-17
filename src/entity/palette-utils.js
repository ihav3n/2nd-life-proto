export const colorPresets = [
  { id: 'original', label: 'Исходная' },
  { id: 'warm-glow', label: 'Теплое свечение', color: '#ffd36c', palette: ['#fff4d2', '#ffd36c', '#ff8848', '#df3d64'] },
  { id: 'gold', label: 'Золотая', color: '#efb83c' },
  { id: 'coral', label: 'Коралловая', color: '#ef765b' },
  { id: 'rose', label: 'Розовая', color: '#e856a3' },
  { id: 'violet', label: 'Фиолетовая', color: '#9853e7' },
  { id: 'blue', label: 'Синяя', color: '#4485e7' },
  { id: 'green', label: 'Зеленая', color: '#37ba72' },
];

// Keep the chosen color intact. Companion hues travel toward blue and violet
// from green, with a light tint for the highlight and a deeper final stop.
export function createPalette({ r, g, b }, baseColor) {
  const [red, green, blue] = [r, g, b].map((v) => v / 255);
  const high = Math.max(red, green, blue);
  const low = Math.min(red, green, blue);
  const delta = high - low;
  const lightness = (high + low) / 2;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (delta > 0) {
    if (high === red) hue = ((green - blue) / delta) % 6;
    else if (high === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
  }
  const hsl = (offset, saturationScale, lightnessValue) =>
    `hsl(${(((hue + offset) % 360 + 360) % 360).toFixed(1)} ${(saturation * saturationScale * 100).toFixed(1)}% ${(lightnessValue * 100).toFixed(1)}%)`;
  return [
    hsl(0, 0.6, Math.max(0.82, lightness)),
    baseColor,
    hsl(90, 0.92, Math.max(0.38, Math.min(0.62, lightness))),
    hsl(150, 0.85, Math.max(0.26, Math.min(0.48, lightness * 0.8))),
  ];
}

export function serializePreset({ type, presetId, settings, palette, colorPreset, baseColor, transition = defaultTransition, lighting = defaultLighting, personality = defaultPersonality, rotation = defaultRotation }) {
  return JSON.stringify({
    schemaVersion: 1,
    type,
    presetId,
    colorPreset,
    baseColor,
    palette: [...palette],
    settings: { ...settings },
    transition: { ...transition },
    lighting: { ...lighting },
    personality: { ...personality },
    rotation: { ...rotation },
  }, null, 2);
}

export function parsePreset(text, { schemas, isColor }) {
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('Не удалось прочитать JSON. Выберите сохраненный пресет'); }
  if (!data || data.schemaVersion !== 1) {
    throw new Error('Формат файла не поддерживается. Выберите пресет, сохраненный в этом редакторе');
  }
  const schema = Object.hasOwn(schemas, data.type) ? schemas[data.type] : null;
  if (!schema) throw new Error('В пресете указан неизвестный тип сущности. Выберите другой файл');
  const validColor = (color) => typeof color === 'string' && color.length <= 256 && isColor(color);
  if (!Array.isArray(data.palette) || data.palette.length !== 4 || !data.palette.every(validColor) || !validColor(data.baseColor)) {
    throw new Error('В пресете должны быть основной цвет и четыре цвета палитры. Выберите другой файл');
  }
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) {
    throw new Error('В пресете нет настроек материала. Выберите другой файл');
  }
  const settings = {};
  const lighting = parseLighting(data.lighting);
  const personality = parsePersonality(data.personality);
  const rotation = parseRotation(data.rotation);
  const transition = data.transition ?? defaultTransition;
  const strength = transition.strength ?? 1;
  if (!transitionModes.some((mode) => mode.id === transition.mode) || typeof transition.duration !== 'number' || !Number.isFinite(transition.duration) || transition.duration < .4 || transition.duration > 2.4) {
    throw new Error('Некорректные настройки смены палитры. Выберите другой пресет');
  }
  if (typeof strength !== 'number' || !Number.isFinite(strength) || strength < 0 || strength > 2) {
    throw new Error('Сила морфинга должна быть от 0% до 200%. Выберите другой пресет');
  }
  for (const key of Object.keys(schema.defaults)) {
    const value = data.settings[key];
    const control = schema.controls.find((item) => item.id === key);
    const [min, max] = control ? [control.min, control.max] : [-10, 10];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
      throw new Error(`Некорректная настройка материала: ${control?.label ?? key}. Выберите другой пресет`);
    }
    settings[key] = value;
  }
  return {
    type: data.type,
    presetId: schema.presets.some((preset) => preset.id === data.presetId) ? data.presetId : 'custom',
    colorPreset: colorPresets.some((preset) => preset.id === data.colorPreset) ? data.colorPreset : 'custom',
    baseColor: data.baseColor,
    palette: [...data.palette],
    settings,
    transition: { mode: transition.mode, duration: transition.duration, strength },
    lighting,
    personality,
    rotation,
  };
}
import { defaultTransition, transitionModes } from './color-transition.js';
import { defaultLighting, parseLighting } from './light-effects.js';
import { defaultPersonality, parsePersonality } from './personality.js';

import { defaultRotation, parseRotation } from './cloud-rotation.js';
