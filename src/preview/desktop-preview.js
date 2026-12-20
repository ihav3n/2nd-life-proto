import { brandName } from '../shared/interface-copy.js';
import { activeDropScene, dropScenes, introScenes } from './drop-scenes.js';
import { clearTestProgress } from './preview-environment.js';
import { hasVisiblePortrait, mountStandTuning } from './desktop-tuning.js';
import { standReplays } from './preview-tuning.js';
import './desktop-preview.css';

const devices = new Map([
  ['17pro', { label: 'iPhone 17 Pro', width: 402, height: 874, safeTop: 62, cutout: 'island' }],
  ['17promax', { label: 'iPhone 17 Pro Max', width: 440, height: 956, safeTop: 62, cutout: 'island' }],
  ['16pro', { label: 'iPhone 16 Pro', width: 402, height: 874, safeTop: 62, cutout: 'island' }],
  ['16promax', { label: 'iPhone 16 Pro Max', width: 440, height: 956, safeTop: 62, cutout: 'island' }],
  ['12', { label: 'iPhone 12', width: 390, height: 844, safeTop: 47, cutout: 'notch' }],
  ['11', { label: 'iPhone 11', width: 414, height: 896, safeTop: 44, cutout: 'notch' }],
  ['11promax', { label: 'iPhone 11 Pro Max', width: 414, height: 896, safeTop: 44, cutout: 'notch' }],
  ['se', { label: 'iPhone SE (1-е пок.)', width: 320, height: 568, safeTop: 20, cutout: 'home' }],
]);
const deviceAliases = new Map([['compact', 'se'], ['standard', '12'], ['large', '16promax']]);
const scenes = [
  ['flow', 'Обычный запуск'],
  ['intro', 'Знакомство'],
  ...dropScenes.filter(item => item.scene !== 'intro' && introScenes.includes(item.scene)).map(item => [item.scene, item.label]),
  ['quiz', 'Входной тест'],
  ['home', 'Выбор режима'],
  ['cases', 'Каталог кейсов'],
  ['dialogue', 'Диалог в практике'],
  ['review', 'Разбор практики'],
  ['reflection', 'Рефлексия'],
  ['reflection-chat', 'Рефлексия · чат'],
  ['profile', 'Профиль'],
  ['signup', 'Регистрация'],
  ['signup-done', 'Регистрация · финал'],
  ['portrait', 'Пример портрета'],
];
const stagePadding = 14;

function showTouches(frame, toggle) {
  const active = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function move(event) {
    const dot = active.get(event.pointerId);
    if (dot) dot.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
  }

  function release(event) {
    const dot = active.get(event.pointerId);
    if (!dot) return;
    active.delete(event.pointerId);
    const fade = dot.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reduced.matches ? 0 : 210, delay: 75, fill: 'forwards',
    });
    fade.onfinish = () => dot.remove();
  }

  function clear() {
    active.forEach(dot => dot.remove());
    active.clear();
  }

  toggle.addEventListener('change', clear);
  frame.addEventListener('load', () => {
    clear();
    const view = frame.contentWindow;
    const listen = { capture: true, passive: true };
    view.addEventListener('pointerdown', event => {
      if (!toggle.checked || event.button !== 0) return;
      const dot = document.createElement('span');
      dot.className = 'preview-touch';
      dot.setAttribute('aria-hidden', 'true');
      active.get(event.pointerId)?.remove();
      active.set(event.pointerId, dot);
      frame.parentElement.append(dot);
      move(event);
    }, listen);
    view.addEventListener('pointermove', move, listen);
    view.addEventListener('pointerup', release, listen);
    view.addEventListener('pointercancel', release, listen);
    view.document.addEventListener('pointerleave', release);
    view.addEventListener('blur', clear);
    view.addEventListener('pagehide', clear);
  });
}

