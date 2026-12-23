import { expect, test } from '@playwright/test';
import { openPractice, openQuizOffer } from './onboarding.js';

test('the quiz title is centered between the safe area and the first portrait label', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const safeTop = 59;
  await page.addStyleTag({ content: `:root { --safe-top: ${safeTop}px; }` });
  await openQuizOffer(page);
  await page.locator('#quiz-start').click();
  for (let i = 0; i < 6; i++) await page.locator('#quiz-answers button').first().click();
  const chart = page.locator('#quiz-result-chart');
  await expect(chart.locator('h1')).toBeFocused();
  const { above, below } = await chart.evaluate(async (node, inset) => {
    await document.fonts.ready;
    const title = node.querySelector('h1').getBoundingClientRect();
    const labels = [...node.querySelectorAll('.axis')].map(axis => axis.getBoundingClientRect().top);
    return { above: title.top - inset, below: Math.min(...labels) - title.bottom };
  }, safeTop);
  expect(above).toBeGreaterThan(0);
  expect(Math.abs(above - below)).toBeLessThan(1);
});

test('quiz and profile show the same six interactive scores without overlap at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#profile-empty-title')).toBeVisible();
  await expect(page.locator('#profile-chart')).toBeHidden();
  await page.locator('#profile-start-quiz').click();
  // Choose distinct scores so a swapped label or a hard-coded demo value fails the test.
  const answers = [2, 2, 1, 3, 2, 0];
  const names = ['Уверенность', 'EQ', 'Гибкость', 'Креативность', 'Стратегия', 'Аутентичность'];
  const scores = ['58', '48', '53', '30', '37', '70'];
  for (const [index, option] of answers.entries()) {
    await expect(page.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(index + 1));
    await page.locator('#quiz-answers button').nth(option).click();
  }

  for (const prefix of ['quiz-result', 'profile']) {
    const chart = page.locator('#' + prefix + '-chart.volume-portrait');
    await expect(chart.locator('.volume-scene canvas')).toBeVisible();
    await expect(chart.locator('.volume-hint')).toHaveCSS('font-family', /JetBrains Mono/);
    await expect(chart.locator('button.pin')).toHaveCount(6);
    await expect(chart.locator('svg [data-portrait-ring]')).toHaveCount(0);
    await expect(page.locator('#' + prefix + '-metrics')).toHaveCount(0);
    const axes = chart.locator('.axes button.axis');
    await expect(axes.locator('span')).toHaveText(names);
    for (const label of await axes.locator('span').all()) {
      await expect(label).toHaveCSS('font-family', /JetBrains Mono/);
    }
    await expect(axes.locator('strong')).toHaveText(scores);
    for (const [i, name] of names.entries()) {
      await expect(axes.nth(i)).toHaveAccessibleName(`${name}, ${scores[i]}, подробнее`);
    }
    const labels = await axes.evaluateAll(async nodes => {
      await document.fonts.ready;
      return nodes.map(node => node.getBoundingClientRect().toJSON());
    });
    for (const [index, label] of labels.entries()) {
      expect(label.left).toBeGreaterThanOrEqual(0);
      expect(label.right).toBeLessThanOrEqual(320);
      expect(label.top).toBeGreaterThanOrEqual(0);
      expect(label.bottom).toBeLessThanOrEqual(568);
      for (const other of labels.slice(index + 1)) {
        expect(label.bottom <= other.top || label.top >= other.bottom ||
          label.right <= other.left || label.left >= other.right).toBe(true);
      }
    }

    const settings = page.getByRole('button', { name: 'Настройки', exact: true });
    const settingsBox = prefix === 'profile' ? await settings.boundingBox() : null;
    await axes.last().click();
    if (settingsBox) {
      const back = await chart.locator('.back').boundingBox();
      const shifted = await settings.boundingBox();
      const login = await page.locator('.profile-login').boundingBox();
      expect(back.x).toBeCloseTo(settingsBox.x, 0);
      expect(back.x + back.width).toBeLessThan(shifted.x);
      expect(shifted.x + shifted.width).toBeLessThan(login.x);
      expect(back.y).toBeCloseTo(settingsBox.y, 0);
      await expect.poll(() => page.locator('#profile-screen').evaluate(
        node => node.scrollWidth - node.clientWidth,
      )).toBe(0);
    }
    const detail = chart.locator('.readout[aria-hidden="false"]');
    await expect(detail).toBeVisible();
    await expect(detail.locator('h2')).toHaveCSS('font-family', /JetBrains Mono/);
    await expect(detail.locator('.meaning')).toHaveCSS('font-family', /JetBrains Mono/);
    await expect(detail.locator('.score')).toHaveText(scores.at(-1));
    if (prefix === 'profile') {
      await expect(chart.locator('.metric-progress')).toContainText('Первый результат');
      await expect(chart.locator('.metric-cue')).toBeInViewport({ ratio: 1 });
    } else {
      await expect(chart.locator('.metric-progress, .metric-cue')).toHaveCount(0);
    }
    await chart.getByRole('button', { name: 'Предыдущее качество' }).click();
    await expect(detail.locator('.score')).toHaveText(scores[0]);
    await chart.locator('.back').click();
    await expect(detail).toHaveCount(0);
    await expect(axes.first()).toBeFocused();
    if (settingsBox) expect(await settings.boundingBox()).toEqual(settingsBox);
    if (prefix === 'quiz-result') await chart.locator('#quiz-done').click();
  }
});

