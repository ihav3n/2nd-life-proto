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

test('the static Color Drop keeps all six portrait points without WebGL', async ({ page }) => {
  await page.goto('/?desk=1&scene=portrait');
  const portrait = page.frameLocator('iframe').locator('#profile-chart');
  const chart = portrait.locator('canvas.portrait-static');
  await expect(portrait.locator('svg [data-portrait-point]')).toHaveCount(6);
  await expect(chart).toBeVisible();
  expect(await chart.evaluate(canvas =>
    canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3],
  )).toBeGreaterThan(0);
});

test('the quiz invitation shows a static drop without sample scores or axes', async ({ page }) => {
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  const chart = phone.locator('#quiz-offer .portrait-model');
  await expect(chart.locator('canvas.portrait-static')).toBeVisible();
  await expect(chart.locator('svg')).toHaveCount(0);
  await phone.locator('#quiz-start').click();
  await expect(phone.locator('#quiz-questions')).toBeVisible();
  await expect(chart.locator('canvas')).toHaveCount(0);
});
