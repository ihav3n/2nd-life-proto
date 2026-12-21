import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

const centerY = locator => locator.evaluate(node => {
  const rect = node.getBoundingClientRect();
  return rect.y + rect.height / 2;
});

async function expectGlowAtSend(orb, send) {
  await expect.poll(async () => {
    const button = await send.boundingBox();
    return (await centerY(orb)) - (button.y + button.height);
  }).toBeCloseTo(0, 0);
}

async function expectBalancedTurn(screen) {
  await expect.poll(() => screen.evaluate(panel => {
    const controls = panel.querySelector('.talk-header, #reflection-archive-open:not([hidden])');
    const top = controls?.getBoundingClientRect().bottom ?? panel.querySelector('.talk-native').getBoundingClientRect().top;
    const prompt = panel.querySelector('.talk-live .talk-message').getBoundingClientRect();
    const answer = panel.querySelector('textarea').getBoundingClientRect();
    const send = panel.querySelector('.talk-send').getBoundingClientRect();
    const above = prompt.top - top;
    const below = send.top - answer.bottom;
    return {
      clear: above > 0 && answer.top > prompt.bottom && below > 0,
      difference: above - below,
    };
  })).toEqual({ clear: true, difference: expect.closeTo(0, 0) });
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await openPractice(page);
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
  const emptyInput = page.locator('#reflection-composer textarea:placeholder-shown');
  await expect(emptyInput).toHaveAttribute('placeholder', 'Ваш ответ');
  const send = page.locator('#reflection-composer .talk-send');
  // Mobile WebKit emulation doesn't display the OS keyboard. Model its visible area.
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(() => send.evaluate(button => button.getBoundingClientRect().bottom)).toBeLessThan(410);
  await input.fill('  ');
  await expect(send).toBeEnabled();
  await send.tap();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(page.locator('#reflection-transcript')).toContainText('С чего хочется начать');
  await input.fill('Непросто');
  await expect(emptyInput).toHaveCount(0);
  await input.press('Enter');
  await input.pressSequentially('сказать нет');
  await expect(input).toHaveValue('Непросто\nсказать нет');
  await expect(input).toHaveCSS('text-align', 'center');
  await send.tap();
  const transcript = page.locator('#reflection-transcript');
  await expect(transcript).not.toContainText('Непросто');
  await expect(transcript).not.toContainText('С чего хочется начать');
  await expect(transcript).toContainText('Кому вам было трудно отказать');
  await expect(input).toHaveValue('');
  await expect(emptyInput).toBeVisible();
  await expect(page.locator('#reflection-archive-open')).toBeVisible();
  await input.fill('Коллеге');
  await expectBalancedTurn(page.locator('#reflection-screen'));
  await page.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await tab.tap();
  await expect(page.locator('#reflection-screen')).toHaveAttribute('data-state', 'welcome');
  await expect(page.locator('#space-shell')).not.toHaveAttribute('data-reflection-lit');
  await expect(start).toBeVisible();
  await expect(input).toBeHidden();
  await start.tap();
  await expect(input).toBeFocused();
});

test('reopening the keyboard keeps the draft and send action inside the final visible area', async ({ page }) => {
  await page.locator('[data-space="reflection"]').tap();
  await page.locator('#reflection-start').tap();
  const screen = page.locator('#reflection-screen');
  const input = screen.locator('textarea');
  const send = screen.locator('.talk-send');
  const bottom = () => send.evaluate(node => node.getBoundingClientRect().bottom);
  await input.fill('Хочу поговорить');
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect.poll(bottom).toBeCloseTo(400, 0);
  await input.blur();
  await page.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(screen).not.toHaveAttribute('data-talk-keyboard');
  await input.tap();
  // Safari can finish panning after its last resize, with no viewport scroll event.
  await page.evaluate(async () => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 178 });
    visualViewport.dispatchEvent(new Event('resize'));
    await new Promise(requestAnimationFrame);
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 0 });
  });
  await expect.poll(bottom, { timeout: 2000 }).toBeCloseTo(400, 0);
  await expectBalancedTurn(screen);
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'scale', { configurable: true, value: 1.00001 });
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 390 });
    window.dispatchEvent(new Event('resize'));
  });
  await expect.poll(bottom).toBeCloseTo(380, 0);
  await expect(input).toHaveValue('Хочу поговорить');
  await send.tap();
  await expect(screen.locator('#reflection-archive-open')).toBeVisible();
  await expect(screen.locator('.talk-live')).toContainText('Кому вам было трудно отказать');
});

