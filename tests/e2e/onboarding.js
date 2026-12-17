import { expect } from '@playwright/test';

export async function openPractice(page) {
  await page.addInitScript(() => {
    // Keep the limited catalog of a returning user who skipped the old introduction.
    const key = 'uptou-onboarding-progress';
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify({ status: 'skipped', step: 0 }));
    }
  });
  await page.goto('/?plain=1');
  await expect(page.locator('#mode-selection')).toBeVisible();
}

export async function openQuizOffer(app) {
  for (let step = 1; step <= 5; step++) {
    await expect(app.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', String(step));
    await app.locator('#onboarding-next').click();
  }
  await expect(app.locator('#quiz-offer-title')).toBeFocused();
}
