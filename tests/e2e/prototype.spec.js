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

test('the quiz produces a six-axis portrait', async ({ page }) => {
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  for (let step = 1; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  await expect(phone.locator('#quiz-result')).toBeVisible();
  await expect(phone.locator('#quiz-result-metrics dd')).toHaveCount(6);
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
  await composer.getByRole('button', { name: 'Вставить пример', exact: true }).click();
  await expect(composer.locator('.talk-send')).toHaveAccessibleName('Отправить');
  const draft = phone.locator('#practice-draft');
  await expect(draft).toContainText('Я записал это для тебя');
  await composer.locator('.talk-send').click();
  await expect(draft).toHaveText('');
  await expect(phone.locator('#call')).toHaveAttribute('data-phase', 'user');
  await expect(phone.locator('#practice-history')).toHaveCount(0);
  await phone.locator('#hint-button').click();
  await expect(phone.locator('#history-list')).toContainText('Я записал это для тебя');
});

test('the catalog opens the selected case and returns from a hint', async ({ page }) => {
  await page.goto('/?desk=1&scene=cases');
  const phone = page.frameLocator('iframe');
  const activeCard = phone.locator('.case-card[aria-hidden="false"]');
  await activeCard.locator('.case-start').press('Enter');
  await expect(phone.locator('#call')).toBeVisible();
  await phone.locator('#hint-button').click();
  await expect(phone.locator('#hint-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(phone.locator('#hint-dialog')).toBeHidden();
  await expect(phone.locator('#call')).toHaveAttribute('data-paused', 'false');
});

test('the portrait keeps all six scores on a small screen after saving and reopening', async ({ page }) => {
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  for (let step = 1; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  const values = phone.locator('#quiz-result-metrics dd');
  await expect(values.last()).toHaveText(/^\d+%$/);
  const scores = await values.allTextContents();
  expect(scores).toHaveLength(6);
  await values.last().scrollIntoViewIfNeeded();
  await expect(phone.locator('#quiz-done')).toHaveAccessibleName('В профиль');
  await expect(phone.locator('#quiz-done')).toBeInViewport();
  await phone.locator('#quiz-done').click();
  await page.reload();
  await expect(phone.locator('.mode-material[data-portrait-plane="1"] canvas')).toBeVisible();
  await expect(phone.locator('#profile-chart emsi-thermal + svg [data-portrait-point]')).toHaveCount(6);
  await expect(phone.locator('#profile-metrics dd')).toHaveText(scores);
  const rows = phone.locator('#profile-metrics > div');
  const tops = await rows.evaluateAll(items => items.map(item => item.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(6);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport();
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
