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
  const radii = await portrait.locator('[data-portrait-point]').evaluateAll(points =>
    points.map(point => Math.round(Math.hypot(point.cx.baseVal.value - 152, point.cy.baseVal.value - 152) * 100 / 129)),
  );
  const scores = await page.frameLocator('iframe').locator('#profile-metrics dd').allTextContents();
  expect(radii.map(score => score + '%')).toEqual(scores);
  expect(await chart.evaluate(canvas =>
    canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3],
  )).toBeGreaterThan(0);
});

test('the quiz invitation clips the heatmap to the six-point contour without scores or labels', async ({ page }) => {
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  const chart = phone.locator('#quiz-offer .portrait-model');
  await expect(chart.locator('canvas.portrait-static')).toBeVisible();
  await expect(chart.locator('svg text')).toHaveCount(0);
  await expect(chart.locator('[data-portrait-point]')).toHaveCount(6);
  const clip = await chart.locator('emsi-thermal').evaluate(node => getComputedStyle(node).clipPath);
  const vertices = await chart.locator('[data-portrait-outline]').evaluate(outline => {
    const box = outline.ownerSVGElement.viewBox.baseVal;
    return Array.from(outline.points, point => [
      (point.x - box.x) / box.width, (point.y - box.y) / box.height,
    ]).flat();
  });
  const coords = Array.from(clip.matchAll(/([\d.]+)%/g), match => Number(match[1]) / 100);
  expect(vertices).toHaveLength(12);
  expect(coords).toHaveLength(12);
  vertices.forEach((value, index) => expect(coords[index]).toBeCloseTo(value, 4));
  await phone.locator('#quiz-start').click();
  await expect(phone.locator('#quiz-questions')).toBeVisible();
  await expect(chart.locator('canvas')).toBeHidden();
});

test('onboarding cards still turn without WebGL', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-next').click();
  await expect(page.locator('#onboarding')).toHaveAttribute('data-step', '1');
  await expect(page.locator('.onboarding-gloss')).toHaveCount(0);
});