test('reflection dives through the drop and returns to the dark greeting', async ({ page }) => {
  const tab = page.locator('[data-space="reflection"]');
  await tab.tap();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const orb = page.locator('.mode-material');
  const initial = await orb.boundingBox();
  await page.locator('#reflection-start').tap();
  const depth = () => orb.evaluate(node => Number(node.style.getPropertyValue('--reflection-depth')));
  await expect.poll(depth).toBeGreaterThan(0);
  await expect.poll(depth).toBe(1);
  expect((await orb.boundingBox()).width).toBeGreaterThan(initial.width * 2);
  await tab.tap();
  await expect.poll(depth).toBe(0);
  await expect(page.locator('#space-shell')).not.toHaveAttribute('data-reflection-lit');
  await expect.poll(async () => (await orb.boundingBox()).width).toBeCloseTo(initial.width, 0);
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
  await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
  await input.blur();
  await expect(page.locator('#practice-composer textarea:placeholder-shown')).toBeVisible();
  await expect(input).toHaveAttribute('placeholder', 'Ваш ответ');
  await input.tap();
  await input.fill('Спроси меня в следующий раз.');
  await expect(page.locator('#practice-composer textarea:placeholder-shown')).toHaveCount(0);
  await page.locator('#practice-composer .talk-send').tap();
  await expect(page.locator('#call > .talk-input-flight')).toHaveCount(0);
  await expect(page.locator('#call .talk-live')).not.toContainText('Спроси меня в следующий раз.');
  await expect(page.locator('#mother-line')).toContainText('Она уже успела послушать');
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
  await input.fill('Не пересылай, пожалуйста.');
  await page.locator('#hint-button').tap();
  await expect(page.locator('#hint-dialog')).not.toContainText('Спроси меня в следующий раз.');
  await expect(page.locator('#hint-advice')).toContainText('Запись уже услышали');
  await page.locator('#close-hint-button').tap();
  await expect(page.locator('#hint-dialog')).toBeHidden();
  await expect(input).toHaveValue('Не пересылай, пожалуйста.');
  await page.locator('#hint-button').tap();
  const suggestion = page.locator('#hint-dialog .hint-reply').first();
  const suggested = (await suggestion.textContent()).replaceAll('\u00a0', ' ').replace(/…$/, ' ');
  await suggestion.tap();
  await expect(page.locator('#hint-dialog')).toBeHidden();
  await expect(input).toHaveValue(suggested);
  await expect(input).toBeFocused();
  expect(await input.evaluate(node => node.selectionStart)).toBe(suggested.length);
  await expect(page.locator('#mother-line')).toContainText('Она уже успела послушать');
  const edited = 'Попроси её удалить, пожалуйста.';
  await input.fill(edited);
  await page.locator('#practice-composer .talk-send').tap();
  await expect(page.locator('#mother-line')).toContainText('захочется спросить у неё совета');
  await page.locator('#hint-button').tap();
  await expect(page.locator('#hint-dialog')).not.toContainText(edited);
  await expect(page.locator('#hint-advice')).toContainText('Партнёр хочет и дальше советоваться');
  await page.locator('#close-hint-button').tap();
  await expect(page.locator('#hint-dialog')).toBeHidden();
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
    await expect(composer.locator('.talk-send')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 268 });
      Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 53 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    const send = composer.locator('.talk-send');
    await expect.poll(() => send.evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThan(321);
    const orb = page.locator('.mode-material');
    async function expectConversationArt() {
      if (mode === 'practice') {
        const anchor = page.locator('#presence');
        await expect.poll(async () => (await anchor.boundingBox()).width).toBeCloseTo(320 * 1.24, 0);
        await expect.poll(async () => Math.abs((await orb.boundingBox()).width
          - (await anchor.boundingBox()).width)).toBeLessThan(1);
        return expectGlowAtSend(orb, send);
      }
      await expect(page.locator('#space-shell')).toHaveAttribute('data-reflection-lit');
      await expect(input).toHaveCSS('color', 'rgb(20, 54, 73)');
      const rect = await orb.boundingBox();
      expect(rect.y).toBeLessThan(0);
      expect(rect.height + rect.y).toBeGreaterThan(568);
    }
    await expectConversationArt();
    await expect(input).toHaveCSS('text-shadow', 'none');
    expect(await input.evaluate(node => getComputedStyle(node, '::placeholder').textShadow)).toBe('none');
    await expect(input).toHaveAttribute('placeholder', 'Ваш ответ');
    await expect(send).toBeEnabled();
    await send.tap();
    await expect(input).toBeFocused();
    await input.fill('Мне важно');
    const heading = await page.locator('#mode-selection h1').evaluate(node => getComputedStyle(node).fontSize);
    await expect(input).toHaveCSS('font-size', heading);
    await expect(input).toHaveCSS('text-shadow', 'none');
    const answer = 'Первая строка\nВторая строка\n'.repeat(6);
    await input.fill(answer);
    await expectBalancedTurn(page.locator(mode === 'practice' ? '#call' : '#reflection-screen'));
    const box = await input.boundingBox();
    expect(box.y).toBeGreaterThan(53);
    expect(box.height).toBeGreaterThan(24);
    expect(box.y + box.height).toBeLessThan((await send.boundingBox()).y);
    const during = await composer.evaluate(async panel => {
      panel.querySelector('textarea').blur();
      const tracked = Boolean(panel.closest('[data-talk-keyboard]'));
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
      await new Promise(requestAnimationFrame);
      const bottom = panel.querySelector('.talk-send').getBoundingClientRect().bottom;
      delete visualViewport.offsetTop;
      visualViewport.dispatchEvent(new Event('scroll'));
      return { tracked, bottom };
    });
    expect(during.tracked).toBe(true);
    expect(during.bottom).toBeLessThan(450);
    await expect.poll(() => send.evaluate(node => node.getBoundingClientRect().bottom)).toBeGreaterThan(480);
    await expectConversationArt();
    await expect(input).toHaveValue(answer);
  });
}

