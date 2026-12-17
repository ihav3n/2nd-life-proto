import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'no-preference', viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await page.goto('/?plain=1');
  await expect(page.locator('#onboarding')).toBeVisible();
});

async function drag(page, distance, reverse = false) {
  const box = await page.locator('#onboarding-track').boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - distance, y, { steps: 8 });
  const track = page.locator('#onboarding-track');
  await expect(track).toHaveClass(/is-dragging/);
  if (reverse) {
    const current = track.locator('.is-current');
    const motion = await current.evaluate(card => {
      const style = getComputedStyle(card);
      const matrix = new DOMMatrixReadOnly(style.transform);
      const rect = card.getBoundingClientRect();
      const layers = card.querySelectorAll('.onboarding-card-art, .onboarding-card-copy, h1, p');
      return {
        x: matrix.m41 / matrix.m44, depth: matrix.m43, yaw: matrix.m13,
        perspective: matrix.m34, scale: rect.height / card.offsetHeight,
        gap: card.nextElementSibling.getBoundingClientRect().left - rect.right,
        clip: style.clipPath, blur: parseFloat(style.filter.slice(5)), opacity: Number(style.opacity),
        transforms: Array.from(layers, node => getComputedStyle(node).transform),
        layerOpacity: Array.from(layers, node => getComputedStyle(node).opacity),
      };
    });
    expect(motion.x).toBeCloseTo(-distance);
    expect(motion.depth).toBeLessThan(0);
    expect(motion.perspective).toBeLessThan(0);
    expect(motion.yaw).toBeGreaterThan(0);
    expect(motion.scale).toBeLessThan(1);
    expect(motion.gap).toBeGreaterThan(0);
    expect(motion.clip).toBe('none');
    expect(motion.blur).toBeGreaterThan(0);
    expect(motion.opacity).toBeGreaterThan(0);
    expect(motion.opacity).toBeLessThan(1);
    expect(motion.transforms).toEqual(['none', 'none', 'none', 'none']);
    expect(motion.layerOpacity).toEqual(['1', '1', '1', '1']);
    await page.mouse.move(x, y, { steps: 6 });
  }
  await page.mouse.up();
  await expect(track).not.toHaveClass(/is-dragging/);
  await expect(track.locator('.is-current')).toHaveCSS('filter', 'none');
  await expect(track.locator('.is-current')).toHaveCSS('opacity', '1');
}

