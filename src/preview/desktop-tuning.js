import { createMotionCurve } from './motion-curve.js';
import { emotionCatalog } from '../entity/emotion-map.js';
import { lightEffectPresets } from '../entity/light-effects.js';
import { modePalettes, modeAppearance } from '../entity/mode-appearance.js';
import preset from '../entity/presets/color-drop-2.json';
import { dropControls, highlightControls, motionControls, normalizeStandSettings, readStandSettings,
  catalogDuration, defaultCatalogCurve, defaultProfileCurve, profilePerspective,
  standLightControls, standReplays, writeStandSettings } from './preview-tuning.js';

const paletteTargets = [
  { id: 'practice', label: 'Практика', scene: 'home' },
  { id: 'reflection', label: 'Рефлексия', scene: 'reflection' },
  { id: 'dialogue', label: 'Диалог в практике', scene: 'dialogue' },
];
const numberFormat = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label !== undefined) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function labeledSelect(label, options) {
  const field = element('label', label, 'stand-field');
  const select = element('select');
  select.setAttribute('aria-label', label);
  for (const { id, label: title } of options) {
    const option = element('option', title);
    option.value = id;
    select.append(option);
  }
  field.append(select);
  return [field, select];
}

export function mountStandTuning(panel, frame, { onScene, onReplay }) {
  let settings = readStandSettings();
  let paletteTarget = 'practice';
  let activeMode;
  let polling;
  const refreshers = [];
  const drop = element('section', undefined, 'stand-controls');
  const motion = element('section', undefined, 'stand-controls');
  panel.append(drop, motion);

  const save = () => writeStandSettings(settings, frame);
  const comparing = () => paletteTarget === 'practice' && settings.drop.originalPractice;
  const dropAppearance = () => comparing() ? { settings: {}, lighting: {}, rotation: {} } : settings.drop.appearances[paletteTarget];
  const dropDefault = (group, key, fallback) =>
    modeAppearance(paletteTarget, comparing())?.[group]?.[key] ?? fallback;
  function showPalette(target) {
    paletteTarget = target;
    refreshers.forEach(refresh => refresh());
  }
  function header(section, title, group) {
    const row = element('header', undefined, 'stand-heading');
    const reset = element('button', 'Сбросить');
    reset.type = 'button';
    reset.setAttribute('aria-label', group === 'motion' ? 'Сбросить настройки анимаций' : 'Сбросить настройки Color Drop');
    reset.addEventListener('click', () => {
      settings[group] = normalizeStandSettings()[group];
      save();
      refreshers.forEach(refresh => refresh());
    });
    row.append(element('h2', title), reset);
    section.append(row);
  }

  function range(container, field, getGroup, getDefault = () => field.default) {
    const label = element('label', undefined, 'stand-range');
    const caption = element('span', field.label);
    const value = element('output');
    const input = element('input');
    input.type = 'range';
    input.min = field.min;
    input.max = field.max;
    input.step = field.step;
    input.name = field.key;
    input.setAttribute('aria-label', field.label);
    value.setAttribute('aria-hidden', 'true');
    label.append(caption, value, input);
    container.append(label);
    const refresh = () => {
      const current = getGroup()[field.key] ?? getDefault();
      input.value = current;
      value.value = numberFormat.format(current) + (field.unit ?? '');
    };
    refreshers.push(refresh);
    input.addEventListener('input', () => {
      getGroup()[field.key] = input.valueAsNumber;
      save();
      refresh();
    });
  }

  function dropRange(container, field, group) {
    range(container, field, () => dropAppearance()[group], () => dropDefault(group, field.key, field.default));
  }

  function sectionGroup(section, title, initiallyOpen = false) {
    const disclosure = element('details', undefined, 'stand-group');
    disclosure.open = initiallyOpen;
    disclosure.append(element('summary', title));
    const contents = element('div', undefined, 'stand-group-body');
    disclosure.append(contents);
    section.append(disclosure);
    return contents;
  }

  header(drop, 'Color Drop', 'drop');
  const [paletteField, paletteSelect] = labeledSelect('Палитра', paletteTargets);
  const swatches = element('div', undefined, 'stand-swatches');
  const colors = modePalettes.practice.map((_, index) => {
    const input = element('input');
    input.type = 'color';
    input.setAttribute('aria-label', 'Цвет ' + (index + 1));
    swatches.append(input);
    input.addEventListener('input', () => {
      settings.drop.palettes[paletteTarget] = colors.map(control => control.value);
      save();
    });
    return input;
  });
  const refreshPalette = () => {
    const palette = comparing() ? modePalettes.practice : settings.drop.palettes[paletteTarget] ?? modePalettes[paletteTarget];
    colors.forEach((input, index) => { input.value = palette[index]; });
    paletteSelect.value = paletteTarget;
  };
  refreshers.push(refreshPalette);
  paletteSelect.addEventListener('change', () => {
    showPalette(paletteSelect.value);
    onScene(paletteTargets.find(target => target.id === paletteTarget).scene);
  });
  const inspection = element('p', undefined, 'stand-inspection');
  drop.append(paletteField, swatches, inspection);
  const highlights = sectionGroup(drop, 'Свечение и блики', true);
  highlightControls.forEach(field => dropRange(highlights, field, 'settings'));
  const material = sectionGroup(drop, 'Материал', true);
  dropControls.forEach(field => dropRange(material, field, 'settings'));

  const light = sectionGroup(drop, 'Свет и вращение');
  const [styleField, styleSelect] = labeledSelect('Линза', lightEffectPresets);
  light.append(styleField);
  refreshers.push(() => { styleSelect.value = dropAppearance().lighting.style ?? preset.lighting.style; });
  styleSelect.addEventListener('change', () => {
    dropAppearance().lighting.style = styleSelect.value;
    save();
  });
  standLightControls.forEach(field => dropRange(light, field, 'lighting'));
  const rotationField = element('label', undefined, 'stand-check');
  const rotate = element('input');
  rotate.type = 'checkbox';
  rotationField.append(rotate, document.createTextNode('Вращение'));
  light.append(rotationField);
  refreshers.push(() => { rotate.checked = dropAppearance().rotation.enabled ?? preset.rotation.enabled; });
  rotate.addEventListener('change', () => {
    dropAppearance().rotation.enabled = rotate.checked;
    save();
  });
  dropRange(light, { key: 'speed', label: 'Скорость вращения', min: 0, max: 60, step: 1, unit: ' °/с',
    default: preset.rotation.speed }, 'rotation');

  const [emotionField, emotionSelect] = labeledSelect('Эмоция в диалоге', [{ id: '', label: 'По сценарию' }, ...emotionCatalog]);
  refreshers.push(() => { emotionSelect.value = settings.drop.emotion; });
  emotionSelect.addEventListener('change', () => {
    settings.drop.emotion = emotionSelect.value;
    save();
    if (emotionSelect.value) {
      showPalette('dialogue');
      onScene('dialogue');
    }
  });
  drop.insertBefore(emotionField, material.parentElement);

  const [versionField, version] = labeledSelect('Капля', [
    { id: 'current', label: 'Текущая' },
    { id: 'original', label: 'Исходная' },
  ]);
  drop.insertBefore(versionField, swatches);
  const editable = drop.querySelectorAll('.stand-group input, .stand-group select, .stand-swatches input');
  refreshers.push(() => {
    versionField.hidden = paletteTarget !== 'practice';
    highlights.parentElement.hidden = comparing();
    version.value = comparing() ? 'original' : 'current';
    editable.forEach(control => { control.disabled = comparing(); });
  });
  version.addEventListener('change', () => {
    settings.drop.originalPractice = version.value === 'original';
    save();
    showPalette(paletteTarget);
  });

  header(motion, 'Анимации', 'motion');
  const [replayField, replaySelect] = labeledSelect('Повтор перехода', standReplays);
  const play = element('button', 'Воспроизвести', 'stand-play');
  play.type = 'button';
  play.addEventListener('click', () => onReplay(replaySelect.value));
  const playback = element('p', undefined, 'stand-inspection');
  playback.setAttribute('role', 'status');
  motion.append(replayField, play, playback);
  const [speedField, speedSelect] = labeledSelect('Скорость', [.25, .5, .75, 1, 1.5, 2].map(value =>
    ({ id: String(value), label: numberFormat.format(value) + '×' })));
  refreshers.push(() => { speedSelect.value = String(settings.motion.speed); });
  speedSelect.addEventListener('change', () => { settings.motion.speed = Number(speedSelect.value); save(); });
  const [curveField, curveSelect] = labeledSelect('Разгон капли', [
    { id: '', label: 'Как в приложении' }, { id: 'soft', label: 'Мягкий' }, { id: 'brisk', label: 'Быстрый старт' },
  ]);
  refreshers.push(() => { curveSelect.value = settings.motion.curve; });
  curveSelect.addEventListener('change', () => { settings.motion.curve = curveSelect.value; save(); });
  motion.append(speedField, curveField);
  function mountCurve(group, key, defaults) {
    const draw = createMotionCurve(group, defaults, points => {
      settings.motion[key] = points;
      draw(points);
      save();
    });
    refreshers.push(() => draw(settings.motion[key]));
  }
  const profile = sectionGroup(motion, 'Практика ↔ Профиль', true);
  mountCurve(profile, 'profileCurve', defaultProfileCurve);
  range(profile, profilePerspective, () => settings.motion);
  const catalog = sectionGroup(motion, 'Практика ↔ Каталог', true);
  range(catalog, catalogDuration, () => settings.motion.durations);
  mountCurve(catalog, 'catalogCurve', defaultCatalogCurve);
  const initialReplay = new URLSearchParams(location.search).get('replay');
  if (standReplays.some(item => item.id === initialReplay)) replaySelect.value = initialReplay;
  function showReplayControls() {
    const profileSelected = ['to-profile', 'to-practice'].includes(replaySelect.value);
    profile.parentElement.hidden = !profileSelected;
    const catalogSelected = ['to-catalog', 'from-catalog'].includes(replaySelect.value);
    catalog.parentElement.hidden = !catalogSelected;
    curveField.hidden = profileSelected || catalogSelected;
  }
  replaySelect.addEventListener('change', showReplayControls);
  showReplayControls();
  const timings = sectionGroup(motion, 'Длительность переходов', true);
  motionControls.filter(field => field !== catalogDuration)
    .forEach(field => range(timings, field, () => settings.motion.durations));

  function inspect() {
    const shell = frame.contentDocument?.getElementById('space-shell');
    if (activeMode === 'drop') {
      const orb = shell?.querySelector('.mode-material');
      let text = 'Капля вне кадра';
      if (orb && !orb.hidden) {
        const renderer = orb.querySelector('canvas') ? 'WebGL' : 'Резервная отрисовка';
        const reaction = !orb.classList.contains('dialogue-entity') ? '' :
          emotionCatalog.find(entry => entry.id === orb.dataset.emotion)?.label;
        text = reaction ? renderer + ' · ' + reaction : renderer;
      }
      if (inspection.textContent !== text) inspection.textContent = text;
    } else if (activeMode === 'motion') {
      const status = shell?.dataset.standReplay;
      const text = ({
        preparing: 'Подготовка сцены…',
        playing: 'Переход запущен',
        done: 'Переход завершён',
        stopped: 'Повтор отменён',
        unavailable: 'Переход не запустился',
      })[status] ?? '';
      if (playback.textContent !== text) playback.textContent = text;
    }
  }

  refreshers.forEach(refresh => refresh());
  return {
    show(mode, scene) {
      activeMode = mode;
      panel.hidden = mode === 'view';
      drop.hidden = mode !== 'drop';
      motion.hidden = mode !== 'motion';
      clearInterval(polling);
      if (mode === 'drop') showPalette(paletteTargets.find(target => target.scene === scene)?.id ?? 'practice');
      if (mode !== 'view') {
        inspect();
        polling = setInterval(inspect, 300);
      }
    },
    inspect,
    syncScene(view) {
      if (activeMode !== 'drop') return;
      const target = { chooser: 'practice', reflection: 'reflection', case: 'dialogue', review: 'dialogue' }[view];
      if (target && target !== paletteTarget) showPalette(target);
    },
  };
}
