import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').tap();
});

async function respond(page, mode, text, emotion) {
  const orb = page.locator('.mode-material');
  const composer = page.locator(`#${mode}-composer`);
  await expect(orb).toHaveAttribute('data-presence-phase', 'user');
  const previous = await orb.getAttribute('data-target-emotion');
  await composer.locator('textarea').fill(text);
  await expect(orb).toHaveAttribute('data-target-emotion', previous);
  const frame = await orb.getAttribute('data-frame');
  await composer.locator('.talk-send').tap();
  await expect(orb).toHaveAttribute('data-target-emotion', emotion);
  if (await orb.locator('canvas').count()) {
    await expect(orb).toHaveAttribute('data-emotion', emotion);
    await expect.poll(async () => Number(await orb.getAttribute('data-frame'))).toBeGreaterThan(Number(frame));
  }
}

test('catalog replies change the expression, retain it on pause and reset on exit', async ({ page }) => {
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  const orb = page.locator('.mode-material');
  await respond(page, 'practice', 'Сначала спроси меня.', 'Shy');
  await page.locator('#exit-practice').tap();
  await expect(orb).toHaveAttribute('data-presence-paused', 'true');
  await expect(orb).toHaveAttribute('data-target-emotion', 'Shy');
  await page.locator('#resume-button').tap();
  await respond(page, 'practice', 'Попроси её удалить запись.', 'Curious');
  await respond(page, 'practice', 'Можешь пересказать своими словами.', 'Trusting');
  await page.locator('#review-button').tap();
  await expect(orb).toHaveAttribute('data-presence-paused', 'true');
  await page.locator('#back-to-home-button').tap();
  await expect(orb).toHaveAttribute('data-target-emotion', 'Neutral');
});

test('reflection reacts to each submission and leaves the greeting neutral', async ({ page }) => {
  const tab = page.locator('[data-space="reflection"]');
  await tab.tap();
  await page.locator('#reflection-start').tap();
  const orb = page.locator('.mode-material');
  await respond(page, 'reflection', 'Мне трудно отказывать.', 'Tender');
  await respond(page, 'reflection', 'Вчера коллега попросил помочь.', 'Focused');
  await respond(page, 'reflection', 'Предложу помощь завтра.', 'Hopeful');
  await respond(page, 'reflection', 'Мне так спокойнее.', 'Serene');
  await tab.tap();
  await expect(orb).toHaveAttribute('data-target-emotion', 'Neutral');
  await expect(orb).not.toHaveClass(/dialogue-entity/);
  await page.locator('#reflection-start').tap();
  await expect(orb).toHaveAttribute('data-presence-phase', 'user');
  await expect(orb).toHaveAttribute('data-target-emotion', 'Neutral');
});
