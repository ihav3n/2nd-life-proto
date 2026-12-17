import { expect, test } from '@playwright/test';

test('keyboard focus follows the current card and reduced motion keeps presses still', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?plain=1');

  await page.locator('#onboarding-skip').focus();
  await page.keyboard.press('Tab');
  await expect(page.locator('#onboarding-track')).toBeFocused();
  const cards = page.locator('.onboarding-card');
  await expect(cards.nth(0)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowRight');
  await expect(cards.nth(1)).toHaveCSS('outline-style', 'solid');
  await expect(cards.nth(0)).toHaveCSS('outline-style', 'none');

  // macOS WebKit can skip buttons during Tab navigation.
  const next = page.locator('#onboarding-next');
  await next.focus();
  await expect(next).toBeFocused();
  await page.keyboard.down('Space');
  await expect(next).toHaveCSS('scale', 'none');
  await expect(next).toHaveCSS('transform', 'none');
  await page.keyboard.up('Space');
  await expect(page.locator('#onboarding-position')).toContainText('3 /');
});
