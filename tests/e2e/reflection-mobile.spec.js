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
  const input = page.locator('#reflection-composer textarea');
  await tab.tap();
  const start = page.locator('#reflection-start');
  await start.evaluate(button => {
    button.addEventListener('click', () => {
      button.dataset.focusedOnTap = String(document.activeElement.matches('#reflection-composer textarea'));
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
  await input.fill('Непросто');
  await input.press('Enter');
  await input.pressSequentially('сказать нет');
  await expect(input).toHaveValue('Непросто\nсказать нет');
  await expect(input).toHaveCSS('text-align', 'center');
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
  const start = page.locator('.case-card[aria-hidden="false"] .case-start');
  await start.evaluate(button => {
    button.addEventListener('click', () => {
      button.dataset.focusedOnTap = String(document.activeElement.matches('#practice-composer textarea'));
    }, { once: true });
  });
  await start.tap();
  await expect(start).toHaveAttribute('data-focused-on-tap', 'true');
  const input = page.locator('#practice-composer textarea');
  await expect(input).toBeFocused();
  await input.fill('Спроси меня в следующий раз.');
  await page.locator('#practice-composer .talk-send').tap();
  await expect(page.locator('#call .talk-live')).toContainText('Спроси меня в следующий раз.');
  await expect(page.locator('#mother-line')).toContainText('Она уже успела послушать');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await page.locator('#exit-practice').tap();
  await page.locator('#pause-home-button').tap();
  await expect(page.locator('#call')).toBeHidden();
});

for (const mode of ['reflection', 'practice']) {
  test(`${mode} keeps a multiline draft above the keyboard on a short phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    if (mode === 'reflection') {
      await page.locator('[data-space="reflection"]').tap();
      await page.locator('#reflection-start').tap();
      await expect(page.locator('#reflection-screen')).toHaveAttribute('data-state', 'chat');
    } else {
      await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
      await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
    }
    const composer = page.locator(`#${mode}-composer`);
    const input = composer.locator('textarea');
    await expect(input).toBeFocused();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 268 });
      Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 53 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    const send = composer.locator('.talk-send');
    await expect.poll(() => send.evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThan(321);
    const answer = 'Первая строка\nВторая строка\n'.repeat(6);
    await input.fill(answer);
    const box = await input.boundingBox();
    expect(box.y).toBeGreaterThan(53);
    expect(box.height).toBeGreaterThan(24);
    expect(box.y + box.height).toBeLessThan((await send.boundingBox()).y);
    await input.blur();
    await expect(page.locator('[data-talk-keyboard]')).toHaveCount(1);
    const during = await send.evaluate(async node => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
      await new Promise(requestAnimationFrame);
      const bottom = node.getBoundingClientRect().bottom;
      delete visualViewport.offsetTop;
      visualViewport.dispatchEvent(new Event('scroll'));
      return bottom;
    });
    expect(during).toBeLessThan(450);
    await expect.poll(() => send.evaluate(node => node.getBoundingClientRect().bottom)).toBeGreaterThan(480);
    await expect(input).toHaveValue(answer);
  });
}
