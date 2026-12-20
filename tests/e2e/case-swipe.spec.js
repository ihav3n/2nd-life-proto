import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('dragging from Start moves only visible cases and leaves the action usable', async ({ page }) => {
  await openPractice(page);
  await page.locator('#mode-open').tap();
  const stage = page.locator('#case-carousel');
  await expect(stage).toHaveJSProperty('inert', false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const active = stage.locator('.case-card[aria-hidden="false"]');
  const start = active.locator('.case-start');
  const box = await start.boundingBox();
  const y = box.y + box.height / 2;
  const distant = stage.locator('.case-card').nth(3);
  const before = await distant.getAttribute('style');
  const blur = () => page.locator('#space-tabs').evaluate(node => getComputedStyle(node, '::after').backdropFilter);
  const restingBlur = await blur();
  await page.mouse.move(300, y);
  await page.mouse.down();
  await page.mouse.move(90, y, { steps: 6 });
  expect(await distant.getAttribute('style')).toBe(before);
  expect(await blur()).toBe('none');
  // A tilted card extends below the carousel while the finger is down.
  await expect(stage).toHaveCSS('overflow-y', 'visible');
  await expect(active.locator('.case-motif')).toHaveCSS('will-change', /opacity/);
  await page.mouse.up();
  await expect(active.locator('h2')).toHaveText('«Я ухожу»');
  expect(await blur()).toBe(restingBlur);
  await expect(page.locator('#call')).toBeHidden();

  await page.mouse.down();
  await page.mouse.move(300, y, { steps: 6 });
  await page.mouse.up();
  await expect(active.locator('h2')).toHaveText('Личная переписка');
  await start.tap();
  await expect(page.locator('#call')).toBeVisible();
});

test('a second drag catches the moving case without snapping back', async ({ page }) => {
  await openPractice(page);
  await page.locator('#mode-open').tap();
  const stage = page.locator('#case-carousel');
  const first = stage.locator('.case-card').first();
  await expect(stage).toHaveJSProperty('inert', false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await stage.focus();
  await first.evaluate(async card => {
    // Sample before the next paint, even on a slow software renderer.
    card.closest('#case-carousel').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const turn = card.getAnimations().find(a => a.effect.getKeyframes()[0].transform);
    turn.pause();
    await turn.ready;
    turn.currentTime = turn.effect.getTiming().duration * .45;
  });
  const left = async () => (await first.boundingBox()).x;
  const before = await left();
  expect(before).toBeLessThan(-60);
  await page.mouse.move(100, 400);
  await page.mouse.down();
  expect(Math.abs(await left() - before)).toBeLessThan(2);
  await page.mouse.move(245, 400, { steps: 5 });
  await page.mouse.up();
  await expect(stage).not.toHaveAttribute('data-swiping', '');
  await expect(first).toHaveAttribute('aria-hidden', 'false');
});
