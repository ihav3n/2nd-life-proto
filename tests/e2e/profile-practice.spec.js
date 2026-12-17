import { expect, test } from '@playwright/test';

test('a completed case opens in reflection without adding a shortcut to the profile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  await page.locator('#mode-open').click();
  const card = page.locator('.case-card[aria-hidden="false"]');
  const title = await card.locator('h2').textContent();
  await card.locator('.case-start').click();
  const composer = page.locator('#practice-composer');
  for (const reply of ['Сначала спроси меня.', 'Попроси её удалить запись.', 'Перескажи своими словами.']) {
    await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
    await composer.locator('textarea').fill(reply);
    await composer.locator('.talk-send').click();
  }
  await page.locator('#review-button').click();
  await page.locator('#reflect-review-button').click();
  await expect(page.locator('#reflection-transcript')).toContainText(title);
  await page.locator('[data-space="practice"]').click();
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#profile-start-quiz')).toBeVisible();
  await expect(page.locator('#profile-screen')).not.toContainText('Последняя практика');
});
