import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'no-preference' });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await page.setViewportSize({ width: 390, height: 844 });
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
      const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform);
      const layers = card.querySelectorAll('.onboarding-card-art, .onboarding-card-copy, h1, p');
      return {
        flat: matrix.is2D && !matrix.b && !matrix.c,
        x: matrix.e, y: matrix.f, scaleX: matrix.a, scaleY: matrix.d,
        transforms: Array.from(layers, node => getComputedStyle(node).transform),
        opacity: Array.from(card.children, node => Number(getComputedStyle(node).opacity)),
      };
    });
    expect(motion.flat).toBe(true);
    expect(motion.x).toBeCloseTo(-distance);
    expect(motion.y).toBe(0);
    expect(motion.scaleX).toBeLessThan(motion.scaleY);
    expect(motion.scaleY).toBeLessThan(1);
    expect(motion.transforms).toEqual(['none', 'none', 'none', 'none']);
    expect(motion.opacity[0]).toBeGreaterThan(0);
    expect(motion.opacity[0]).toBeLessThan(1);
    expect(motion.opacity[1]).toBe(motion.opacity[0]);
    await page.mouse.move(x, y, { steps: 6 });
  }
  await page.mouse.up();
  await expect(track).not.toHaveClass(/is-dragging/);
}

test('a real pointer drag advances, a reverse drag returns, and a reversed swipe settles back', async ({ page }) => {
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

test('the top controls clear the cards on a short screen with a safe area', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addStyleTag({ content: ':root { --safe-top: 44px; }' });
  const card = await page.locator('.onboarding-card.is-current').boundingBox();
  for (const selector of ['#onboarding-skip', '#onboarding-position']) {
    const control = await page.locator(selector).boundingBox();
    expect(control.y + control.height).toBeLessThan(card.y);
  }
});

test('the next button reaches the quiz offer and its back action returns to cards', async ({ page }) => {
  const onboarding = page.locator('#onboarding');
  for (let step = 1; step < 5; step++) {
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