for (const mode of ['practice', 'reflection']) {
  test(`${mode} streams the prompt without losing early input or showing a chat log`, async ({ page }) => {
    const practice = mode === 'practice';
    if (practice) {
      await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
    } else await page.locator('[data-space="reflection"]').tap();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator(practice ? '.case-card[aria-hidden="false"] .case-start' : '#reflection-start').tap();
    const screen = page.locator(practice ? '#call' : '#reflection-screen');
    const field = screen.locator('textarea');
    const send = screen.locator('.talk-send');
    await expect(field).toBeFocused();
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    // The short opening line can finish between Playwright commands. Read
    // the streaming glyphs, their layout and the controls in a single frame.
    const opening = await screen.evaluate(async panel => {
      const input = panel.querySelector('textarea');
      while (panel.dataset.phase !== 'user') {
        await new Promise(requestAnimationFrame);
        const prompt = panel.querySelector('.talk-live .talk-line');
        if (!prompt) continue;
        // Measure the centered line once its entrance translation has finished.
        if (prompt.closest('.talk-message').getAnimations().some(animation => animation.playState === 'running')) continue;
        const letters = [...prompt.querySelectorAll('.stream-character.is-visible')];
        const rects = letters.filter(letter => letter.textContent.trim()).map(letter => letter.getBoundingClientRect());
        const first = rects[0];
        if (!first) continue;
        const last = rects.findLast(rect => Math.abs(rect.top - first.top) < 1);
        const box = prompt.getBoundingClientRect();
        return {
          phase: panel.dataset.phase,
          x: (first.left + last.right) / 2,
          y: box.top + box.height / 2,
          promptShadow: getComputedStyle(prompt).textShadow,
          fieldShadow: getComputedStyle(input).textShadow,
          sendVisible: panel.querySelector('.talk-send').checkVisibility({ visibilityProperty: true }),
        };
      }
      throw new Error('The prompt finished without a visible typing frame');
    });
    expect(opening.phase).toBe('speaking');
    expect(opening.x).toBeCloseTo(195, 0);
    expect(opening.y).toBeCloseTo(205, 0);
    expect(opening.promptShadow).toBe('none');
    expect(opening.fieldShadow).toBe('none');
    expect(opening.sendVisible).toBe(false);
    await field.fill('Мне важно');
    await expect(send).toBeVisible();
    await expect(send).toBeEnabled();
    await expectBalancedTurn(screen);
    await expect(field).toHaveValue('Мне важно');
    await expect(screen.getByText('Вы', { exact: true })).toHaveCount(0);
    const size = () => field.evaluate(node => parseFloat(getComputedStyle(node).fontSize));
    const initial = await size();
    await field.fill('Мне важно, чтобы ты сначала спрашивал, можно ли переслать мои сообщения.');
    await expect.poll(size).toBeLessThan(initial);
    await expectBalancedTurn(screen);
    if (practice) {
      const flight = await send.evaluate(button => {
        const panel = button.closest('#call');
        const input = panel.querySelector('textarea');
        const source = input.getBoundingClientRect();
        button.click();
        const text = panel.querySelector('.talk-input-flight');
        const animation = text.getAnimations()[0];
        animation.currentTime = 0;
        const origin = text.getBoundingClientRect();
        animation.currentTime = animation.effect.getTiming().duration * .7;
        return {
          text: text.textContent,
          dx: origin.x - source.x,
          dy: origin.y - source.y,
          widthRatio: text.getBoundingClientRect().width / origin.width,
          opacity: Number(getComputedStyle(text).opacity),
        };
      });
      expect(flight.text).toContain('Мне важно, чтобы ты сначала спрашивал');
      expect(flight.dx).toBeCloseTo(0, 0);
      expect(flight.dy).toBeCloseTo(0, 0);
      expect(flight.widthRatio).toBeLessThan(.7);
      expect(flight.opacity).toBeLessThan(.7);
      await expect(screen.locator('.talk-input-flight')).toHaveCount(0);
    } else await send.tap();
    await expect(screen.locator('.talk-live')).not.toContainText('Мне важно');
    await expect(screen.locator('.talk-live .stream-character.is-visible').first()).toBeVisible();
  });
}