for (const width of [320, 390]) {
  test.describe(`Swipe at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 844 } });

    test('the card leaves extra space above the primary button with and without a safe area', async ({ page }) => {
      for (const safeTop of [0, width === 320 ? 44 : 62]) {
        await page.evaluate(top => document.documentElement.style.setProperty('--safe-top', top + 'px'), safeTop);
        const card = await page.locator('.onboarding-card.is-current').boundingBox();
        const next = await page.locator('#onboarding-next').boundingBox();
        const below = next.y - card.y - card.height;
        expect(next.height).toBe(53);
        expect(below).toBeGreaterThanOrEqual(24);
        const progress = await page.getByRole('progressbar', { name: 'Знакомство' }).boundingBox();
        expect(progress.y).toBeGreaterThanOrEqual(safeTop);
        expect(progress.height).toBe(2);
        expect(card.y - progress.y - progress.height).toBeCloseTo(below - 8, 1);
        expect(card.width).toBeGreaterThan(width * .84);
        await expect(page.locator('.onboarding-card').nth(1)).toContainText('отношения с другими людьми.');
        expect(await page.locator('.onboarding-card').nth(1).evaluate(card =>
          card.scrollHeight <= card.clientHeight && card.scrollWidth <= card.clientWidth)).toBe(true);
      }
    });

    test('cards follow the pointer in 3D and regain focus after a reversal', async ({ page }) => {
      const onboarding = page.locator('#onboarding');
      await drag(page, 140);
      await expect(onboarding).toHaveAttribute('data-step', '1');
      await drag(page, 120, true);
      await expect(onboarding).toHaveAttribute('data-step', '1');
      await drag(page, -140);
      await expect(onboarding).toHaveAttribute('data-step', '0');
      await drag(page, 60, true);
      await expect(onboarding).toHaveAttribute('data-step', '0');
    });
  });
}

test('the last swipe can reverse or continue to the offer and back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let step = 1; step < 5; step++) await page.locator('#onboarding-next').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const onboarding = page.locator('#onboarding');
  await page.mouse.move(260, 400);
  await page.mouse.down();
  await page.mouse.move(120, 400, { steps: 6 });
  await page.mouse.move(260, 400, { steps: 6 });
  await page.mouse.up();
  await expect(onboarding).toHaveAttribute('data-view', 'focus');
  await expect(page.locator('#onboarding-track')).not.toHaveClass(/is-dragging/);
  await page.mouse.down();
  await page.mouse.move(120, 400, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#quiz-offer-title')).toBeFocused();
  await page.mouse.down();
  await page.mouse.move(260, 400, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#onboarding-next')).toBeFocused();
  await expect(page.locator('#profile-quiz')).toHaveCSS('transition-duration', '0s');
  await expect(onboarding).toHaveAttribute('data-step', '4');
});

test('the next button reaches the quiz offer and its back action returns to cards', async ({ page }) => {
  const onboarding = page.locator('#onboarding');
  for (let step = 1; step < 5; step++) {
    await page.locator('#onboarding-next').click();
    await expect(onboarding).toHaveAttribute('data-step', String(step));
  }
  await page.locator('#onboarding-next').click();
  await expect(page.locator('#quiz-offer')).toBeVisible();
  const reveals = await page.locator('#quiz-offer').evaluate(panel =>
    ['.quiz-chart', 'h1', 'p', 'footer'].map(selector =>
      panel.querySelector(selector).getAnimations()[0].effect.getTiming()));
  const delays = reveals.map(reveal => reveal.delay);
  for (const reveal of reveals) {
    expect(reveal.duration).toBeGreaterThan(600);
    expect(reveal.easing).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
  }
  expect(delays[0]).toBeGreaterThan(0);
  for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  await expect(onboarding).toHaveAttribute('data-view', 'quiz');
  await page.locator('#quiz-offer-back').click();
  await expect(page.locator('#onboarding-next')).toBeFocused();
  await expect(onboarding).toBeVisible();
  await expect(onboarding).toHaveAttribute('data-step', '4');
});

test('reduced motion changes cards and opens and returns from the quiz offer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const onboarding = page.locator('#onboarding');
  await page.locator('#onboarding-track').focus();
  await page.keyboard.press('ArrowRight');
  await expect(onboarding).toHaveAttribute('data-step', '1');
  for (let step = 2; step < 5; step++) {
    await page.locator('#onboarding-next').click();
    await expect(onboarding).toHaveAttribute('data-step', String(step));
  }
  await page.locator('#onboarding-next').click();
  await expect(page.locator('#quiz-offer')).toBeVisible();
  await expect(onboarding).toHaveAttribute('data-view', 'quiz');
  await page.locator('#quiz-offer-back').click();
  await expect(page.locator('#onboarding-next')).toBeFocused();
  await expect(onboarding).toBeVisible();
  await expect(onboarding).toHaveAttribute('data-step', '4');
});

test('five quiet segments track the cards in both directions without skip or gloss', async ({ page }) => {
  const progress = page.getByRole('progressbar', { name: 'Знакомство' });
  const reached = progress.locator('[data-reached]');
  await expect(page.locator('#onboarding-skip, .onboarding-gloss')).toHaveCount(0);
  await expect(progress.locator('.progress-track span')).toHaveCount(5);
  await expect(reached).toHaveCount(1);
  await drag(page, 140);
  await expect(progress).toHaveAttribute('aria-valuenow', '2');
  await expect(reached).toHaveCount(2);
  const card = page.locator('.onboarding-card.is-current');
  await expect(card.locator('h1')).toHaveText('В основе — психология');
  await expect(card.locator('p')).toHaveText('Мы создаём э́мси вместе с психологами. В основе наших упражнений и ситуаций — научно обоснованные методы, которые помогают лучше понимать себя, свои реакции и отношения с другими людьми.');
  await drag(page, -140);
  await expect(reached).toHaveCount(1);
});

test('the intro link replays the cards without resetting existing progress', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() =>
    localStorage.setItem('uptou-onboarding-progress', JSON.stringify({ status: 'skipped', step: 1 })));
  await page.goto('/?scene=intro');
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '1');
  await page.goto('/');
  await page.locator('#mode-resume-intro').click();
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '2');
});
