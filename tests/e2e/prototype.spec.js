import { expect, test } from '@playwright/test';
import { openQuizOffer } from './onboarding.js';

test.beforeEach(({ page }) => {
  page.on('pageerror', error => { throw error; });
});

test('the phone saves completed onboarding and opens the profile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await openQuizOffer(page);
  await page.locator('#quiz-offer .quiz-close').click();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.reload();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#profile-empty-title')).toBeVisible();
  await page.locator('#profile-edit-button').click();
  await expect(page.locator('#profile-retake')).toHaveAccessibleName('Начать тест');
  await page.getByLabel('Имя', { exact: true }).fill('Лена');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('.profile-heading')).not.toContainText('Лена');
  await page.locator('#profile-edit-button').click();
  await expect(page.locator('#profile-name-input')).toHaveValue('Лена');
});

test('skipping onboarding hides a previous portrait until the quiz is completed again', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('uptou-profile-portrait', JSON.stringify({
    pronouns: 'она/её', metrics: { u: 58, eq: 67, sg: 84, tp: 30, sm: 37, au: 60 },
  })));
  await page.reload();
  await openQuizOffer(page);
  await page.getByRole('button', { name: 'Пропустить тест' }).click();
  const profile = page.locator('[data-space="profile"]');
  const start = page.locator('#profile-start-quiz');
  const chart = page.locator('#profile-chart');
  await profile.click();
  await expect(page.locator('#profile-empty-title')).toHaveText('Составьте свой профиль');
  await expect(start).toBeInViewport({ ratio: 1 });
  await expect(chart).toBeHidden();

  await page.reload();
  await profile.click();
  await expect(page.locator('#profile-empty .portrait-preview')).toBeVisible();
  await page.locator('#profile-edit-button').click();
  await expect(page.getByRole('button', { name: 'Местоимения Она / её' })).toBeVisible();
  await page.getByLabel('Имя', { exact: true }).fill('Ира');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('uptou-profile-portrait')));
  expect(saved).toMatchObject({ pronouns: 'она/её', skipped: true });
  await start.click();
  for (let step = 1; step <= 6; step++) {
    await expect(page.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await page.locator('#quiz-answers button').first().click();
  }
  await page.locator('#quiz-done').click();
  await expect(chart).toBeVisible();
  await page.locator('#profile-edit-button').click();
  await page.locator('#profile-retake').click();
  await page.locator('#quiz-back').click();
  await expect(chart).toBeVisible();
  await page.reload();
  await profile.click();
  await expect(chart.locator('.axis strong')).toHaveCount(6);
  await expect(start).toBeHidden();
});

test('the preview follows the active palette without touching phone progress', async ({ page }) => {
  await page.goto('/?desk=1&scene=home&tool=drop');
  const phone = page.frameLocator('iframe');
  await expect(phone.locator('#mode-selection')).toBeVisible();
  await phone.locator('[data-space="reflection"]').click();
  await expect(page.getByLabel('Палитра', { exact: true })).toHaveValue('reflection');
  await phone.locator('#reflection-start').click();
  await expect(phone.locator('#reflection-composer .talk-reply')).toBeHidden();
  await phone.locator('#reflection-composer .talk-keyboard').click();
  await phone.locator('#reflection-composer .talk-send').click();
  await expect(phone.locator('#reflection-transcript')).toContainText('Кому вам было трудно отказать');
  await page.locator('#preview-scene').selectOption('intro');
  await openQuizOffer(phone);
  await phone.locator('#quiz-offer .quiz-close').click();
  await expect(phone.locator('#mode-selection')).toBeVisible();
  await page.goto('/?plain=1');
  await expect(page.locator('#onboarding')).toBeVisible();
});

test('bubble palettes update independently and follow the exchange until overridden', async ({ page }) => {
  await page.goto('/?desk=1&tool=drop&scene=bubbles');
  const phone = page.frameLocator('iframe');
  const palette = page.getByLabel('Палитра', { exact: true });
  const upper = page.getByLabel('HEX · Верхнее облачко · Основной');
  const lower = page.getByLabel('HEX · Нижнее облачко · Основной');
  const first = page.getByLabel('HEX · Первая капля · Основной');
  await expect(phone.locator('#onboarding')).toHaveAttribute('data-step', '2');
  const original = await upper.inputValue();
  const other = await lower.inputValue();
  await upper.fill('#EF9812');
  await expect(lower).toHaveValue(other);
  await page.getByLabel('Нижнее облачко · Основной', { exact: true }).fill('#42d985');
  await expect(lower).toHaveValue('#42D985');
  await phone.locator('#onboarding-next').click();
  await expect(palette).toHaveValue('exchange');
  await expect(first).toHaveValue('#EF9812');
  await first.fill('#CA16E0');
  await palette.selectOption('bubbles');
  await expect(phone.locator('#onboarding')).toHaveAttribute('data-step', '2');
  await expect(upper).toHaveValue('#EF9812');
  await page.reload();
  await expect(upper).toHaveValue('#EF9812');
  await page.getByRole('button', { name: 'Сбросить палитру · Верхнее облачко' }).click();
  await expect(upper).toHaveValue(original);
  await expect(lower).toHaveValue('#42D985');
  await palette.selectOption('exchange');
  await expect(first).toHaveValue('#CA16E0');
  await page.getByRole('button', { name: 'Сбросить палитру · Первая капля' }).click();
  await expect(first).toHaveValue(original);
  await page.getByRole('button', { name: 'Сбросить настройки Color Drop' }).click();
  await expect(page.getByLabel('HEX · Вторая капля · Основной')).toHaveValue(other);
});

