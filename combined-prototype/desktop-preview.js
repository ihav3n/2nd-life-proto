import { clearTestProgress } from './preview-environment.js';
import './desktop-preview.css';

const devices = {
  '16pro': { label: 'iPhone 16 Pro', width: 402, height: 874 },
  compact: { label: 'Компактный', width: 320, height: 568 },
  standard: { label: 'Стандартный', width: 390, height: 844 },
  large: { label: 'Большой', width: 430, height: 932 },
};
const scenes = [
  ['flow', 'Обычный запуск'],
  ['intro', 'Знакомство'],
  ['quiz', 'Входной тест'],
  ['home', 'Выбор режима'],
  ['cases', 'Каталог кейсов'],
  ['dialogue', 'Диалог в практике'],
  ['reflection', 'Рефлексия'],
  ['profile', 'Профиль'],
  ['portrait', 'Пример портрета'],
];
const framePadding = 7;

export function mountDesktopPreview() {
  const params = new URLSearchParams(location.search);
  const initialDevice = params.get('device');
  const initialScene = params.get('scene');
  let device = Object.hasOwn(devices, initialDevice) ? initialDevice : '16pro';
  let scene = scenes.some(([id]) => id === initialScene) ? initialScene : 'flow';
  let appearance = params.get('background') === 'light' ? 'light' : 'dark';
  const requestedZoom = Number(params.get('zoom'));
  let zoom = requestedZoom >= 30 && requestedZoom <= 125 ? requestedZoom / 100 : null;
  let scale = 1;

  document.title = 'Uptou · Стенд';
  document.body.classList.add('preview-page');
  const desk = document.createElement('main');
  desk.className = 'preview-desk';
  desk.innerHTML = `
    <header class="preview-header">
      <div class="preview-identity"><span class="preview-name">uptou</span><h1>Стенд</h1></div>
      <a class="preview-plain" href="?plain=1" target="_blank" rel="noopener">Открыть приложение <span aria-hidden="true">↗</span></a>
    </header>
    <section class="preview-workspace" aria-label="Просмотр прототипа">
      <div class="preview-scroll">
        <div class="preview-mat">
          <div class="preview-device">
            <div class="preview-frame">
              <iframe class="preview-app" title="Интерактивный прототип Uptou"></iframe>
              <div class="preview-phone-status" aria-hidden="true">
                <img class="preview-clock" src="/preview/clock.png" width="35" height="14" alt="">
                <div class="preview-levels">
                  <img src="/preview/cellular.png" width="21" height="15" alt="">
                  <img src="/preview/wifi.png" width="20" height="15" alt="">
                  <img src="/preview/battery.png" width="30" height="14" alt="">
                </div>
              </div>
              <img class="preview-island" src="/preview/dynamic-island.png" width="124" height="36" alt="" aria-hidden="true">
            </div>
          </div>
        </div>
      </div>
      <div class="preview-toolbar" aria-label="Масштаб">
        <button type="button" class="preview-zoom-out" aria-label="Уменьшить масштаб">−</button>
        <output class="preview-scale" aria-label="Текущий масштаб"></output>
        <button type="button" class="preview-zoom-in" aria-label="Увеличить масштаб">+</button>
        <button type="button" class="preview-fit">Авто</button>
        <button type="button" class="preview-actual">100%</button>
      </div>
    </section>
    <aside class="preview-inspector" aria-label="Настройки стенда">
      <section class="preview-settings">
        <h2>Экран</h2>
        <label for="preview-device">Размер</label>
        <select id="preview-device">${Object.entries(devices).map(([id, entry]) =>
          `<option value="${id}">${entry.label} · ${entry.width} × ${entry.height}</option>`).join('')}</select>
        <div class="preview-theme">
          <span id="preview-theme-label">Фон стенда</span>
          <div role="group" aria-labelledby="preview-theme-label">
            <button type="button" data-preview-theme="dark">Тёмный</button>
            <button type="button" data-preview-theme="light">Светлый</button>
          </div>
        </div>
      </section>
      <section class="preview-settings">
        <h2>Проверка</h2>
        <label for="preview-scene">Точка входа</label>
        <select id="preview-scene">${scenes.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select>
        <div class="preview-run-actions">
          <button type="button" class="preview-reload">Перезапустить</button>
          <button type="button" class="preview-fresh">Чистый запуск</button>
        </div>
        <p>Чистый запуск сбрасывает тестовые данные в этой вкладке.</p>
      </section>
      <footer class="preview-inspector-footer">
        <button class="preview-copy" type="button">Скопировать ссылку на стенд</button>
        <p class="preview-status" role="status"></p>
      </footer>
    </aside>
  `;
  document.body.replaceChildren(desk);

  const get = (selector) => desk.querySelector(selector);
  const scroll = get('.preview-scroll');
  const phone = get('.preview-device');
  const frame = get('.preview-app');
  const status = get('.preview-status');
  const devicePicker = get('#preview-device');
  const scenePicker = get('#preview-scene');
  const zoomIn = get('.preview-zoom-in');
  const zoomOut = get('.preview-zoom-out');
  const auto = get('.preview-fit');
  const actual = get('.preview-actual');

  function updateUrl() {
    const url = new URL(location.href);
    url.searchParams.set('desk', '1');
    url.searchParams.set('device', device);
    if (scene === 'flow') url.searchParams.delete('scene');
    else url.searchParams.set('scene', scene);
    if (appearance === 'dark') url.searchParams.delete('background');
    else url.searchParams.set('background', appearance);
    if (zoom === null) url.searchParams.delete('zoom');
    else url.searchParams.set('zoom', String(Math.round(zoom * 100)));
    history.replaceState(null, '', url);
  }

  function loadScene() {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('frame', '1');
    if (scene !== 'flow') url.searchParams.set('scene', scene);
    // Replace the child location so scene changes do not add browser history entries.
    if (frame.hasAttribute('src') && frame.contentWindow) frame.contentWindow.location.replace(url.href);
    else frame.src = url.href;
  }

  function layout() {
    const { width, height } = devices[device];
    const totalWidth = width + framePadding * 2;
    const totalHeight = height + framePadding * 2;
    const fit = Math.min((scroll.clientWidth - 48) / totalWidth, (scroll.clientHeight - 48) / totalHeight, 1);
    scale = zoom ?? Math.max(.22, fit);
    phone.style.setProperty('--phone-width', `${width}px`);
    phone.style.setProperty('--phone-height', `${height}px`);
    phone.style.setProperty('--phone-scale', String(scale));
    phone.style.width = `${totalWidth * scale}px`;
    phone.style.height = `${totalHeight * scale}px`;
    get('.preview-scale').value = `${Math.round(scale * 100)}%`;
    zoomIn.disabled = scale >= 1.25;
    zoomOut.disabled = scale <= .3;
    auto.setAttribute('aria-pressed', String(zoom === null));
    actual.setAttribute('aria-pressed', String(zoom === 1));
  }

  function setZoom(value) {
    zoom = value;
    layout();
    updateUrl();
  }

  function setAppearance(next) {
    appearance = next;
    desk.dataset.previewTheme = appearance;
    desk.querySelectorAll('[data-preview-theme]').forEach((button) =>
      button.setAttribute('aria-pressed', String(button.dataset.previewTheme === appearance)));
  }

  devicePicker.value = device;
  scenePicker.value = scene;
  setAppearance(appearance);
  layout();
  loadScene();
  new ResizeObserver(layout).observe(scroll);

  devicePicker.addEventListener('change', () => {
    device = devicePicker.value;
    layout();
    updateUrl();
  });
  scenePicker.addEventListener('change', () => {
    scene = scenePicker.value;
    loadScene();
    updateUrl();
  });
  auto.addEventListener('click', () => setZoom(null));
  actual.addEventListener('click', () => setZoom(1));
  zoomIn.addEventListener('click', () => setZoom(Math.min(1.25, Math.round((scale + .1) * 100) / 100)));
  zoomOut.addEventListener('click', () => setZoom(Math.max(.3, Math.round((scale - .1) * 100) / 100)));
  desk.querySelectorAll('[data-preview-theme]').forEach((button) => button.addEventListener('click', () => {
    setAppearance(button.dataset.previewTheme);
    updateUrl();
  }));
  get('.preview-reload').addEventListener('click', loadScene);
  get('.preview-fresh').addEventListener('click', () => {
    const cleared = clearTestProgress();
    scene = 'intro';
    scenePicker.value = scene;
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
