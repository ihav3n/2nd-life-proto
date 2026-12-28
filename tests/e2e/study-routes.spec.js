import { expect, test } from '@playwright/test';

test('study links keep the selected contour inside the phone when changing scenes', async ({ page }) => {
  const phone = page.frameLocator('iframe');
  for (const [path, focus] of [['/study/a/', '1'], ['/study/b/', '0'], ['/', '1']]) {
    await page.goto(path + '?desk=1&scene=home');
    await expect(phone.locator('#mode-selection')).toBeVisible();
    await expect(phone.locator('.mode-material')).toHaveCSS('--orb-fallback-focus', focus);
    await page.locator('#preview-scene').selectOption('dialogue');
    await expect(phone.locator('#call')).toBeVisible();
    await expect(phone.locator('.mode-material')).toHaveCSS('--orb-fallback-focus', focus);
    expect(await phone.locator('#call').evaluate(() => location.pathname)).toBe(path);
    await expect(phone.locator('#hint-cue')).toBeVisible();
  }
});

test('existing study progress remains local to its variant on a phone', async ({ page }) => {
  await page.goto('/study/a/?plain=1');
  await page.evaluate(() => localStorage.setItem('emsi:/study/b/:uptou-onboarding-progress',
    JSON.stringify({ status: 'skipped', step: 0 })));
  await page.goto('/study/b/?plain=1');
  await expect(page.locator('#mode-selection')).toBeVisible();
  for (const path of ['/study/a/', '/']) {
    await page.goto(path + '?plain=1');
    await expect(page.locator('#onboarding')).toBeVisible();
  }
});

test('the desktop palette survives a return to A without changing B', async ({ page }) => {
  const color = page.getByLabel('HEX · Верхнее облачко · Основной');
  const scene = '?desk=1&tool=drop&scene=bubbles';
  await page.goto('/study/a/' + scene);
  const initial = await color.inputValue();
  await color.fill('#EF9812');
  await page.goto('/study/b/' + scene);
  await expect(color).toHaveValue(initial);
  await page.goto('/study/a/' + scene);
  await expect(color).toHaveValue('#EF9812');
});