test('the quiz produces a six-axis portrait', async ({ page }) => {
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  for (let step = 1; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  await expect(phone.locator('#quiz-result')).toBeVisible();
  await expect(phone.locator('#quiz-result-chart .axis strong')).toHaveCount(6);
});

test('a practice dialogue pauses, resumes and accepts a prepared reply', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue');
  const phone = page.frameLocator('iframe');
  await phone.locator('#exit-practice').click();
  await expect(phone.locator('#resume-button')).toBeFocused();
  await expect(phone.locator('#call')).toHaveAttribute('data-paused', 'true');
  await page.keyboard.press('Enter');
  await expect(phone.locator('#call')).toHaveAttribute('data-paused', 'false');
  const composer = phone.locator('#practice-composer');
  await expect(composer.locator('.talk-keyboard')).toBeVisible();
  await expect(composer.locator('.talk-reply')).toBeHidden();
  const draft = phone.locator('#practice-draft');
  const placeholder = () => draft.locator('.talk-line').evaluate(line => getComputedStyle(line, '::after').content);
  await expect.poll(placeholder).toBe('"Ваш ответ"');
  await composer.getByRole('button', { name: 'Вставить пример', exact: true }).click();
  await expect(composer.locator('.talk-send')).toHaveAccessibleName('Отправить');
  await expect(draft).toContainText('Я записал это для тебя');
  await expect.poll(placeholder).toBe('none');
  await composer.locator('.talk-send').click();
  await expect(draft).toHaveText('');
  await expect(phone.locator('#call')).toHaveAttribute('data-phase', 'user');
  await expect(phone.locator('#practice-history')).toHaveCount(0);
  await phone.locator('#hint-button').click();
  await expect(phone.locator('#hint-advice')).toContainText('Запись уже услышали');
  await expect(phone.locator('#hint-dialog')).not.toContainText('Я записал это для тебя');
});

test('the helper pauses the current turn and lets you finish a phrase without showing chat history', async ({ page }) => {
  await page.goto('/?desk=1&scene=cases&device=se');
  const app = page.frameLocator('iframe');
  const activeCard = app.locator('.case-card[aria-hidden="false"]');
  await activeCard.locator('.case-hints').click();
  await activeCard.locator('.case-start').press('Enter');
  const call = app.locator('#call');
  const choice = app.locator('#practice-suggestions .case-phrase').first();
  for (let turn = 0; turn < 2; turn++) {
    await choice.click();
    await expect(call).toHaveAttribute('data-phase', 'speaking');
  }
  await expect(call).toHaveAttribute('data-phase', 'user');
  const line = await call.locator('#mother-line').textContent();
  const width = (await call.boundingBox()).width;
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await call.locator('#hint-button').click();
  const dialog = app.locator('#hint-dialog');
  await expect(dialog).toBeVisible();
  await expect(call).toHaveAttribute('data-paused', 'true');
  await expect(call.locator('.talk-header')).toBeVisible();
  await expect(dialog.locator('.dialog-layout')).toHaveCSS('opacity', '1');
  expect((await call.boundingBox()).width).toBeLessThan(width / 2);
  await expect(dialog.locator('#history-list')).toHaveCount(0);
  await expect(dialog.locator('#hint-advice')).toContainText('Партнёр хочет и дальше советоваться');
  await expect(dialog.locator('.hint-reply')).toHaveText(['Если тебе нужен её совет…', 'Мне подойдёт, если ты…']);
  await expect(dialog.locator('.hint-reply').last()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(call).toHaveAttribute('data-paused', 'false');
  await expect(call.locator('#mother-line')).toHaveText(line);
  expect((await call.boundingBox()).width).toBeCloseTo(width);

  await call.locator('#hint-button').click();
  const reply = dialog.locator('.hint-reply').first();
  const suggested = (await reply.textContent()).replace(/…$/, '');
  await reply.click();
  await expect(dialog).toBeHidden();
  const draft = call.locator('#practice-draft .talk-line');
  await expect(draft).toHaveText(suggested);
  await expect(draft).toBeFocused();
  await page.keyboard.insertText('спроси меня.');
  await expect(draft).toHaveText(suggested + ' спроси меня.');
  await expect(call.locator('.talk-send')).toHaveText('Отправить');
  await expect(call).toHaveAttribute('data-phase', 'user');
  await expect(call.locator('#mother-line')).toHaveText(line);

  await call.locator('#hint-button').click();
  const panel = dialog.locator('.dialog-layout');
  await expect(panel).toHaveCSS('opacity', '1');
  const box = await panel.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + 11;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 24, { steps: 4 });
  await expect(panel).toHaveAttribute('data-dragging', '');
  expect((await panel.boundingBox()).y).toBeGreaterThan(box.y + 16);
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await expect(call).toHaveAttribute('data-paused', 'true');
  await expect.poll(async () => (await panel.boundingBox()).y).toBeCloseTo(box.y, 0);

  await page.mouse.down();
  await page.mouse.move(x, y + box.height * .45, { steps: 8 });
  await page.mouse.up();
  await expect(dialog).toBeHidden();
  await expect(call).toHaveAttribute('data-paused', 'false');
  await expect(call).toHaveAttribute('data-phase', 'user');
  await expect(draft).toHaveText(suggested + ' спроси меня.');
  await call.locator('.talk-send').click();
  await expect(call).toHaveAttribute('data-phase', 'complete');
  await expect(call.locator('[contenteditable]')).toHaveCount(0);
});

