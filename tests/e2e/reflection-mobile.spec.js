import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').tap();
  await expect(page.locator('.talk-keyboard, .talk-composer .talk-reply')).toHaveCount(0);
});

test('reflection focuses on the opening tap, sends a typed message and returns to the greeting', async ({ page }) => {
  const tab = page.locator('[data-space="reflection"]');
  const input = page.locator('#reflection-composer input');
  await tab.tap();
  const start = page.locator('#reflection-start');
  await start.evaluate(button => {
    button.addEventListener('click', () => {
      button.dataset.focusedOnTap = String(document.activeElement.matches('#reflection-composer input'));
    }, { once: true });
  });
  await start.tap();
  await expect(start).toHaveAttribute('data-focused-on-tap', 'true');
  await expect(input).toBeFocused();
  await expect(page.locator('#reflection-screen')).toHaveAttribute('data-state', 'chat');
  const send = page.locator('#reflection-composer .talk-send');
  // Mobile WebKit emulation doesn't display the OS keyboard. Model its visible area.
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(() => send.evaluate(button => button.getBoundingClientRect().bottom)).toBeLessThan(410);
  await input.fill('  ');
  await expect(send).toBeDisabled();
  await input.fill('Непросто сказать нет');
  await send.tap();
  const transcript = page.locator('#reflection-transcript');
  await expect(transcript).toContainText('Непросто сказать нет');
  await expect(transcript).toContainText('Кому вам было трудно отказать');
  await expect(input).toHaveValue('');
  await page.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await tab.tap();
  await expect(page.locator('#reflection-screen')).toHaveAttribute('data-state', 'welcome');
  await expect(start).toBeVisible();
  await expect(input).toBeHidden();
  await start.tap();
  await expect(input).toBeFocused();
});

test('practice accepts a native keyboard reply and continues the scenario', async ({ page }) => {
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  const input = page.locator('#practice-composer input');
  await expect(input).toBeFocused();
  await input.fill('Спроси меня в следующий раз.');
  await input.press('Enter');
  await expect(page.locator('#call .talk-live')).toContainText('Спроси меня в следующий раз.');
  await expect(page.locator('#mother-line')).toContainText('Она уже успела послушать');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await page.locator('#exit-practice').tap();
  await page.locator('#pause-home-button').tap();
  await expect(page.locator('#call')).toBeHidden();
});