test('profile compares completed quizzes across reloads and keeps progress open between qualities', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  const profile = page.locator('[data-space="profile"]');
  const chart = page.locator('#profile-chart');
  const finishQuiz = async choices => {
    for (const choice of choices) await page.locator('#quiz-answers button').nth(choice).click();
    await page.locator('#quiz-done').click();
    await expect(chart).toBeVisible();
  };
  await profile.click();
  await page.locator('#profile-start-quiz').click();
  await finishQuiz([0, 0, 0, 2, 3, 2]);
  await page.locator('#profile-edit-button').click();
  await page.locator('#profile-retake').click();
  await finishQuiz([0, 2, 0, 2, 0, 2]);
  await page.reload();
  await profile.click();
  await chart.locator('.axis').first().click();
  await page.keyboard.press('PageDown');
  await expect(chart.locator('.metric-previous')).toHaveText('Прошлый тест · 46');
  await expect(chart.locator('.metric-current')).toHaveText('Сейчас · 58');
  const guidance = chart.locator('.metric-guidance');
  const exercises = new Set();
  const arrows = chart.locator('.switch');
  const position = await arrows.boundingBox();
  for (const delta of ['+12 баллов', '+11 баллов', '+19 баллов', '−20 баллов', 'Без изменений', '+7 баллов']) {
    await expect(chart.locator('.metric-change')).toHaveText(delta);
    await expect(guidance).toBeInViewport({ ratio: 1 });
    expect((await arrows.boundingBox()).y).toBeCloseTo(position.y, 0);
    exercises.add(await guidance.innerText());
    await page.keyboard.press('ArrowLeft');
  }
  expect(exercises.size).toBe(6);
  await page.keyboard.press('Home');
  await expect(chart.locator('.metric-cue')).toBeInViewport({ ratio: 1 });
});

test('an incomplete render target leaves usable fallback artwork', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.checkFramebufferStatus;
    WebGL2RenderingContext.prototype.checkFramebufferStatus = function (target) {
      if (this.canvas.closest('.mode-material')) return this.FRAMEBUFFER_INCOMPLETE_ATTACHMENT;
      return original.call(this, target);
    };
  });
  await page.goto('/?desk=1&scene=home');
  const orb = page.frameLocator('iframe').locator('.mode-material');
  await expect(orb).toBeVisible();
  await expect(orb.locator('canvas')).toHaveCount(0);
  await expect.poll(() => orb.evaluate(node => getComputedStyle(node, '::before').backgroundImage)).toContain('linear-gradient');
  expect(pageErrors).toEqual([]);
});

