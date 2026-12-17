import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test('dragging from Start moves only visible cases and leaves the action usable', async ({ page }) => {
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').tap();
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
