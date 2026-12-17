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

test('glass edges stay inside the controls and leave text actions plain', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const skip = page.locator('#onboarding-skip');
  await expect(skip).toHaveCSS('position', 'absolute');
  await skip.click();
  const profile = page.locator('[data-space="profile"]');
  await expect(profile).toHaveCSS('background-image', 'none');
  await profile.click();
  await page.locator('.profile-login').click();

  const providers = page.locator('.signup-providers > button');
  await expect(providers.first()).toBeVisible();
  for (const button of [providers.first(), providers.nth(1)]) {
    const edge = await button.evaluate(node => {
      const style = getComputedStyle(node, '::after');
      return {
        image: style.backgroundImage,
        mask: style.maskComposite,
        pointerEvents: style.pointerEvents,
        radius: style.borderRadius,
        buttonRadius: getComputedStyle(node).borderRadius,
      };
    });
    expect(edge.image).toMatch(/radial-gradient.*radial-gradient/);
    expect(edge.mask).toContain('exclude');
    expect(edge.pointerEvents).toBe('none');
    expect(edge.radius).toBe(edge.buttonRadius);
    await expect(button).toHaveCSS('backdrop-filter', 'none');
  }
  await expect(page.locator('.signup-consent > button').first()).toHaveCSS('background-image', 'none');
});
