import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true });

async function openCatalog(page, viewport) {
  await page.setViewportSize(viewport);
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').tap();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await expect(page.locator('#case-carousel')).toHaveJSProperty('inert', false);
  return page.locator('#case-carousel .case-card[aria-hidden="false"]');
}

async function tapCase(page, card) {
  const motif = await card.locator('.case-motif').boundingBox();
  const title = await card.locator('h2').boundingBox();
  expect(motif.y + motif.height).toBeLessThan(title.y);
  const button = await card.locator('.case-start').boundingBox();
  // Tap the visible center without Playwright scrolling or finding another hit point.
  await page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2);
}

test('a tap on Start opens the case after scrolling down to practice', async ({ page }) => {
  const card = await openCatalog(page, { width: 393, height: 680 });
  await tapCase(page, card);
  await expect(page.locator('#call')).toBeVisible();
  await expect(page.locator('#practice-partner')).toHaveText('Партнёр');
});

test('category and carousel taps keep case actions usable on a short phone', async ({ page }) => {
  const card = await openCatalog(page, { width: 320, height: 568 });
  await page.locator('[data-case-category="business"]').tap();
  await expect(card.locator('h2')).toHaveText('Конфликт с коллегой');
  const stage = await page.locator('#case-carousel').boundingBox();
  await page.touchscreen.tap(stage.x + stage.width - 5, stage.y + stage.height / 2);
  await expect(card.locator('h2')).toHaveText('Спор в рабочей группе');
  await expect(card.locator('.case-start')).toHaveText('К первому кейсу');
  await tapCase(page, card);
  await expect(card.locator('h2')).toHaveText('Личная переписка');
  await tapCase(page, card);
  await expect(page.locator('#call')).toBeVisible();
});
