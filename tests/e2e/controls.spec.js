import { expect, test } from '@playwright/test';
import { openQuizOffer } from './onboarding.js';

async function flatActionStyle(button) {
  await expect(button).toBeVisible();
  const action = await button.evaluate(node => {
    const style = getComputedStyle(node);
    return {
      height: node.offsetHeight,
      font: style.fontFamily,
      size: style.fontSize,
      leading: style.lineHeight,
      weight: style.fontWeight,
      spacing: style.letterSpacing,
      casing: style.textTransform,
      color: style.color,
      fill: style.backgroundColor,
      image: style.backgroundImage,
      overlay: getComputedStyle(node, '::after').content,
      backdrop: style.backdropFilter,
      radius: style.borderRadius,
      shadow: style.boxShadow,
    };
  });
  expect(action).toMatchObject({ image: 'none', overlay: 'none', backdrop: 'none', shadow: 'none' });
  return action;
}

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`primary actions match onboarding at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?plain=1');
    const next = page.locator('#onboarding-next');
    const primary = await flatActionStyle(next);
    expect(primary).toMatchObject({ height: 53, fill: 'rgb(238, 236, 232)', color: 'rgb(0, 0, 0)' });
    const bottomGap = button => button.evaluate(node => innerHeight - node.getBoundingClientRect().bottom);
    expect(await bottomGap(next)).toBeCloseTo(16, 0);
    for (let step = 0; step < 5; step++) await next.press('Enter');
    const offer = page.locator('#quiz-start');
    expect(await flatActionStyle(offer)).toEqual(primary);
    expect(await bottomGap(offer)).toBeCloseTo(16, 0);
    await offer.click();
    for (let step = 1; step <= 6; step++) {
      await expect(page.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
      const answer = page.locator('#quiz-answers button').first();
      if (step === 1) expect((await flatActionStyle(answer)).height).toBeGreaterThanOrEqual(50);
      await answer.click();
    }
    const done = page.locator('#quiz-done');
    expect(await flatActionStyle(done)).toEqual(primary);
    expect(await bottomGap(done)).toBeCloseTo(16, 0);
  });
}

test('practice and quiz answers share the same visual treatment', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  await openQuizOffer(page);
  await page.locator('#quiz-start').click();
  await page.mouse.move(0, 0);
  const choice = await flatActionStyle(page.locator('#quiz-answers button').first());
  await page.locator('.quiz-skip').click();
  await page.locator('#mode-open').click();
  const card = page.locator('.case-card[aria-hidden="false"]');
  await card.locator('.case-hints').click();
  await card.locator('.case-start').click();
  await page.mouse.move(0, 0);
  const reply = await flatActionStyle(page.locator('#practice-suggestions .case-phrase').first());
  expect(reply.height).toBeGreaterThanOrEqual(choice.height);
  expect(reply).toEqual({ ...choice, height: reply.height });
  expect(await flatActionStyle(page.locator('#custom-reply'))).toEqual({
    ...reply, fill: 'rgba(0, 0, 0, 0)',
  });
});

test('only case actions use the compact primary size in practice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const primary = await flatActionStyle(page.locator('#onboarding-next'));
  await openQuizOffer(page);
  await page.locator('#quiz-offer .quiz-close').click();
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await expect(page.locator('#case-carousel')).toHaveJSProperty('inert', false);
  const start = page.locator('.case-card[aria-hidden="false"] .case-start');
  expect(await flatActionStyle(start)).toEqual({ ...primary, height: 48 });
  await start.click();
  expect(await flatActionStyle(page.locator('#practice-composer .talk-send'))).toEqual(primary);
  expect((await flatActionStyle(page.locator('#hint-button'))).height).toBe(48);

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=dialogue&device=se');
  const composer = page.frameLocator('iframe').locator('#practice-composer');
  expect(await flatActionStyle(composer.locator('.talk-send'))).toEqual(primary);
});

test('keyboard focus follows the current card and reduced motion keeps presses still', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?plain=1');

  await expect(page.locator('#onboarding-track')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#onboarding-track')).toBeFocused();
  const cards = page.locator('.onboarding-card');
  await expect(cards.nth(0)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowRight');
  await expect(cards.nth(1)).toHaveCSS('outline-style', 'solid');
  await expect(cards.nth(0)).toHaveCSS('outline-style', 'none');

  // macOS WebKit can skip buttons during Tab navigation.
  const next = page.locator('#onboarding-next');
  await next.focus();
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS('outline-style', 'solid');
  await page.keyboard.down('Space');
  await expect(next).toHaveCSS('scale', 'none');
  await expect(next).toHaveCSS('transform', 'none');
  await flatActionStyle(next);
  await page.keyboard.up('Space');
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '3');
});

test('primary actions stay flat on hover and press while retaining motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?plain=1');
  const next = page.locator('#onboarding-next');
  await next.hover();
  await expect(next).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await flatActionStyle(next);
  await page.mouse.down();
  await expect(next).toHaveCSS('scale', '0.985');
  await expect(next).toHaveCSS('background-color', 'rgb(214, 212, 209)');
  await flatActionStyle(next);
  await page.mouse.up();
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '2');
});

test('profile and signup actions stay flat with distinct primary and secondary fills', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const primary = await flatActionStyle(page.locator('#onboarding-next'));
  await openQuizOffer(page);
  await page.locator('#quiz-offer .quiz-close').click();
  const profile = page.locator('[data-space="profile"]');
  await flatActionStyle(profile);
  await profile.click();
  const start = page.locator('#profile-start-quiz');
  expect(await flatActionStyle(start)).toEqual(primary);
  const button = await start.boundingBox();
  const tabs = await page.locator('#space-tabs').boundingBox();
  expect(tabs.y - button.y - button.height).toBeCloseTo(16, 0);
  const login = page.locator('.profile-login');
  expect((await flatActionStyle(login)).height).toBe(48);
  await login.click();

  const providers = page.locator('.signup-providers > button');
  expect(await flatActionStyle(providers.first())).toEqual(primary);
  for (const provider of [providers.nth(1), providers.nth(2)]) {
    expect(await flatActionStyle(provider)).toMatchObject({
      height: 53, fill: 'rgb(21, 21, 24)', color: 'rgb(239, 238, 236)',
    });
  }
  await flatActionStyle(page.locator('.signup-consent > button').first());
  await providers.first().click();
  expect(await flatActionStyle(page.locator('#signup .primary-button'))).toEqual(primary);
});

test('desktop reflection keeps the preview status and hovered send action readable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=reflection&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#reflection-start').click();
  await expect(page.locator('.preview-device')).toHaveAttribute('data-light-status');
  const send = phone.locator('#reflection-composer .talk-send');
  await send.hover();
  await expect(send).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(send).toHaveCSS('background-color', 'rgb(33, 77, 100)');
  await flatActionStyle(send);
  await page.mouse.down();
  await expect(send).toHaveCSS('background-color', 'rgb(14, 41, 57)');
  expect((await flatActionStyle(send)).color).toBe('rgb(255, 255, 255)');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect(phone.locator('#reflection-composer .talk-cancel')).toHaveCount(0);
  await send.press('Escape');
  await phone.locator('#reflection-composer .talk-reply').click();
  await phone.locator('#reflection-transcript').click({ position: { x: 10, y: 20 } });
  await expect(send).toBeHidden();
  await phone.locator('[data-space="reflection"]').click();
  await expect(page.locator('.preview-device')).not.toHaveAttribute('data-light-status');
});

test('touch focus stays quiet on the practice scroll, hint and pause controls', async ({ page }) => {
  await page.goto('/?desk=1&scene=cases');
  const app = page.frameLocator('iframe');
  const scroll = app.locator('#practice-scroll');
  const exit = app.locator('#exit-practice');
  await scroll.focus();
  await expect(scroll).toHaveCSS('outline-style', 'none');
  await app.locator('.case-card:not([inert]) .case-hints').click();
  await app.locator('.case-card:not([inert]) .case-start').click();
  await expect(exit).toBeFocused();
  await expect(exit).toHaveCSS('outline-style', 'none');
  await app.locator('#hint-button').click();
  await expect(app.locator('#close-hint-button')).toHaveCSS('outline-style', 'none');
  await app.locator('#close-hint-button').click();
  await exit.click();
  const leave = app.locator('#pause-home-button');
  const resume = app.locator('#resume-button');
  const restart = app.locator('#reset-button');
  await expect(resume).toBeFocused();
  await expect(leave).toHaveCSS('background-color', 'rgb(238, 236, 232)');
  await expect(resume).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(resume).toHaveCSS('border-top-width', '1px');
  await expect(restart).toHaveCSS('border-top-width', '0px');
  const bounds = node => node.evaluate(el => el.getBoundingClientRect().toJSON());
  const primaryBox = await bounds(leave);
  const secondaryBox = await bounds(resume);
  expect(secondaryBox).toMatchObject({ x: primaryBox.x, width: primaryBox.width, height: primaryBox.height });
  expect(secondaryBox.top).toBeGreaterThan(primaryBox.bottom);
  expect((await bounds(restart)).top - secondaryBox.bottom).toBeGreaterThan(secondaryBox.top - primaryBox.bottom);
  await expect(app.locator('#resume-button')).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('Tab');
  await expect(app.locator('#reset-button')).toBeFocused();
  await expect(app.locator('#reset-button')).toHaveCSS('outline-style', 'solid');
});
