import { createMotionCurve } from './motion-curve.js';
import { emotionCatalog } from '../entity/emotion-map.js';
import { lightEffectPresets } from '../entity/light-effects.js';
import { paletteFor } from '../entity/drop-palettes.js';
import { dropScenes, introScenes } from './drop-scenes.js';
import { modeAppearance } from '../entity/mode-appearance.js';
import preset from '../entity/presets/color-drop-2.json';
import { dropControls, guideControls, highlightControls, motionControls, normalizeStandSettings, readStandSettings,
  catalogDuration, defaultCatalogCurve, defaultProfileCurve, profilePerspective,
  standLightControls, standReplays, writeStandSettings } from './preview-tuning.js';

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

export function hasVisiblePortrait(shell) {
  return Array.from(shell?.querySelectorAll('.volume-portrait:not(.detail) .axes') ?? [])
    .some(axes => axes.childElementCount && !axes.closest('[hidden]'));
}

export function mountStandTuning(panel, frame, { onScene, onReplay }) {
  let settings = readStandSettings();
  let target = dropScenes[0];
  let activeMode;
  let polling;
  let saveFrame = 0;
  const refreshers = [];
  const drop = element('section', undefined, 'stand-controls');
  const motion = element('section', undefined, 'stand-controls');
  const guides = element('section', undefined, 'stand-controls');
  panel.append(drop, motion, guides);

  function save() {
    cancelAnimationFrame(saveFrame);
    saveFrame = 0;
    writeStandSettings(settings, frame);
  }
  const flushSave = () => { if (saveFrame) save(); };
  const queueSave = () => { if (!saveFrame) saveFrame = requestAnimationFrame(save); };
  window.addEventListener('pagehide', flushSave);
  panel.addEventListener('change', flushSave);
  const comparing = () => target.id === 'practice' && settings.drop.originalPractice;
  const noOverrides = { settings: {}, lighting: {}, rotation: {} };
  const dropAppearance = () => comparing() || !target.material ? noOverrides : settings.drop.appearances[target.id];
  const dropDefault = (group, key, fallback) =>
    modeAppearance(target.material, comparing())?.[group]?.[key] ?? fallback;
  function showPalette(next) {
    target = next;
    refreshers.forEach(refresh => refresh());
  }
  function header(section, title, group) {
    const row = element('header', undefined, 'stand-heading');
    const reset = element('button', 'Сбросить');
    reset.type = 'button';
    const names = { motion: 'анимаций', drop: 'Color Drop', guides: 'линий карты' };
    reset.setAttribute('aria-label', 'Сбросить настройки ' + names[group]);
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
      const setting = getGroup()[field.key];
      const current = setting ?? getDefault();
      input.value = current;
      value.value = field.automatic && setting === undefined
        ? 'Авто' : numberFormat.format(current) + (field.unit ?? '');
      input.setAttribute('aria-valuetext', value.value);
    };
    refreshers.push(refresh);
    input.addEventListener('input', () => {
      getGroup()[field.key] = input.valueAsNumber;
      queueSave();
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
  const [paletteField, paletteSelect] = labeledSelect('Палитра', dropScenes);
  const swatches = element('div', undefined, 'stand-palettes');
  function colorGroup(key, title) {
    const group = element('section', undefined, 'stand-colors');
    const heading = element('div', undefined, 'curve-heading');
    const reset = element('button', 'Сбросить');
    reset.type = 'button';
    reset.setAttribute('aria-label', 'Сбросить палитру · ' + title);
    reset.disabled = !settings.drop.palettes[key] || comparing();
    reset.addEventListener('click', () => {
      delete settings.drop.palettes[key];
      save();
      refreshPalette();
    });
    heading.append(element('span', title), reset);
    group.append(heading);
    const colors = paletteFor(key, comparing() ? {} : settings.drop.palettes);
    const names = key === 'introSky' || key === 'interior'
      ? ['Фон', 'Под текстом', 'Свет', 'Тень']
      : ['Основной', 'Перелив', 'Блик', 'Тень'];
    colors.forEach((value, index) => {
      const row = element('div', undefined, 'stand-color');
      const picker = element('input');
      picker.type = 'color';
      picker.value = value;
      const label = title + ' · ' + names[index];
      picker.setAttribute('aria-label', label);
      const hex = element('input');
      hex.type = 'text';
      hex.setAttribute('aria-label', 'HEX · ' + label);
      hex.value = value.toUpperCase();
      hex.spellcheck = false;
      picker.disabled = hex.disabled = comparing();
      function apply(color) {
        const updated = [...paletteFor(key, settings.drop.palettes)];
        updated[index] = color;
        const overrides = settings.drop.palettes;
        delete overrides[key];
        const initial = paletteFor(key, overrides);
        if (updated.some((hex, i) => hex.toLowerCase() !== initial[i].toLowerCase())) overrides[key] = updated;
        reset.disabled = !overrides[key];
        queueSave();
      }
      picker.addEventListener('input', () => {
        hex.value = picker.value.toUpperCase();
        apply(picker.value);
      });
      hex.addEventListener('input', () => {
        const digits = hex.value.trim().replace(/^#/, '');
        if (!/^[a-f0-9]{6}$/i.test(digits)) return;
        picker.value = '#' + digits;
        apply(picker.value);
      });
      hex.addEventListener('focus', () => hex.select());
      hex.addEventListener('blur', () => { hex.value = picker.value.toUpperCase(); });
      hex.addEventListener('keydown', event => { if (event.key === 'Enter') hex.blur(); });
      row.append(picker, element('span', names[index]), hex);
      group.append(row);
    });
    return group;
  }
  function refreshPalette() {
    paletteSelect.value = target.id;
    if (target.pair) {
      const titles = target.id === 'bubbles'
        ? ['Верхнее облачко', 'Нижнее облачко']
        : ['Первая капля', 'Вторая капля'];
      swatches.replaceChildren(...target.pair.map((key, index) => colorGroup(key, titles[index])));
    } else {
      swatches.replaceChildren(colorGroup(target.id, 'Цвета'));
    }
  }
  refreshers.push(refreshPalette);
  paletteSelect.addEventListener('change', () => {
    const next = dropScenes.find(item => item.id === paletteSelect.value);
    onScene(next.scene);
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
      onScene('dialogue');
    }
  });
  drop.insertBefore(emotionField, material.parentElement);

  const [versionField, version] = labeledSelect('Капля', [
    { id: 'current', label: 'Текущая' },
    { id: 'original', label: 'Исходная' },
  ]);
  drop.insertBefore(versionField, swatches);
  const editable = drop.querySelectorAll('.stand-group input, .stand-group select');
  refreshers.push(() => {
    versionField.hidden = target.id !== 'practice';
    highlights.parentElement.hidden = comparing() || !target.material;
    material.parentElement.hidden = light.parentElement.hidden = !target.material;
    emotionField.hidden = !target.material;
    version.value = comparing() ? 'original' : 'current';
    editable.forEach(control => { control.disabled = comparing(); });
  });
  version.addEventListener('change', () => {
    settings.drop.originalPractice = version.value === 'original';
    save();
    showPalette(target);
  });

  header(guides, 'Линии карты', 'guides');
  guideControls.forEach(field => range(guides, field, () => settings.guides));
  guides.append(element('p', '100% — исходная длина. В режиме «Авто» линии идут к подписям. При ручной настройке угол ограничен доступным местом.', 'stand-inspection'));
  const showMap = element('button', 'Открыть карту', 'stand-play');
  showMap.type = 'button';
  showMap.addEventListener('click', () => onScene('portrait'));
  guides.append(showMap);

  header(motion, 'Анимации', 'motion');
  const [replayField, replaySelect] = labeledSelect('Повтор перехода', standReplays);
  const play = element('button', 'Воспроизвести', 'stand-play');
  play.type = 'button';
  play.addEventListener('click', () => {
    flushSave();
    onReplay(replaySelect.value);
  });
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
      queueSave();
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
    if (activeMode === 'guides') {
      showMap.hidden = hasVisiblePortrait(shell);
    } else if (activeMode === 'drop') {
      const orb = shell?.querySelector('.mode-material');
      let text = 'Капля вне кадра';
      const intro = shell?.querySelector('#onboarding-entity');
      if (intro && introScenes.includes(target.scene)) {
        text = intro.dataset.renderer === 'webgl' ? 'WebGL' : 'Резервная отрисовка';
      } else if (orb && !orb.hidden) {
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
      flushSave();
      activeMode = mode;
      panel.hidden = mode === 'view';
      drop.hidden = mode !== 'drop';
      motion.hidden = mode !== 'motion';
      guides.hidden = mode !== 'guides';
      clearInterval(polling);
      if (mode === 'drop') showPalette(dropScenes.find(item => item.scene === scene) ?? dropScenes[0]);
      if (mode !== 'view') {
        inspect();
        polling = setInterval(inspect, 300);
      }
    },
    inspect,
    syncScene(scene) {
      if (activeMode !== 'drop') return;
      const next = dropScenes.find(item => item.scene === scene);
      if (next && next !== target) showPalette(next);
    },
  };
}
