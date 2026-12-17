import { expect, test } from '@playwright/test';

test('reflection scrolls through completed turns without losing the current draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  const tab = page.locator('[data-space="reflection"]');
  await tab.click();
  await page.locator('#reflection-start').click();
  const stream = page.locator('#reflection-stream');
  const history = page.locator('#reflection-archive');
  const link = page.locator('#reflection-archive-open');
  const field = page.locator('#reflection-composer textarea');
  const send = page.locator('#reflection-composer .talk-send');
  await expect(link).toBeHidden();
  await expect(history).toBeHidden();
  for (const answer of ['Мне трудно отказать', 'Коллеге', 'Могу помочь завтра']) {
    await field.fill(answer);
    await send.click();
  }
  await expect(history.locator('li')).toHaveCount(3);
  await expect(history.locator('.talk-line')).toHaveText([
    'С чего хочется начать?', 'Мне трудно отказать',
    'Кому вам было трудно отказать в последний раз?', 'Коллеге',
    'Что вам тогда хотелось ему ответить?', 'Могу помочь завтра',
  ]);
  await expect(history).not.toBeInViewport();
  await field.fill('Мой черновик');
  await page.mouse.move(160, 240);
  await page.mouse.wheel(0, 750);
  await expect(history.locator('li').first()).toBeInViewport();
  await expect(send).not.toBeInViewport();
  await expect(history).not.toContainText('Мой черновик');
  await page.locator('#reflection-archive-back').click();
  await expect(field).toBeInViewport();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Мой черновик');
  await link.click();
  await expect(history.locator('li').last()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect.poll(() => stream.evaluate(el => el.scrollTop)).toBe(0);
  await tab.click();
  await page.locator('#reflection-start').click();
  await expect(history.locator('li')).toHaveCount(3);
  await expect(send).toBeInViewport();
});

test('preview keyboard and history are reachable after a reflection reply', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=reflection&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#reflection-start').click();
  const keyboard = phone.locator('#reflection-composer .talk-keyboard');
  await keyboard.click();
  await phone.locator('#reflection-composer .talk-send').click();
  await phone.locator('#reflection-archive-open').click();
  const pair = phone.locator('#reflection-archive li');
  await expect(pair).toBeInViewport();
  await expect(pair).toContainText('Мне трудно отказывать');
  await phone.locator('#reflection-archive-back').click();
  await expect(keyboard).toBeInViewport();
});
