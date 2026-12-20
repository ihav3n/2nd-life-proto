import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

async function expectCurrentTurn(stream, tolerance = 1) {
  await expect.poll(() => stream.evaluate(el =>
    Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThan(tolerance);
}

test.describe('reflection touch navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('pull down into history and swipe up to the draft', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Native swipe input uses CDP');
    await openPractice(page);
    await page.locator('[data-space="reflection"]').tap();
    await page.locator('#reflection-start').tap();
    const field = page.locator('#reflection-composer textarea');
    await field.fill('Коллеге');
    await page.locator('#reflection-composer .talk-send').tap();
    await field.fill('Мой черновик');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stream = page.locator('#reflection-stream');
    const list = page.locator('#reflection-archive ol');
    const turn = stream.locator('.reflection-turn');
    const session = await page.context().newCDPSession(page);
    const touch = (type, y) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: y === undefined ? [] : [{ x: 145, y }],
    });
    await touch('touchStart', 160);
    for (let y = 190; y <= 460; y += 30) await touch('touchMove', y);
    await expect(turn).toHaveCSS('opacity', /^0\./);
    await expect(list).toHaveCSS('opacity', /^0\./);
    for (let y = 490; y <= 670; y += 30) await touch('touchMove', y);
    await touch('touchEnd');
    await expect.poll(() => stream.evaluate(el => el.scrollTop)).toBe(0);
    await expect(list).toHaveCSS('opacity', '1');
    await expect(list.getByText('Коллеге')).toBeInViewport();
    await touch('touchStart', 670);
    for (let y = 640; y >= 160; y -= 30) await touch('touchMove', y);
    await touch('touchEnd');
    await expectCurrentTurn(stream);
    await expect(turn).toHaveCSS('opacity', '1');
    await expect(field).toHaveValue('Мой черновик');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(list).toHaveCSS('transform', 'none');
    await expect(list).toHaveCSS('transition-duration', '0s');
  });
});

test('reflection scrolls through completed turns without losing the current draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPractice(page);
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
  await expectCurrentTurn(stream);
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
  await expectCurrentTurn(stream);
  await expect(history.locator('li').last()).not.toBeInViewport();
  await field.fill('Мой черновик');
  await page.mouse.move(160, 240);
  await page.mouse.wheel(0, -750);
  await expect(history.locator('li').last()).toBeInViewport();
  await expect(send).not.toBeInViewport();
  await expect(history).not.toContainText('Мой черновик');
  await page.mouse.wheel(0, 900);
  // Wheel scrolling can rest a couple of CSS pixels short of a scripted scroll.
  await expectCurrentTurn(stream, 3);
  await expect(send).toBeInViewport({ ratio: 1 });
  await expect(field).toHaveValue('Мой черновик');
  await link.click();
  await page.locator('#reflection-archive-back').click();
  await expect(field).toBeInViewport();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Мой черновик');
  await link.click();
  await expect(history.locator('li').last()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expectCurrentTurn(stream);
  await link.click();
  await expect(send).not.toBeInViewport();
  await tab.click();
  await page.locator('#reflection-start').click();
  await expect(history.locator('li')).toHaveCount(3);
  await expectCurrentTurn(stream);
  await expect(send).toBeInViewport();
});

test('history opens on the latest answer and older exchanges remain reachable above the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  await page.locator('[data-space="reflection"]').click();
  await page.locator('#reflection-start').click();
  const stream = page.locator('#reflection-stream');
  const pairs = page.locator('#reflection-archive li');
  const field = page.locator('#reflection-composer textarea');
  const send = page.locator('#reflection-composer .talk-send');
  for (let i = 1; i <= 8; i++) {
    await field.fill(`Ответ ${i}`);
    await send.click();
  }
  await field.fill('Черновик');
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 300 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('#reflection-screen')).toHaveAttribute('data-talk-keyboard');
  await expectCurrentTurn(stream);
  await expect(stream).toHaveAttribute('data-long-history', '');
  await expect.poll(() => stream.evaluate(el => {
    const bottom = selector => el.querySelector(selector).getBoundingClientRect().bottom;
    const top = selector => el.querySelector(selector).getBoundingClientRect().top;
    const above = top('.talk-live .talk-message') - bottom('#reflection-archive-open');
    const below = top('.talk-send') - bottom('textarea');
    return above - below;
  })).toBeCloseTo(0, 0);
  await page.locator('#reflection-archive-open').focus();
  await page.keyboard.press('Enter');
  const back = page.locator('#reflection-archive-back');
  await expect(back).toBeFocused();
  await expect(back).toBeInViewport();
  await expect(pairs.last().getByText('Ответ 8')).toBeInViewport();
  await expect(pairs.first()).not.toBeInViewport();
  await page.mouse.move(120, 160);
  // Browsers can limit how far one wheel event moves. Scroll as a user would
  // until the beginning of the same scroll surface is reached.
  await expect.poll(async () => {
    await page.mouse.wheel(0, -4000);
    return stream.evaluate(node => node.scrollTop);
  }).toBe(0);
  await expect(pairs.first()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expectCurrentTurn(stream);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('Черновик');
});

test('preview keyboard and history are reachable after a reflection reply', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=reflection&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#reflection-start').click();
  const keyboard = phone.locator('#reflection-composer .talk-keyboard');
  const draft = phone.locator('#reflection-draft .talk-line');
  const placeholder = () => draft.evaluate(line => getComputedStyle(line, '::after').content);
  await expect(keyboard).toBeFocused();
  await expect(phone.getByRole('button', { name: 'Отмена', exact: true })).toHaveCount(0);
  await expect.poll(placeholder).toBe('"Ваш ответ"');
  await keyboard.click();
  await expect.poll(placeholder).toBe('none');
  await phone.locator('#reflection-composer .talk-send').click();
  await expect(phone.locator('#reflection-archive-back')).toHaveAttribute('inert', '');
  await phone.locator('#reflection-archive-open').click();
  await expect(phone.locator('#reflection-archive-open')).toHaveAttribute('inert', '');
  await expect(phone.locator('#reflection-archive-back')).not.toHaveAttribute('inert', '');
  const pair = phone.locator('#reflection-archive li');
  await expect(pair).toBeInViewport();
  await expect(pair).toContainText('Мне трудно отказывать');
  await phone.locator('#reflection-archive-back').click();
  await expect(keyboard).toBeInViewport();
  await expect.poll(placeholder).toBe('"Ваш ответ"');
  await keyboard.click();
  await phone.locator('#reflection-archive-open').click();
  await expect(phone.locator('#reflection-archive-back')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(keyboard).toBeInViewport();
  await expect(phone.locator('#reflection-draft')).toContainText('На работе');
});
