import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test('a short drag commits the practice shelf, a reversal cancels and a new drag can interrupt', async ({ page }) => {
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const scroll = page.locator('#practice-scroll');
  const move = y => page.mouse.move(190, y, { steps: 5 });
  const start = async () => {
    await page.mouse.move(190, 400);
    await page.mouse.down();
  };
  await start();
  await move(330);
  await expect(scroll).toHaveJSProperty('scrollTop', 70);
  await move(400);
  await page.mouse.up();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await start();
  await move(335);
  await scroll.evaluate(node => {
    const start = performance.now();
    function measure() {
      if (node.scrollTop < node.clientHeight - 1) return;
      node.dataset.travelMs = performance.now() - start;
      node.removeEventListener('scroll', measure);
    }
    node.addEventListener('scroll', measure);
  });
  await page.mouse.up();
  await expect(scroll).toHaveJSProperty('scrollTop', 844);
  await expect.poll(async () => Number(await scroll.getAttribute('data-travel-ms'))).toBeGreaterThan(480);
  await expect(page.locator('#case-carousel')).toHaveJSProperty('inert', false);
  await start();
  await move(475);
  await page.mouse.up();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await start();
  await move(470);
  await page.mouse.up();
  await start();
  await move(495);
  await page.mouse.up();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await page.mouse.wheel(0, 80);
  await expect(scroll).toHaveJSProperty('scrollTop', 844);
  await page.locator('.case-card[aria-hidden="false"] .case-start').click();
  await expect(page.locator('#call')).toBeVisible();
});

test('practice pages remain reachable from the keyboard with reduced motion', async ({ page }) => {
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  const scroll = page.locator('#practice-scroll');
  await scroll.focus();
  await page.keyboard.press('PageDown');
  await expect(scroll).toHaveJSProperty('scrollTop', 844);
  await page.keyboard.press('PageUp');
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
});
