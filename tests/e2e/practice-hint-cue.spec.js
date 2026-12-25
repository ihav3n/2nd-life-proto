import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

async function startCase(page, guided = false) {
  await openPractice(page);
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  const card = page.locator('.case-card[aria-hidden="false"]');
  if (guided) await card.locator('.case-hints').tap();
  await card.locator('.case-start').tap();
  await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
}

test('the first turn introduces the hint without interrupting input or repeating after reload', async ({ page }) => {
  await startCase(page);
  const header = page.locator('.call-header');
  const cue = page.locator('#hint-cue');
  const input = page.locator('#practice-composer textarea');
  const button = page.locator('#hint-button');
  const position = await button.boundingBox();
  await expect(cue).toBeVisible();
  await expect(input).toBeFocused();
  await expect(button).toHaveAccessibleName('Подсказка');
  await expect(button).toHaveAccessibleDescription(/как начать ответ/);
  await expect(button).toHaveCSS('animation-name', 'none', { pseudo: 'after' });
  await expect(page.locator('.hint-backdrop')).toHaveCSS('transition-duration', '0s', { pseudo: 'before' });
  expect(await button.boundingBox()).toEqual(position);
  const label = await cue.boundingBox();
  expect(label.y + label.height).toBeLessThanOrEqual(position.y + position.height);
  expect(label.x + label.width).toBeLessThan(position.x);
  await input.fill('Хочу сказать');
  await expect(cue).toBeHidden();
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await expect(input).toBeFocused();
  await page.clock.install();
  await page.clock.fastForward(25000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await expect(input).toHaveValue('Хочу сказать');
  await page.reload();
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
  await page.clock.fastForward(1500);
  await expect(cue).toBeHidden();
});

test.describe('desktop stand', () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false });

  test('the stand has a separate introduction and dismisses it on the simulated keyboard', async ({ page }) => {
    await page.goto('/?desk=1&scene=dialogue&device=se');
    const phone = page.frameLocator('iframe');
    const cue = phone.locator('#hint-cue');
    const backdrop = phone.locator('.hint-backdrop');
    await expect(cue).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(phone.locator('#hint-button')).toHaveCSS('animation-name', 'hint-ring', { pseudo: 'after' });
    for (const pseudo of ['before', 'after']) {
      await expect(backdrop).toHaveCSS('backdrop-filter', /blur\(/, { pseudo });
      await expect(backdrop).toHaveCSS('mask-image', /radial-gradient/, { pseudo });
      await expect(backdrop).toHaveCSS('opacity', '1', { pseudo });
      await expect(backdrop).not.toHaveCSS('transition-duration', '0s', { pseudo });
    }
    await phone.locator('#practice-composer .talk-keyboard').click();
    await expect(cue).toBeHidden();
    await expect(backdrop).toHaveCSS('visibility', 'hidden', { pseudo: 'before' });
    await expect(backdrop).toHaveCSS('visibility', 'hidden', { pseudo: 'after' });
    expect(await page.evaluate(() => localStorage.getItem('uptou-practice-hint-seen'))).toBeNull();
    await expect(phone.locator('#practice-draft')).toContainText(/\S/);
  });
});

test('the label opens the regular hint and suppresses reminders for that turn', async ({ page }) => {
  await startCase(page, true);
  await page.locator('#hint-cue').tap();
  await expect(page.locator('#hint-dialog')).toBeVisible();
  await page.locator('#close-hint-button').tap();
  await expect(page.locator('#call')).toHaveAttribute('data-paused', 'false');
  await page.clock.install();
  await page.clock.fastForward(21000);
  await expect(page.locator('.call-header')).not.toHaveAttribute('data-hint-cue');
  await expect(page.locator('#practice-suggestions')).toBeVisible();
});

test('an idle reminder waits for an empty, active turn and only lights up once', async ({ page }) => {
  await page.clock.install();
  await startCase(page);
  const header = page.locator('.call-header');
  const input = page.locator('#practice-composer textarea');
  await expect(page.locator('#hint-cue')).toBeVisible();
  await page.clock.fastForward(6000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await input.fill('Черновик');
  await page.clock.fastForward(22000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await input.fill('');
  await page.clock.fastForward(15000);
  await page.locator('#exit-practice').tap();
  await page.clock.fastForward(21000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await page.locator('#resume-button').tap();
  await expect(page.locator('#call')).toHaveAttribute('data-paused', 'false');
  await page.clock.fastForward(16000);
  await input.tap();
  await page.clock.fastForward(18000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await page.clock.fastForward(2500);
  await expect(header).toHaveAttribute('data-hint-cue', 'idle');
  await expect(page.locator('#hint-cue')).toBeHidden();
  await expect(page.locator('.hint-backdrop')).toHaveCSS('opacity', '1', { pseudo: 'before' });
  await page.clock.fastForward(3500);
  await input.tap();
  await page.clock.fastForward(21000);
  await expect(header).not.toHaveAttribute('data-hint-cue');
  await input.fill('Давай договоримся.');
  await page.locator('#practice-composer .talk-send').tap();
  await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
  await page.clock.fastForward(20500);
  await expect(header).toHaveAttribute('data-hint-cue', 'idle');
  await input.fill('Мой ответ');
  await expect(header).not.toHaveAttribute('data-hint-cue');
});