test('the portrait remains interactive after the shared canvas loses its context', async ({ page }) => {
  await page.goto('/?desk=1&scene=portrait');
  const phone = page.frameLocator('iframe');
  const shared = phone.locator('.mode-material canvas');
  const chart = phone.locator('#profile-chart');
  const surface = chart.locator('.volume-scene canvas');
  await expect(surface).toBeVisible();
  await expect(shared).toBeAttached();
  await shared.evaluate(canvas => {
    const loss = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
    if (loss) loss.loseContext();
    else canvas.dispatchEvent(new Event('webglcontextlost'));
  });
  await expect(shared).toHaveCount(0);
  await expect(surface).toBeVisible();
  // A blank canvas or just the pale wireframe would still pass a visibility check.
  await expect.poll(() => surface.evaluate(canvas => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(width / 4, height / 4, width / 2, height / 2);
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] && Math.abs(data[i] - data[i + 2]) > 40) return true;
    }
    return false;
  })).toBe(true);
  await expect(chart.locator('button.pin')).toHaveCount(6);
  const axis = chart.locator('button.axis').first();
  const score = await axis.locator('strong').textContent();
  await axis.click();
  await expect(chart.locator('.readout[aria-hidden="false"] .score')).toHaveText(score);
  await chart.locator('.back').click();
  await expect(axis).toBeFocused();
});

test('portrait detail follows the visible neighbors with arrows and swipe', async ({ page }) => {
  await page.goto('/?desk=1&scene=portrait&device=16pro');
  const chart = page.frameLocator('iframe').locator('#profile-chart');
  const detail = chart.locator('.readout[aria-hidden="false"]');
  const surface = chart.locator('.volume-scene');
  const left = chart.getByRole('button', { name: 'Предыдущее качество' });
  const right = chart.getByRole('button', { name: 'Следующее качество' });

  await chart.getByRole('button', { name: /^Гибкость, .*подробнее/ }).first().click();
  await expect(detail.locator('h2')).toHaveText('Гибкость');
  await expect(detail.locator('.meaning')).toHaveText('Менять планы, сохраняя то, что для вас важно в разговоре');
  await right.click();
  await expect(detail.locator('h2')).toHaveText('Эмоциональный интеллект');
  await left.click();
  await expect(detail.locator('h2')).toHaveText('Гибкость');
  await left.press('ArrowLeft');
  await expect(detail.locator('h2')).toHaveText('Креативность');
  await left.press('ArrowRight');
  await expect(detail.locator('h2')).toHaveText('Гибкость');

  const box = await surface.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 64, y, { steps: 4 });
  await page.mouse.up();
  await expect(detail.locator('h2')).toHaveText('Эмоциональный интеллект');
  await expect(page.frameLocator('iframe').locator('#space-tabs')).toBeHidden();
});

test('the stand adjusts portrait guides live and restores the original layout after reset', async ({ page }) => {
  await page.goto('/?desk=1&tool=guides&device=se');
  const chart = page.frameLocator('iframe').locator('#profile-chart');
  const length = page.getByRole('slider', { name: 'Длина линий' });
  const angle = page.getByRole('slider', { name: 'Угол от вертикали' });
  await expect(chart.locator('.axis')).toHaveCount(6);
  await chart.evaluate(node => node.ownerDocument.fonts.ready.then(() => true));
  const positions = () => chart.locator('.axis').evaluateAll(nodes => nodes.map(node => node.style.transform));
  const original = await positions();
  await length.fill('150');
  await expect.poll(positions).not.toEqual(original);
  const extended = await positions();
  await angle.fill('-30');
  await expect.poll(positions).not.toEqual(extended);
  await page.reload();
  await expect(length).toHaveValue('150');
  await expect(angle).toHaveValue('-30');
  await expect(chart.locator('.axis')).toHaveCount(6);
  await page.getByRole('button', { name: 'Сбросить настройки линий карты' }).click();
  await expect(length).toHaveValue('100');
  await expect(angle).toHaveAttribute('aria-valuetext', 'Авто');
  await expect.poll(positions).toEqual(original);
});