test('the practice entrance retargets the entity if the keyboard opens in flight', async ({ page }) => {
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  const orb = page.locator('.mode-material');
  const before = await orb.evaluate(node => {
    for (const animation of node.getAnimations()) {
      animation.pause();
      animation.currentTime = animation.effect.getTiming().duration * .45;
    }
    const anchor = document.querySelector('#presence').getBoundingClientRect();
    const initial = { width: anchor.width, y: anchor.y + anchor.height / 2 };
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 410 });
    visualViewport.dispatchEvent(new Event('resize'));
    return initial;
  });
  await expect(page.locator('#call')).toHaveAttribute('data-talk-keyboard', '');
  const target = await page.locator('#presence').boundingBox();
  expect(before.width).toBeGreaterThan(315);
  expect(target.width).toBeCloseTo(before.width, 0);
  expect(target.y + target.height / 2).toBeLessThan(before.y - 60);
  await expect.poll(() => orb.evaluate(node => node.getAnimations().length)).toBe(0);
  const after = await orb.boundingBox();
  expect(after.width).toBeCloseTo(target.width, 0);
  expect(after.y + after.height / 2).toBeCloseTo(target.y + target.height / 2, 0);
});

test('finishing practice keeps review actions separate and retry focuses the next draft', async ({ page }) => {
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  const input = page.locator('#practice-composer textarea');
  for (const reply of ['Мне важно доверие.', 'Попроси её удалить запись.', 'Давай сначала обсудим.']) {
    await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
    await input.fill(reply);
    await page.locator('#practice-composer .talk-send').tap();
  }
  await page.locator('#review-button').tap();
  const reflect = await page.locator('#reflect-review-button').boundingBox();
  const exit = await page.locator('#back-to-home-button').boundingBox();
  expect(exit.y + exit.height).toBeLessThanOrEqual(reflect.y);
  await expect(page.locator('#review')).not.toContainText('Давай сначала обсудим.');
  await expect(page.locator('#review-takeaway')).toHaveText('Мне важно решать, кто услышит моё голосовое.');
  await expect(page.locator('#review-title')).toBeFocused();
  const overflow = await page.locator('.review-scroll').evaluate(area => area.scrollWidth - area.clientWidth);
  expect(overflow).toBe(0);
  await page.locator('#restart-button').tap();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
});

