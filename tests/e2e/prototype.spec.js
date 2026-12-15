import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => {
  page.on('pageerror', error => { throw error; });
});

test('the phone saves skipped onboarding and opens the profile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('#onboarding-skip').click();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.reload();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#profile-empty-title')).toBeVisible();
  await page.locator('#profile-edit-button').click();
  await page.getByLabel('Имя', { exact: true }).fill('Лена');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('#profile-title')).toHaveText('Лена');
});

test('the preview follows the active palette without touching phone progress', async ({ page }) => {
  await page.goto('/?desk=1&scene=home&tool=drop');
  const phone = page.frameLocator('iframe');
  await expect(phone.locator('#mode-selection')).toBeVisible();
  await phone.locator('[data-space="reflection"]').click();
  await expect(page.getByLabel('Палитра', { exact: true })).toHaveValue('reflection');
  await phone.locator('#reflection-start').click();
  await phone.locator('#reflection-composer .talk-reply').click();
  await phone.locator('#reflection-composer .talk-keyboard').click();
  await phone.locator('#reflection-composer .talk-send').click();
  await expect(phone.locator('#reflection-transcript')).toContainText('Мне трудно отказывать');
  await page.locator('#preview-scene').selectOption('intro');
  await phone.locator('#onboarding-skip').click();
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
  await composer.locator('.talk-reply').click();
  await composer.locator('.talk-keyboard').click();
  await composer.locator('.talk-send').click();
  await expect(phone.locator('#practice-draft')).toBeHidden();
  await expect(phone.locator('#practice-history')).not.toBeEmpty();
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