export function mountDesktopPreview() {
  const params = new URLSearchParams(location.search);
  const initialDevice = params.get('device');
  const initialScene = params.get('scene');
  let device = devices.has(initialDevice) ? initialDevice : deviceAliases.get(initialDevice) ?? '16pro';
  let scene = scenes.some(([id]) => id === initialScene) ? initialScene : 'flow';
  let casePreview = scene === 'cases' ? {
    caseState: params.get('caseState'), caseId: params.get('caseId'), caseLevel: params.get('caseLevel'),
  } : {};
  let tool = ['drop', 'motion', 'guides'].includes(params.get('tool')) ? params.get('tool') : 'view';
  if (tool === 'drop' && !dropScenes.some(item => item.scene === scene)) scene = 'home';
  if (tool === 'guides') scene = 'portrait';
  let replay = tool === 'guides' ? undefined : standReplays.find(item => item.scene === scene && item.id === params.get('replay'));
  const requestedZoom = Number(params.get('zoom'));
  let zoom = requestedZoom >= 30 && requestedZoom <= 125 ? requestedZoom : null;
  const zoomOptions = [...new Set([50, 75, 100, 125, ...(zoom === null ? [] : [zoom])])].sort((a, b) => a - b);

  document.title = `${brandName} · Стенд`;
  document.body.classList.add('preview-page');
  const desk = document.createElement('main');
  desk.className = 'preview-desk';
  desk.innerHTML = `
    <header class="preview-toolbar" aria-label="Настройки стенда">
      <div class="preview-device-control">
        <label class="sr-only" for="preview-device">Модель iPhone</label>
        <select id="preview-device" aria-describedby="preview-dimensions">${Array.from(devices, ([id, entry]) =>
          `<option value="${id}">${entry.label}</option>`).join('')}</select>
        <output id="preview-dimensions" class="preview-dimensions"></output>
      </div>
      <label class="sr-only" for="preview-scene">Точка входа</label>
      <select id="preview-scene">${scenes.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
      <label class="preview-case-control" hidden>Кейс
        <select id="preview-case-state" aria-label="Состояние кейса">
          <option value="">Мой прогресс</option>
          <option value="new">Не начат</option>
          <option value="partial">Частично пройден</option>
          <option value="completed">Пройден</option>
        </select>
      </label>
      <label class="sr-only" for="preview-zoom">Масштаб</label>
      <select id="preview-zoom">
        <option value="fit">Авто</option>
        ${zoomOptions.map(value => `<option value="${value}">${value}%</option>`).join('')}
      </select>
      <label class="sr-only" for="preview-tool">Режим стенда</label>
      <select id="preview-tool">
        <option value="view">Просмотр</option>
        <option value="drop">Color Drop</option>
        <option value="motion">Анимации</option>
        <option value="guides">Линии карты</option>
      </select>
      <details class="preview-options">
        <summary aria-label="Другие действия">···</summary>
        <div class="preview-menu">
          <label class="preview-touch-toggle">Показывать касания<input type="checkbox" id="preview-touches"></label>
          <button type="button" class="preview-reload">Перезапустить сцену</button>
          <button type="button" class="preview-fresh">Сбросить тестовый прогресс</button>
          <button type="button" class="preview-copy">Скопировать ссылку</button>
          <a class="preview-plain" href="?plain=1" target="_blank" rel="noopener">Открыть без рамки ↗</a>
        </div>
      </details>
      <p class="preview-status" role="status"></p>
    </header>
    <section class="preview-scroll" aria-label="Просмотр прототипа">
      <div class="preview-mat">
        <div class="preview-device">
          <div class="preview-frame">
            <iframe class="preview-app" title="Интерактивный прототип ${brandName}"></iframe>
            <div class="preview-phone-status" aria-hidden="true">
              <img class="preview-clock" src="/preview/clock.png" width="35" height="14" alt="">
              <div class="preview-levels">
                <img src="/preview/cellular.png" width="21" height="15" alt="">
                <img src="/preview/wifi.png" width="20" height="15" alt="">
                <img src="/preview/battery.png" width="30" height="14" alt="">
              </div>
            </div>
            <img class="preview-island" src="/preview/dynamic-island.png" width="124" height="36" alt="" aria-hidden="true">
            <div class="preview-notch" aria-hidden="true"></div>
          </div>
        </div>
      </div>
    </section>
    <aside class="preview-tuning" aria-label="Инструменты стенда" hidden></aside>
  `;
  document.body.replaceChildren(desk);

  const get = (selector) => desk.querySelector(selector);
  const scroll = get('.preview-scroll');
  const phone = get('.preview-device');
  const frame = get('.preview-app');
  const status = get('.preview-status');
  const touches = get('#preview-touches');
  touches.checked = params.get('touches') === '1';
  showTouches(frame, touches);
  touches.addEventListener('change', updateUrl);
  const devicePicker = get('#preview-device');
  const scenePicker = get('#preview-scene');
  const casePicker = get('#preview-case-state');
  const zoomPicker = get('#preview-zoom');
  const toolPicker = get('#preview-tool');
  const fitOption = zoomPicker.options[0];
  const options = get('.preview-options');

  function setCaseParams(url) {
    for (const key of ['caseState', 'caseId', 'caseLevel']) {
      if (scene === 'cases' && casePreview.caseState && casePreview[key]) url.searchParams.set(key, casePreview[key]);
      else url.searchParams.delete(key);
    }
  }

  function updateUrl() {
    const url = new URL(location.href);
    url.searchParams.set('desk', '1');
    url.searchParams.set('device', device);
    if (touches.checked) url.searchParams.set('touches', '1');
    else url.searchParams.delete('touches');
    if (scene === 'flow') url.searchParams.delete('scene');
    else url.searchParams.set('scene', scene);
    if (replay?.scene === scene) url.searchParams.set('replay', replay.id);
    else url.searchParams.delete('replay');
    if (zoom === null) url.searchParams.delete('zoom');
    else url.searchParams.set('zoom', String(zoom));
    if (tool === 'view') url.searchParams.delete('tool');
    else url.searchParams.set('tool', tool);
    setCaseParams(url);
    if (url.href !== location.href) history.replaceState(null, '', url);
  }

  let replaySequence = 0;
  function loadScene() {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('frame', '1');
    setCaseParams(url);
    if (scene !== 'flow') url.searchParams.set('scene', scene);
    if (replay?.scene === scene) {
      url.searchParams.set('replay', replay.id);
      url.searchParams.set('run', String(++replaySequence));
    }
    // Replace the child location so scene changes do not add browser history entries.
    if (frame.hasAttribute('src') && frame.contentWindow) frame.contentWindow.location.replace(url.href);
    else frame.src = url.href;
  }

  function syncFrameInsets() {
    const root = frame.contentDocument?.documentElement;
    if (!root) return;
    const { safeTop, cutout } = devices.get(device);
    root.style.setProperty('--preview-safe-top', `${safeTop}px`);
    root.dataset.previewDevice = cutout;
  }

  const statusAppearance = new MutationObserver(syncFrameStatus);
  function syncFrameStatus() {
    const shell = frame.contentDocument?.getElementById('space-shell');
    phone.toggleAttribute('data-light-status', Boolean(shell?.hasAttribute('data-reflection-lit')));
    const activeScene = activeDropScene(shell);
    const carousel = shell?.querySelector('#case-carousel');
    casePicker.parentElement.hidden = activeScene !== 'cases';
    if (activeScene === 'cases' && carousel?.dataset.caseId) {
      const { caseId, caseState, caseLevel } = carousel.dataset;
      casePicker.value = caseState;
      casePreview = { caseId, caseState, caseLevel };
      if (caseState) {
        scene = 'cases';
        scenePicker.value = scene;
      }
      updateUrl();
    }
    if (tool === 'drop') {
      tuning.syncScene(activeScene);
      if (activeScene && activeScene !== scene && frame.contentDocument.readyState === 'complete') {
        scene = activeScene;
        scenePicker.value = scene;
        updateUrl();
      }
    }
  }

  // The frame can finish loading before React commits the screen tree.
  const screenReady = new MutationObserver(connectFrameStatus);
  function connectFrameStatus() {
    screenReady.disconnect();
    syncFrameInsets();
    statusAppearance.disconnect();
    const shell = frame.contentDocument?.getElementById('space-shell');
    if (shell) {
      statusAppearance.observe(shell.querySelector('#case-carousel'), {
        attributeFilter: ['data-case-id', 'data-case-state', 'data-case-level'],
      });
      statusAppearance.observe(shell, { attributeFilter: ['data-reflection-lit', 'data-view'] });
      for (const [selector, attribute] of [['#onboarding', 'data-step'], ['#signup', 'data-step'],
        ['#reflection-screen', 'data-state'], ['#practice-categories', 'inert']]) {
        statusAppearance.observe(shell.querySelector(selector), { attributeFilter: [attribute] });
      }
    } else {
      const root = frame.contentDocument?.getElementById('root');
      if (root) screenReady.observe(root, { childList: true });
    }
    syncFrameStatus();
    tuning.inspect();
  }

  function layout() {
    const { width, height, cutout } = devices.get(device);
    const fit = Math.max(.22, Math.min(
      (scroll.clientWidth - stagePadding * 2) / width,
      (scroll.clientHeight - stagePadding * 2) / height,
      1,
    ));
    const scale = zoom === null ? fit : zoom / 100;
    phone.dataset.cutout = cutout;
    phone.style.setProperty('--phone-width', `${width}px`);
    phone.style.setProperty('--phone-height', `${height}px`);
    phone.style.setProperty('--phone-scale', String(scale));
    phone.style.width = `${width * scale}px`;
    phone.style.height = `${height * scale}px`;
    get('.preview-dimensions').value = `${width} × ${height}`;
    fitOption.textContent = `Авто · ${Math.round(fit * 100)}%`;
    syncFrameInsets();
  }

  function navigate(next, nextReplay, force = false) {
    if (scene === next && !nextReplay && !force) return;
    if (next !== 'cases') casePreview = {};
    scene = next;
    replay = nextReplay;
    scenePicker.value = scene;
    tuning.show(tool, scene);
    loadScene();
    updateUrl();
  }

  const tuning = mountStandTuning(get('.preview-tuning'), frame, {
    onScene: (next) => navigate(next, undefined, true),
    onReplay(id) {
      const replay = standReplays.find(item => item.id === id);
      if (replay) navigate(replay.scene, replay);
    },
  });
  desk.dataset.tool = tool;
  toolPicker.value = tool;
  tuning.show(tool, scene);
  devicePicker.value = device;
  scenePicker.value = scene;
  zoomPicker.value = zoom === null ? 'fit' : String(zoom);
  frame.addEventListener('load', connectFrameStatus);
  layout();
  loadScene();
  new ResizeObserver(layout).observe(scroll);

  devicePicker.addEventListener('change', () => {
    device = devicePicker.value;
    layout();
    updateUrl();
  });
  casePicker.addEventListener('change', () => {
    frame.contentDocument?.getElementById('case-carousel')?.dispatchEvent(
      new CustomEvent('preview:case', { detail: casePicker.value }),
    );
  });
  scenePicker.addEventListener('change', () => navigate(scenePicker.value));
  toolPicker.addEventListener('change', () => {
    tool = toolPicker.value;
    desk.dataset.tool = tool;
    const shell = frame.contentDocument?.getElementById('space-shell');
    if (tool === 'guides' && !hasVisiblePortrait(shell)) {
      navigate('portrait', undefined, true);
    } else if (tool === 'drop' && !activeDropScene(shell)) navigate('home');
    else {
      tuning.show(tool, scene);
      syncFrameStatus();
    }
    updateUrl();
  });
  zoomPicker.addEventListener('change', () => {
    zoom = zoomPicker.value === 'fit' ? null : Number(zoomPicker.value);
    layout();
    updateUrl();
  });
  desk.addEventListener('pointerdown', (event) => {
    if (!options.contains(event.target)) options.open = false;
  });
  options.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    options.open = false;
    options.querySelector('summary').focus();
  });
  options.querySelector('.preview-menu').addEventListener('click', event => {
    if (!event.target.closest('.preview-touch-toggle')) options.open = false;
  });
  touches.addEventListener('change', () => { options.open = false; });
  get('.preview-reload').addEventListener('click', loadScene);
  get('.preview-fresh').addEventListener('click', () => {
    const cleared = clearTestProgress();
    casePreview = {};
    replay = undefined;
    scene = 'intro';
    scenePicker.value = scene;
    tuning.show(tool, scene);
    loadScene();
    updateUrl();
    status.textContent = cleared ? 'Тестовый прогресс сброшен' : 'Не удалось очистить данные вкладки';
  });
  get('.preview-copy').addEventListener('click', async () => {
    updateUrl();
    try {
      await navigator.clipboard.writeText(location.href);
      status.textContent = 'Ссылка скопирована';
    } catch {
      status.textContent = 'Ссылка на стенд в адресной строке';
    }
  });
}
