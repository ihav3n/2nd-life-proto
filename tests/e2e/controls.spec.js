import { expect, test } from '@playwright/test';
import { openQuizOffer } from './onboarding.js';

async function actionStyle(button) {
  await expect(button).toBeVisible();
  return button.evaluate(node => {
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
      glass: style.backgroundImage,
      edge: getComputedStyle(node, '::after').backgroundImage,
      radius: style.borderRadius,
      shadow: style.boxShadow,
    };
  });
}

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`primary actions match onboarding at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/?plain=1');
    const next = page.locator('#onboarding-next');
    const primary = await actionStyle(next);
    expect(primary.height).toBe(53);
    expect(primary.glass).toContain('radial-gradient');
    const bottomGap = button => button.evaluate(node => innerHeight - node.getBoundingClientRect().bottom);
    expect(await bottomGap(next)).toBeCloseTo(16, 0);
    for (let step = 0; step < 5; step++) await next.press('Enter');
    const offer = page.locator('#quiz-start');
    expect(await actionStyle(offer)).toEqual(primary);
    expect(await bottomGap(offer)).toBeCloseTo(16, 0);
    await offer.click();
    for (let step = 1; step <= 6; step++) {
      await expect(page.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
      await page.locator('#quiz-answers button').first().click();
    }
    const done = page.locator('#quiz-done');
    expect(await actionStyle(done)).toEqual(primary);
    expect(await bottomGap(done)).toBeCloseTo(16, 0);
  });
}

test('only case actions use the compact primary size in practice', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const primary = await actionStyle(page.locator('#onboarding-next'));
  await openQuizOffer(page);
  await page.locator('#quiz-offer .quiz-close').click();
  await page.locator('#practice-scroll').evaluate(scroll => { scroll.scrollTop = scroll.scrollHeight; });
  await expect(page.locator('#case-carousel')).toHaveJSProperty('inert', false);
  const start = page.locator('.case-card[aria-hidden="false"] .case-start');
  expect(await actionStyle(start)).toEqual({ ...primary, height: 48 });
  await start.click();
  expect(await actionStyle(page.locator('#practice-composer .talk-send'))).toEqual(primary);

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=dialogue&device=se');
  const composer = page.frameLocator('iframe').locator('#practice-composer');
  expect(await actionStyle(composer.locator('.talk-send'))).toEqual(primary);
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
  await page.keyboard.down('Space');
  await expect(next).toHaveCSS('scale', 'none');
  await expect(next).toHaveCSS('transform', 'none');
  await page.keyboard.up('Space');
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '3');
});

test('glass edges stay inside the controls and leave text actions plain', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  const primary = await actionStyle(page.locator('#onboarding-next'));
  await openQuizOffer(page);
  await page.locator('#quiz-offer .quiz-close').click();
  const profile = page.locator('[data-space="profile"]');
  await expect(profile).toHaveCSS('background-image', 'none');
  await profile.click();
  const start = page.locator('#profile-start-quiz');
  expect(await actionStyle(start)).toEqual(primary);
  const button = await start.boundingBox();
  const tabs = await page.locator('#space-tabs').boundingBox();
  expect(tabs.y - button.y - button.height).toBeCloseTo(16, 0);
  await page.locator('.profile-login').click();

  const providers = page.locator('.signup-providers > button');
  expect(await actionStyle(providers.first())).toEqual(primary);
  for (const button of [providers.first(), providers.nth(1)]) {
    const edge = await button.evaluate(node => {
      const style = getComputedStyle(node, '::after');
      return {
        image: style.backgroundImage,
        mask: style.maskComposite,
        pointerEvents: style.pointerEvents,
        radius: style.borderRadius,
        buttonRadius: getComputedStyle(node).borderRadius,
      };
    });
    expect(edge.image).toMatch(/radial-gradient.*radial-gradient/);
    expect(edge.mask).toContain('exclude');
    expect(edge.pointerEvents).toBe('none');
    expect(edge.radius).toBe(edge.buttonRadius);
    await expect(button).toHaveCSS('backdrop-filter', 'none');
  }
  await expect(page.locator('.signup-consent > button').first()).toHaveCSS('background-image', 'none');
  await providers.first().click();
  expect(await actionStyle(page.locator('#signup .primary-button'))).toEqual(primary);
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
  await phone.locator('#reflection-composer .talk-cancel').click();
  await phone.locator('[data-space="reflection"]').click();
  await expect(page.locator('.preview-device')).not.toHaveAttribute('data-light-status');
});