test('the preview sizes the reply by the letters already typed', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue&device=se');
  const phone = page.frameLocator('iframe');
  const line = phone.locator('#practice-draft .talk-line');
  const keyboard = phone.locator('#practice-composer .talk-keyboard');
  await expect(keyboard).toBeVisible();
  const initial = await line.evaluate(node => getComputedStyle(node).fontSize);
  expect(await line.evaluate(node => getComputedStyle(node, '::after').textShadow)).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const first = await keyboard.evaluate(button => {
    button.click();
    const draft = document.querySelector('#practice-draft .talk-line');
    return getComputedStyle(draft).fontSize;
  });
  expect(first).toBe(initial);
  await expect(line).toHaveAttribute('aria-busy', 'false');
  const final = await line.evaluate(node => ({
    size: parseFloat(getComputedStyle(node).fontSize),
    fits: node.offsetHeight <= node.parentElement.clientHeight,
  }));
  expect(final.size).toBeLessThan(parseFloat(initial));
  expect(final.fits).toBe(true);
});

test('pausing after sending freezes the reply flight until resume', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue');
  const app = page.frameLocator('iframe');
  const call = app.locator('#call');
  const send = app.locator('#practice-composer .talk-send');
  await app.locator('#practice-composer .talk-keyboard').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await send.evaluate(button => {
    button.click();
    document.getElementById('exit-practice').click();
  });
  const replyFlight = call.locator('.talk-flight.talk-draft');
  const flightState = () => replyFlight.evaluate(node => node.getAnimations()[0].playState);
  await expect.poll(flightState).toBe('paused');
  await expect(call).toHaveAttribute('data-phase', 'responding');
  await app.locator('#resume-button').click();
  await expect(replyFlight).toHaveCount(0);
  await expect(call).toHaveAttribute('data-phase', 'speaking');
});

test('restarting an animation on the stand keeps its replay parameters', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue&replay=send');
  const app = page.frameLocator('iframe');
  await expect(app.locator('#space-shell')).toHaveAttribute('data-stand-replay', 'done');
  const prior = await app.locator('#space-shell').evaluate(node => node.ownerDocument.location.search);
  await page.getByLabel('Другие действия').click();
  await page.getByRole('button', { name: 'Перезапустить сцену' }).click();
  await expect.poll(() => app.locator('#space-shell').evaluate(node => node.ownerDocument.location.search)).not.toBe(prior);
  await expect(app.locator('#space-shell')).toHaveAttribute('data-stand-replay', 'done');
  await expect(page).toHaveURL(/[?&]replay=send/);
});