test('review offers another phrase and a direct return to cases on a short phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('#mode-open').tap();
  await page.locator('.case-card[aria-hidden="false"] .case-start').tap();
  const last = 'Спроси меня перед пересылкой. '.repeat(12).trim();
  for (const reply of ['Для меня это важно.', 'Попроси удалить.', last]) {
    await expect(page.locator('#call')).toHaveAttribute('data-phase', 'user');
    await page.locator('#practice-composer textarea').fill(reply);
    await page.locator('#practice-composer .talk-send').tap();
  }
  await page.locator('#review-button').tap();
  const review = page.locator('#review');
  await expect(review).not.toContainText(last);
  const phrase = review.locator('#review-takeaway');
  const next = review.getByRole('button', { name: 'Другой вариант' });
  const buttonStyle = button => button.evaluate(node => {
    const { border, borderRadius } = getComputedStyle(node);
    const { height } = node.getBoundingClientRect();
    return { height, border, borderRadius };
  });
  await expect(next).toBeInViewport();
  expect(await buttonStyle(next)).toEqual(await buttonStyle(review.locator('#restart-button')));
  const bounds = await next.boundingBox();
  expect(bounds.x + bounds.width / 2).toBeCloseTo(160, 0);
  await expect(phrase).toHaveCSS('text-align', 'center');
  await next.tap();
  const second = 'Спроси меня, прежде чем пересылать мои сообщения.';
  await expect(phrase).toHaveText(second);
  await expect(next.locator('svg')).toHaveCount(0);
  await expect(review.getByRole('button', { name: /Скопировать/ })).toHaveCount(0);
  await next.tap();
  await expect(phrase).toHaveText('Мне важно решать, кто услышит моё голосовое.');
  const cases = review.getByRole('button', { name: 'К другим кейсам' });
  const reflect = await review.locator('#reflect-review-button').boundingBox();
  await expect(cases).toBeInViewport({ ratio: 1 });
  const casesBounds = await cases.boundingBox();
  expect(casesBounds.height).toBe(reflect.height);
  expect(casesBounds.y).toBeGreaterThanOrEqual(reflect.y + reflect.height);
  await cases.tap();
  await expect(page.locator('#case-carousel')).toBeFocused();
  await expect(page.locator('.case-card[aria-hidden="false"] .case-start')).toBeInViewport();
  await expect(phrase).toBeEmpty();
});
