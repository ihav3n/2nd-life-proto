import { expect, test } from '@playwright/test';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

test('the practice screen shows the CSS fallback', async ({ page }) => {
  await page.goto('/?desk=1&scene=home');
  const phone = page.frameLocator('iframe');
  const material = phone.locator('.mode-material');
  await expect(material).toBeVisible();
  await expect(material.locator('canvas')).toHaveCount(0);
  await expect.poll(() => material.evaluate(node =>
    getComputedStyle(node, '::before').backgroundImage,
  )).toContain('linear-gradient');
});
