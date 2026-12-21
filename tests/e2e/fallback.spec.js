import { expect, test } from '@playwright/test';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

test('the reflection replay shows the light contour without WebGL and respects reduced motion', async ({ page }) => {
  await page.goto('/?desk=1&scene=reflection&replay=dive');
  const phone = page.frameLocator('iframe');
  const material = phone.locator('.mode-material');
  await expect(phone.locator('#reflection-screen')).toHaveAttribute('data-state', 'chat');
  await expect(material.locator('canvas')).toHaveCount(0);
  const contour = () => material.evaluate(node => {
    const style = getComputedStyle(node, '::after');
    return [style.content !== 'none', style.animationName];
  });
  await expect.poll(contour).toEqual([true, 'none']);
  await phone.locator('#reflection-composer .talk-keyboard').press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(contour).toEqual([true, 'reflection-drift']);
  await phone.locator('[data-space="reflection"]').click();
  await expect.poll(contour).toEqual([false, 'none']);
});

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

test('the interactive portrait keeps all six scores without WebGL', async ({ page }) => {
  await page.goto('/?desk=1&scene=portrait');
  const portrait = page.frameLocator('iframe').locator('#profile-chart');
  const chart = portrait.locator('.volume-scene canvas');
  await expect(chart).toBeVisible();
  await expect(portrait.locator('.axis strong')).toHaveText(['58', '67', '84', '30', '37', '60']);
  await expect(portrait.locator('.pin')).toHaveCount(6);
  expect(await chart.evaluate(canvas =>
    canvas.getContext('2d').getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3],
  )).toBeGreaterThan(0);
});

async function expectTerrainPreview(chart) {
  const preview = chart.locator('canvas.portrait-preview');
  await expect(preview).toBeVisible();
  await expect(chart).toHaveAttribute('aria-hidden', 'true');
  await expect(chart).toHaveText('');
  await expect(chart.locator('button, [role="button"], svg, emsi-thermal')).toHaveCount(0);
  await expectWarmAndCoolColors(preview);
  // The invitation passes over a light scene. Opaque black corners reveal the canvas.
  expect(await preview.evaluate(canvas => {
    const ctx = canvas.getContext('2d');
    const w = canvas.width - 1, h = canvas.height - 1;
    return [[0,0], [w,0], [0,h], [w,h]].map(([x,y]) => ctx.getImageData(x,y,1,1).data[3]);
  })).toEqual([0, 0, 0, 0]);
}

async function expectWarmAndCoolColors(preview) {
  // A blank canvas, a single colour or just the pale grid should not pass.
  await expect.poll(() => preview.evaluate(canvas => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    let warm = 0;
    let cool = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 64) continue;
      const contrast = data[i] - data[i + 2];
      if (contrast > 40) warm++;
      if (contrast < -40) cool++;
    }
    return Math.min(warm, cool) / (width * height);
  })).toBeGreaterThan(.001);
}

test('the quiz invitation shows unlabelled terrain without WebGL', async ({ page }) => {
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  const chart = phone.locator('#quiz-offer .quiz-chart');
  await expectTerrainPreview(chart);
  await phone.locator('#quiz-start').click();
  await expect(phone.locator('#quiz-questions')).toBeVisible();
  await expect(chart.locator('canvas')).toBeHidden();
});

test('the empty profile shows unlabelled terrain without WebGL', async ({ page }) => {
  await page.goto('/?desk=1&scene=home');
  const phone = page.frameLocator('iframe');
  await phone.locator('[data-space="profile"]').click();
  await expectTerrainPreview(phone.locator('#profile-empty .quiz-chart'));
  await expect(phone.locator('.mode-material')).toBeHidden();
});

test('onboarding draws both sides of the conversation without WebGL', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?plain=1');
  const entity = page.locator('#onboarding-entity');
  await expect(entity).toBeVisible();
  await expect(entity).toHaveAttribute('data-renderer', '2d');
  await page.locator('#onboarding-next').click();
  await expect(page.locator('#onboarding')).toHaveAttribute('data-step', '1');
  await expect(page.locator('.onboarding-card.is-current')).toHaveCSS('opacity', '1');
  await page.locator('#onboarding-next').click();
  await expect(page.locator('#onboarding')).toHaveAttribute('data-step', '2');
  await expect(page.locator('.onboarding-card.is-current h1')).toHaveText('Репетиция разговора');
  await expect(entity).toHaveCSS('opacity', '1');
  await expect.poll(() => entity.evaluate(canvas => {
    const { width, height } = canvas;
    const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
    let violet = 0, sky = 0;
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i], green = data[i + 1], blue = data[i + 2];
      if (blue < 120) continue;
      // Read the two silhouettes separately, allowing for the broad pearly light.
      const x = (i / 4) % width;
      if (i < data.length / 2 && x < width / 2 && red > green + 4 && blue > red + 22) violet++;
      if (i > data.length / 2 && x > width / 2 && green > red + 18 && blue > green + 25) sky++;
    }
    return Math.min(violet, sky) / (width * height);
  })).toBeGreaterThan(.01);
  await expect(page.locator('.onboarding-gloss')).toHaveCount(0);
});

test('review colors respect reduced motion and stop when returning to cases without WebGL', async ({ page }) => {
  await page.goto('/?desk=1&scene=review');
  const phone = page.frameLocator('iframe');
  const material = phone.locator('.mode-material');
  await expect(material.locator('canvas')).toHaveCount(0);
  const playback = () => material.evaluate(node =>
    node.getAnimations().find(animation => animation.id === 'review-colors')?.playState ?? 'absent');
  const color = () => material.evaluate(node => getComputedStyle(node, '::before').backgroundColor);
  await expect.poll(playback).toBe('paused');
  const initial = await color();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(playback).toBe('running');
  await expect.poll(color).not.toBe(initial);
  await phone.getByRole('button', { name: 'К другим кейсам' }).click();
  await expect.poll(playback).toBe('absent');
  await expect(phone.locator('#case-carousel')).toBeFocused();
});
