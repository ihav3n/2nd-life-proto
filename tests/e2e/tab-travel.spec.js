import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ viewport: { width: 393, height: 690 }, reducedMotion: 'no-preference' });

const fadeOpacity = locator => locator.evaluate(node => Number(getComputedStyle(node, '::before').opacity));

test('portrait controls stay above scrolling metrics and the top fade follows the scroll', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('uptou-profile-portrait', JSON.stringify({
    metrics: { u: 83, eq: 79, sg: 69, tp: 58, sm: 71, au: 87 },
  })));
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
  const profile = page.locator('#profile-screen');
  const heading = profile.locator('.profile-heading');
  const start = await heading.boundingBox();
  await expect.poll(() => fadeOpacity(heading)).toBe(0);
  await profile.evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect.poll(() => fadeOpacity(heading)).toBe(1);
  expect((await heading.boundingBox()).y).toBe(start.y);
  await expectAlignedPortrait(page);
  await expect(profile.locator('#profile-edit-button')).toBeInViewport({ ratio: 1 });
  await expect(profile.locator('.profile-login')).toBeInViewport({ ratio: 1 });
  await profile.evaluate(node => { node.scrollTop = 0; });
  await expect.poll(() => fadeOpacity(heading)).toBe(0);
});

test('the shelf follows tab swipes, including cancellation and a return from reflection', async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await openPractice(page);
  const shell = page.locator('#space-shell');
  const tabs = page.locator('#space-tabs');
  const practice = page.locator('#mode-selection');
  const scroll = page.locator('#practice-scroll');
  expect(await fadeOpacity(tabs)).toBe(0);
  await page.locator('#mode-open').click();
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBe(690);
  await expect.poll(() => fadeOpacity(tabs)).toBeGreaterThan(0);
  const shelfFade = await fadeOpacity(tabs);
  const box = await tabs.boundingBox();
  expect(690 - box.y - box.height).toBeLessThanOrEqual(34);
  const y = box.y + box.height / 2;
  await page.mouse.move(196, y);
  await page.mouse.down();
  await page.mouse.move(110, y, { steps: 5 });
  const opacity = await practice.evaluate(node => Number(getComputedStyle(node).opacity));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  expect(await fadeOpacity(tabs)).toBeLessThan(shelfFade);
  await expect(page.locator('#reflection-screen')).toHaveJSProperty('inert', true);
  await page.mouse.move(196, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#reflection-screen')).toBeHidden();
  await expect(practice).toHaveCSS('opacity', '1');
  await expect.poll(() => fadeOpacity(tabs)).toBe(shelfFade);
  await page.mouse.down();
  await page.mouse.move(70, y, { steps: 6 });
  await page.mouse.up();
  await expect(shell).toHaveAttribute('data-view', 'reflection');
  expect(await fadeOpacity(tabs)).toBe(0);
  await page.locator('[data-space="practice"]').click();
  await expect(shell).toHaveAttribute('data-view', 'chooser');
  await expect(scroll).toHaveJSProperty('scrollTop', 690);
  await page.locator('[data-space="profile"]').click();
  await expect(shell).toHaveAttribute('data-view', 'profile');
  expect(await fadeOpacity(tabs)).toBe(0);
  await expect(page.locator('#profile-empty .portrait-model svg')).toBeVisible();
  await expect(page.locator('.mode-material[data-portrait-plane="1"] canvas')).toBeVisible();
  await page.locator('[data-space="practice"]').click();
  await expect(shell).toHaveAttribute('data-view', 'chooser');
  await expect(scroll).toHaveJSProperty('scrollTop', 690);
  await page.locator('.case-card[aria-hidden="false"] .case-start').click();
  await expect(page.locator('#call')).toBeVisible();
});

async function expectAlignedPortrait(page) {
  await expect.poll(() => page.evaluate(() => {
    const art = document.querySelector('.mode-material').getBoundingClientRect();
    const grid = [...document.querySelectorAll('#profile-screen .portrait-model svg')]
      .find(node => node.getClientRects().length)?.getBoundingClientRect();
    if (!grid) return Infinity;
    return Math.max(Math.abs(grid.x - art.x), Math.abs(grid.y - art.y), Math.abs(grid.width - art.width));
  })).toBeLessThan(1);
}

test('one drop follows a profile swipe, cancellation and return to practice', async ({ page }) => {
  await openPractice(page);
  const art = page.locator('.mode-material');
  const canvas = await art.locator('canvas').elementHandle();
  await expect(art).toHaveCSS('opacity', '1');
  await page.mouse.move(45, 340);
  await page.mouse.down();
  await page.mouse.move(178, 340, { steps: 5 });
  const amount = Number(await art.getAttribute('data-portrait-plane'));
  expect(amount).toBeGreaterThan(0);
  expect(amount).toBeLessThan(1);
  await expectAlignedPortrait(page);
  await expect(art).toHaveCSS('opacity', '1');
  await page.mouse.move(45, 340, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#profile-screen')).toBeHidden();
  await expect(art).toHaveAttribute('data-portrait-plane', '0');
  await page.mouse.down();
  await page.mouse.move(280, 340, { steps: 6 });
  await page.mouse.up();
  await expect(art).toHaveAttribute('data-portrait-plane', '1');
  await expectAlignedPortrait(page);
  const field = page.locator('#profile-empty emsi-thermal');
  await expect(art).toHaveCSS('clip-path', await field.evaluate(node => getComputedStyle(node).clipPath));
  await expect(field.locator('canvas')).toBeHidden();
  await expect(art).toHaveCSS('opacity', '1');
  expect(await canvas.evaluate(node => node.isConnected)).toBe(true);
  await page.locator('[data-space="practice"]').click();
  await expect(art).toHaveAttribute('data-portrait-plane', '0');
  await expect(art).toHaveCSS('clip-path', 'none');
  expect(await canvas.evaluate(node => node.isConnected)).toBe(true);
});
