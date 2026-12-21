import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'no-preference', viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await page.goto('/?plain=1');
  await expect(page.locator('#onboarding')).toBeVisible();
});

async function drag(page, distance, reverse = false) {
  const track = page.locator('#onboarding-track');
  const current = track.locator('.onboarding-card.is-current');
  await expect(current).toHaveCSS('opacity', '1');
  const box = await track.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - distance, y, { steps: 8 });
  await expect(track).toHaveClass(/is-dragging/);
  if (reverse) {
    // Hold the gesture partway through the fade, before committing the next step.
    await expect.poll(() => current.evaluate(card => Number(getComputedStyle(card).opacity)))
      .toBeLessThan(1);
    expect(await current.evaluate(card => Number(getComputedStyle(card).opacity))).toBeGreaterThan(0);
    const shift = await current.evaluate(card => new DOMMatrix(getComputedStyle(card).transform).m41);
    expect(shift * Math.sign(distance)).toBeLessThan(0);
    await page.mouse.move(x, y, { steps: 6 });
  }
  await page.mouse.up();
  await expect(track).not.toHaveClass(/is-dragging/);
  await expect(current).toHaveCSS('opacity', '1');
  await expect(current).toHaveCSS('transform', 'none');
}

for (const width of [320, 390]) {
  test.describe(`Onboarding at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 844 } });

    test('the illustration and all five captions fit above the action with and without a safe area', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const track = page.locator('#onboarding-track');
      const cards = track.locator('.onboarding-card');
      const entity = track.locator('canvas#onboarding-entity');
      const next = page.locator('#onboarding-next');
      const progress = page.getByRole('progressbar', { name: 'Знакомство' });
      await expect(track.locator('canvas')).toHaveCount(1);
      await expect(cards).toHaveCount(5);
      await expect(cards.locator('canvas, svg, img')).toHaveCount(0);
      await expect(cards.locator('h1')).toHaveText([
        'Пространство для себя', 'В основе — психология', 'Репетиция разговора',
        'Скажите по-другому', 'Прислушайтесь к себе',
      ]);
      await expect(entity).toBeVisible();
      await expect(entity).toHaveCSS('opacity', '1');
      await page.evaluate(() => document.fonts.ready);

      for (let step = 0; step < 5; step++) {
        if (step) await next.click();
        const card = cards.nth(step);
        await expect(card).toHaveClass(/is-current/);
        await expect(card).toBeVisible();
        await expect(card).toHaveAttribute('aria-hidden', 'false');
        await expect(track.locator('.onboarding-card[aria-hidden="true"]')).toHaveCount(4);
        await expect(card).toHaveCSS('opacity', '1');
        await expect(card).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        await expect(card).toHaveCSS('border-width', '0px');
        await expect(card.locator('h1')).toHaveCSS('font-family', /Liter/);
        await expect(card.locator('p')).toHaveCSS('font-family', /JetBrains Mono/);
        await expect(card.locator('p')).toHaveCSS('text-transform', 'uppercase');
        const size = await card.locator('p').evaluate(p => parseFloat(getComputedStyle(p).fontSize));
        expect(size).toBeGreaterThanOrEqual(11);
        expect(size).toBeLessThanOrEqual(12);
        const description = await card.locator('p').textContent();
        expect(description).not.toMatch(/\.$/);
        expect(description).not.toMatch(/(?<![\p{L}\p{N}])(?:в|к|с|о|на|для|и) +/iu);
        expect(description).toContain('\u00a0');
        if (step === 4) {
          await expect(card.locator('h1')).toHaveCSS('color', 'rgb(20, 54, 73)');
          await expect(next).toHaveCSS('color', 'rgb(255, 255, 255)');
        }

        for (const safeTop of [0, width === 320 ? 44 : 62]) {
          await page.evaluate(top => document.documentElement.style.setProperty('--safe-top', top + 'px'), safeTop);
          const bar = await progress.boundingBox();
          const action = await next.boundingBox();
          const art = await entity.boundingBox();
          const copy = await card.boundingBox();
          expect(bar.y).toBeGreaterThanOrEqual(safeTop);
          expect(bar.height).toBe(2);
          expect(action.height).toBe(53);
          expect(copy.x).toBeGreaterThanOrEqual(0);
          expect(copy.x + copy.width).toBeLessThanOrEqual(width);
          expect(copy.y).toBeGreaterThan(bar.y + bar.height);
          expect(copy.y + copy.height).toBeLessThan(action.y);
          expect(await card.evaluate(node =>
            node.scrollHeight <= node.clientHeight && node.scrollWidth <= node.clientWidth)).toBe(true);
          // The final scene zooms inside the illustration, behind the text and controls.
          if (step < 4) {
            expect(art.width).toBeGreaterThan(width / 2);
            expect(art.width).toBeCloseTo(art.height, 0);
            expect(art.x).toBeGreaterThanOrEqual(0);
            expect(art.x + art.width).toBeLessThanOrEqual(width);
            expect(art.y).toBeGreaterThanOrEqual(bar.y + bar.height);
            expect(art.y + art.height).toBeLessThan(copy.y);
          } else {
            expect(art.width).toBeGreaterThan(width);
          }
        }
      }
    });

    test('a swipe fades the current caption and reversing restores it', async ({ page }) => {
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
  for (let step = 1; step < 5; step++) {
    await page.locator('#onboarding-next').click();
    await expect(page.locator('#onboarding')).toHaveAttribute('data-step', String(step));
  }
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
    await expect(page.locator('.onboarding-card.is-current')).toHaveCSS('opacity', '1');
  }
  await page.getByRole('button', { name: 'Составить профиль', exact: true }).click();
  const offer = page.locator('#quiz-offer');
  await expect(offer).toBeVisible();
  // Track the order in which each part starts fading in, regardless of the animation API.
  const selectors = ['.quiz-chart', 'h1', 'p', 'footer'];
  const reveals = await offer.evaluate(async (panel, selectors) => {
    const intro = document.getElementById('onboarding');
    const parts = selectors.map(selector => panel.querySelector(selector));
    const faded = new Set();
    while (intro.dataset.view !== 'quiz' && faded.size < parts.length) {
      parts.forEach((part, i) => {
        const opacity = Number(getComputedStyle(part).opacity);
        if (opacity > 0 && opacity < 1) faded.add(selectors[i]);
      });
      await new Promise(requestAnimationFrame);
    }
    return [...faded];
  }, selectors);
  expect(reveals).toEqual(selectors);
  await expect(page.locator('#quiz-offer-title')).toBeFocused();
  for (const part of selectors) {
    await expect(offer.locator(part)).toHaveCSS('opacity', '1');
  }
  await expect(onboarding).toHaveAttribute('data-view', 'quiz');
  await page.locator('#quiz-offer-back').click();
  await expect(page.locator('#onboarding-next')).toBeFocused();
  await expect(onboarding).toBeVisible();
  await expect(onboarding).toHaveAttribute('data-view', 'focus');
  await expect(page.locator('#onboarding-entity')).toHaveCSS('opacity', '1');
  await expect(onboarding).toHaveAttribute('data-step', '4');
});

test('reduced motion changes cards and opens and returns from the quiz offer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const onboarding = page.locator('#onboarding');
  const entity = page.locator('#onboarding-entity');
  await expect(entity).toHaveAttribute('data-renderer', 'webgl');
  await expect(entity).toHaveCSS('opacity', '1');
  await page.locator('#onboarding-track').focus();
  const first = await entity.screenshot();
  await page.keyboard.press('ArrowRight');
  await expect(onboarding).toHaveAttribute('data-step', '1');
  const second = await entity.screenshot();
  expect(second.equals(first)).toBe(false);
  expect((await entity.screenshot()).equals(second)).toBe(true);
  for (let step = 2; step < 5; step++) {
    await page.locator('#onboarding-next').click();
    await expect(onboarding).toHaveAttribute('data-step', String(step));
  }
  await page.getByRole('button', { name: 'Составить профиль', exact: true }).click();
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
  await expect(card.locator('p')).toHaveText('Мы создаём упражнения вместе с психологами, опираясь на научные исследования');
  await drag(page, -140);
  await expect(reached).toHaveCount(1);
});

test('the public demo starts on card one even after completing onboarding', async ({ page, baseURL }) => {
  const site = 'http://demo.chatgpt.site';
  await page.route(site + '/**', route => {
    const { pathname, search } = new URL(route.request().url());
    return route.continue({ url: new URL(pathname + search, baseURL).href });
  });
  await page.goto(site);
  await expect(page.locator('#onboarding')).toBeVisible();
  const progress = JSON.stringify({ status: 'complete', step: 4 });
  await page.evaluate(value => localStorage.setItem('uptou-onboarding-progress', value), progress);
  await page.reload();
  await expect(page.locator('#onboarding')).toBeVisible();
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '1');
  expect(await page.evaluate(() => localStorage.getItem('uptou-onboarding-progress'))).toBe(progress);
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
