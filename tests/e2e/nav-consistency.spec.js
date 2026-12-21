import { expect, test } from '@playwright/test';
import { openQuizOffer } from './onboarding.js';

async function navigationStyle(button) {
  await expect(button).toBeVisible();
  return button.evaluate(node => {
    const style = getComputedStyle(node);
    // Chromium rounds borders at the host scale even with an emulated DPR of 2.
    // Read at double zoom to distinguish half-pixel borders from full pixels.
    const zoom = node.style.zoom;
    if (devicePixelRatio === 2) node.style.zoom = '2';
    const border = style.border;
    node.style.zoom = zoom;
    return {
      height: node.offsetHeight,
      border,
      radius: style.borderRadius,
      background: style.backgroundColor,
      image: style.backgroundImage,
      shadow: style.boxShadow,
      color: style.color,
      opacity: style.opacity,
    };
  });
}

async function checkButton(button, reference, icon) {
  expect(await navigationStyle(button), button.toString()).toEqual(reference);
  if (!icon) return;
  await expect(button).toHaveCSS('width', '48px');
  const glyph = button.locator(`svg[data-icon="${icon}"]`);
  await expect(glyph).toHaveCSS('width', '20px');
  await expect(glyph).toHaveCSS('height', '20px');
  await expect(glyph).toHaveCSS('color', reference.color);
}

for (const dpr of [1, 2]) {
  test.describe(`navigation at DPR ${dpr}`, () => {
    test.use({ deviceScaleFactor: dpr });

    test('portrait arrows and quiz controls match settings', async ({ page }) => {
      await page.goto('/?desk=1&scene=portrait&device=16pro');
      const phone = page.frameLocator('iframe');
      const settings = phone.locator('.profile-settings');
      const reference = await navigationStyle(settings);
      expect(reference).toMatchObject({
        height: 48,
        border: dpr === 2 ? '0.5px solid rgba(255, 255, 255, 0.38)' : '1px solid rgba(255, 255, 255, 0.25)',
        radius: '24px', background: 'rgba(0, 0, 0, 0)', image: 'none', shadow: 'none', opacity: '1',
      });
      await checkButton(phone.locator('.profile-login'), reference);
      const chart = phone.locator('#profile-chart');
      await chart.getByRole('button', { name: /^Гибкость, .*подробнее/ }).first().click();
      await checkButton(chart.locator('.back'), reference, 'back');
      await checkButton(chart.getByRole('button', { name: 'Предыдущее качество' }), reference, 'back');
      const next = chart.getByRole('button', { name: 'Следующее качество' });
      await checkButton(next, reference, 'next');

      async function interactionStyles(button) {
        await button.hover();
        const hover = await navigationStyle(button);
        await page.mouse.down();
        const pressed = await navigationStyle(button);
        await page.mouse.move(0, 0);
        await page.mouse.up();
        return { hover, pressed };
      }

      const states = await interactionStyles(settings);
      expect(states.hover.border).toContain('rgba(255, 255, 255, 0.65)');
      expect(states.pressed.border).toContain('rgba(255, 255, 255, 0.8)');
      expect(await interactionStyles(next)).toEqual(states);

      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/?plain=1');
      await openQuizOffer(page);
      await checkButton(page.locator('#quiz-offer-back'), reference, 'back');
      await checkButton(page.locator('#quiz-offer .quiz-close'), reference, 'close');
      await page.locator('#quiz-start').click();
      await checkButton(page.locator('#quiz-back'), reference, 'back');
      await checkButton(page.locator('.quiz-skip'), reference, 'close');
    });
  });
}

test('account, sheets, dialogue and review share the settings button style', async ({ page }) => {
  await page.goto('/?desk=1&scene=portrait&device=se');
  const phone = page.frameLocator('iframe');
  const settings = phone.locator('.profile-settings');
  const reference = await navigationStyle(settings);
  await settings.click();
  await checkButton(phone.getByRole('button', { name: 'Закрыть настройки' }), reference, 'close');

  await page.goto('/?desk=1&scene=signup');
  await checkButton(phone.locator('#signup > header button'), reference, 'close');
  await phone.locator('.signup-consent > button').first().click();
  const close = phone.locator('.signup-consent dialog[open] button');
  await checkButton(close, reference, 'close');
  await close.click();
  await phone.locator('.signup-providers > button').first().click();
  await checkButton(phone.getByRole('button', { name: 'Назад', exact: true }), reference, 'back');

  await page.goto('/?desk=1&scene=cases');
  await phone.locator('.case-card:not([inert]) .case-level').click();
  await checkButton(phone.getByRole('button', { name: 'Закрыть выбор сложности' }), reference, 'close');

  await page.goto('/?desk=1&scene=dialogue');
  await checkButton(phone.locator('#exit-practice'), reference, 'close');
  await checkButton(phone.locator('#hint-button'), reference, 'hint');
  await phone.locator('#hint-button').click();
  await checkButton(phone.locator('#close-hint-button'), reference, 'close');

  await page.goto('/?desk=1&scene=review');
  await checkButton(phone.locator('#back-to-home-button'), reference, 'close');
  await checkButton(phone.locator('#restart-button'), reference, 'replay');
  await checkButton(phone.locator('#review-next'), reference);
});
