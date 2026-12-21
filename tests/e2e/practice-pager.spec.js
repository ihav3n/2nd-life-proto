import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ viewport: { width: 390, height: 844 } });

test('a short drag commits the practice shelf, a reversal cancels and a new drag can interrupt', async ({ page }) => {
  await openPractice(page);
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
  await expect.poll(async () => Number(await scroll.getAttribute('data-travel-ms'))).toBeGreaterThan(240);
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
  await openPractice(page);
  const scroll = page.locator('#practice-scroll');
  await scroll.focus();
  await page.keyboard.press('PageDown');
  await expect(scroll).toHaveJSProperty('scrollTop', 844);
  await page.keyboard.press('PageUp');
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
});

test('pressing during a shelf transition holds the current position before reversing', async ({ page }) => {
  await openPractice(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const practice = page.locator('#mode-selection');
  const scroll = page.locator('#practice-scroll');
  const tabs = page.locator('#space-tabs');
  await expect(scroll).toHaveCSS('overflow-y', 'hidden');

  await page.locator('#mode-open').evaluate(button => button.click());
  await page.waitForFunction(() => document.getElementById('practice-scroll').scrollTop > 120);
  await page.mouse.move(190, 400);
  await page.mouse.down();
  const top = () => scroll.evaluate(node => node.scrollTop);
  const grabbed = await top();
  expect(grabbed).toBeGreaterThan(0);
  expect(grabbed).toBeLessThan(844);
  await scroll.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }));
  expect(await top()).toBe(grabbed);
  await page.mouse.move(190, 475, { steps: 4 });
  await expect.poll(top).toBe(Math.max(0, grabbed - 75));
  await expect(practice).toHaveAttribute('data-paging', '');
  expect(await tabs.evaluate(node => getComputedStyle(node, '::after').backdropFilter)).toBe('none');
  await page.mouse.up();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await expect(practice).not.toHaveAttribute('data-paging', '');
});

test('the stand tunes and replays the catalogue transition in both directions', async ({ page }) => {
  await page.setViewportSize({ width: 1250, height: 900 });
  await page.goto('/?desk=1&scene=home&tool=motion');
  const replay = page.getByLabel('Повтор перехода');
  const duration = page.getByRole('slider', { name: 'Длительность перехода', exact: true });
  const practice = page.frameLocator('iframe').locator('#mode-selection');
  const scroll = practice.locator('#practice-scroll');

  await replay.selectOption('to-catalog');
  await expect(duration).toHaveValue('440');
  await duration.press('ArrowRight');
  const acceleration = page.getByRole('button', { name: 'Разгон', exact: true });
  await acceleration.press('ArrowUp');
  await expect(acceleration).toHaveAttribute('title', 'Разгон 0.33, 0.01');

  for (const [direction, end] of [['to-catalog', true], ['from-catalog', false]]) {
    await replay.selectOption(direction);
    await page.getByRole('button', { name: 'Воспроизвести', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Переход завершён' })).toBeVisible();
    expect(await scroll.evaluate((node, atEnd) => node.scrollTop === (atEnd ? node.scrollHeight - node.clientHeight : 0), end)).toBe(true);
    await expect(practice).not.toHaveAttribute('data-paging', '');
  }

  await page.reload();
  await replay.selectOption('from-catalog');
  await expect(duration).toHaveValue('450');
  await expect(acceleration).toHaveAttribute('title', 'Разгон 0.33, 0.01');
  await page.getByRole('button', { name: 'Сбросить настройки анимаций' }).click();
  await expect(duration).toHaveValue('440');
  await expect(acceleration).toHaveAttribute('title', 'Разгон 0.33, 0.00');
});