test('the helper backdrop fades with the practice scene in both directions', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue&device=se');
  const app = page.frameLocator('iframe');
  const call = app.locator('#call');
  const backdrop = app.locator('.hint-atmosphere');
  await expect(call).toBeVisible();
  await expect(backdrop).toHaveCSS('opacity', '0');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const midpoint = button => button.evaluate(node => {
    const scene = document.getElementById('call');
    const backdrop = document.querySelector('.hint-atmosphere');
    node.click();
    // Resolve the new styles and sample both transitions at the same time.
    void scene.getBoundingClientRect();
    const transform = scene.getAnimations().find(animation => animation.transitionProperty === 'transform');
    const fade = backdrop.getAnimations().find(animation => animation.transitionProperty === 'opacity');
    const duration = transform.effect.getTiming().duration;
    const fadeDuration = fade.effect.getTiming().duration;
    transform.currentTime = duration / 2;
    fade.currentTime = fadeDuration / 2;
    const matrix = new DOMMatrix(getComputedStyle(scene).transform);
    const targetScale = Number(getComputedStyle(scene).getPropertyValue('--hint-scale'));
    const sceneProgress = (1 - matrix.a) / (1 - targetScale);
    const opacity = Number(getComputedStyle(backdrop).opacity);
    transform.currentTime = 0;
    fade.currentTime = 0;
    return { duration, fadeDuration, sceneProgress, opacity };
  });
  const dialog = app.locator('#hint-dialog');
  for (const [button, opening] of [[call.locator('#hint-button'), true], [dialog.locator('#close-hint-button'), false]]) {
    const { duration, fadeDuration, sceneProgress, opacity } = await midpoint(button);
    expect(fadeDuration).toBe(duration);
    expect(duration).toBe(opening ? 700 : 500);
    expect(opacity).toBeGreaterThan(0);
    expect(opacity).toBeLessThan(1);
    expect(opacity).toBeCloseTo(sceneProgress, 2);
    if (opening) await expect(dialog.locator('.dialog-layout')).toHaveCSS('opacity', '1');
  }
  await expect(dialog).toBeHidden();
  await expect(backdrop).toHaveCSS('opacity', '0');
});

test('an interrupted hint can reopen and return to the same turn', async ({ page }) => {
  await page.goto('/?desk=1&scene=dialogue&device=se');
  const app = page.frameLocator('iframe');
  const call = app.locator('#call');
  const hint = call.locator('#hint-button');
  await expect(call).toHaveAttribute('data-phase', 'user');
  const line = await call.locator('#mother-line').textContent();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await hint.evaluate(button => {
    button.focus();
    button.click();
    document.getElementById('close-hint-button').click();
  });
  await expect(call).toHaveAttribute('data-paused', 'false');
  await expect(hint).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await hint.click();
  await expect(app.locator('.dialog-layout')).toHaveCSS('opacity', '1');
  await expect(call).toHaveAttribute('data-paused', 'true');
  await app.locator('#continue-button').click();
  await expect(call).toHaveAttribute('data-paused', 'false');
  await expect(call.locator('#mother-line')).toHaveText(line);
});

test('the portrait keeps all six scores on a small screen after saving and reopening', async ({ page }) => {
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  for (let step = 1; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  const values = phone.locator('#quiz-result-chart .axis strong');
  await expect(values.last()).toHaveText(/^\d+$/);
  const scores = await values.allTextContents();
  expect(scores).toHaveLength(6);
  await values.last().scrollIntoViewIfNeeded();
  await expect(phone.locator('#quiz-done')).toHaveAccessibleName('В профиль');
  await expect(phone.locator('#quiz-done')).toBeInViewport();
  await phone.locator('#quiz-done').click();
  await page.reload();
  const chart = phone.locator('#profile-chart');
  await expect(chart.locator('.volume-scene canvas')).toBeVisible();
  await expect(chart.locator('.axis strong')).toHaveText(scores);
  await expect(chart.locator('.pin')).toHaveCount(6);
  await chart.locator('.pin').last().click();
  await expect(chart.locator('.readout[aria-hidden="false"] .score')).toHaveText(scores.at(-1));
  await chart.locator('.back').click();
  await expect(chart.locator('.axis').last()).toBeInViewport();
});

test('the desktop editor accepts preview keyboard taps and saves the focused name', async ({ page }) => {
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-edit-button').click();
  await phone.locator('#profile-name-input').focus();
  const keyboard = phone.locator('#profile-editor .preview-keyboard');
  await keyboard.getByText('Я', { exact: true }).click();
  await keyboard.getByText('н', { exact: true }).click();
  await expect(phone.locator('#profile-name-input')).toHaveValue('Ян');
  await phone.getByRole('button', { name: 'Сохранить' }).click();
  await expect(phone.locator('.profile-heading')).not.toContainText('Ян');
  await phone.locator('#profile-edit-button').click();
  await expect(phone.locator('#profile-name-input')).toHaveValue('Ян');
  await expect(keyboard).not.toBeVisible();
});

test('finishing a quiz releases the wave and permits a second run', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  for (let step = 1; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  await expect(phone.locator('#quiz-result-title')).toBeFocused();
  await expect(phone.locator('#profile-quiz > canvas')).toHaveCount(0);
  await phone.locator('#quiz-done').click();
  await phone.locator('#profile-edit-button').click();
  await phone.getByRole('button', { name: 'Пройти тест заново' }).click();
  await expect(phone.locator('#quiz-answers button').first()).toBeVisible();
  await phone.locator('#quiz-answers button').first().click();
  await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', '2');
});
