import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => {
  page.on('pageerror', error => { throw error; });
});

async function next(app, value) {
  const field = app.locator('#signup input');
  await expect(field).toBeFocused();
  await field.fill(value);
  await app.getByRole('button', { name: 'Далее', exact: true }).click();
}

test('email, retry, profile details, practice, saved settings and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  const profile = page.locator('[data-space="profile"]');
  const login = page.getByRole('button', { name: 'Войти' });
  await profile.click();
  await login.click();
  await page.getByText('Продолжить с почтой').click();
  await next(page, 'invalid');
  await expect(page.getByRole('alert')).toHaveText('Проверь адрес почты');
  await next(page, 'anna@example.org');
  await next(page, '010101');
  await expect(page.getByRole('alert')).toContainText('Код не совпадает');
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.locator('#signup input')).toHaveValue('anna@example.org');
  await next(page, 'anya@example.org');
  await expect(page.locator('#signup input')).toHaveValue('');
  await next(page, '123 456');
  await next(page, '  Анна  ');
  await next(page, '0');
  await expect(page.getByRole('alert')).toContainText('возраст');
  await next(page, '27');
  await expect(page.locator('#signup-title')).toContainText('Анна!');
  await page.getByRole('button', { name: 'К практике' }).click();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.reload();
  await profile.click();
  await expect(page.locator('#profile-title')).toHaveText('Анна');
  const settings = page.getByRole('button', { name: 'Настройки' });
  await settings.click();
  const sheet = page.getByRole('dialog', { name: 'Настройки' });
  await expect(sheet).toContainText('anya@example.org');
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await settings.click();
  await sheet.getByText('anya@example.org').click();
  await page.locator('#profile-name-input').fill('Аня');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await settings.click();
  await expect(sheet).toContainText('Аня');
  await sheet.getByText('Выйти из аккаунта').click();
  await expect(login).toBeVisible();
  await expect(page.locator('#profile-title')).toHaveText('Профиль');
});

for (const provider of ['Apple', 'Google']) {
  test(provider + ' demo starts with the name and keeps the preview isolated', async ({ page }) => {
    await page.goto('/?desk=1&scene=signup&device=se');
    const phone = page.frameLocator('iframe');
    const button = phone.getByText('Продолжить с ' + provider);
    await button.click();
    await expect(phone.locator('#signup-title')).toHaveText('Как я могу к тебе обращаться?');
    await phone.locator('#signup input').fill('Черновик');
    await phone.getByRole('button', { name: 'В профиль' }).click();
    await phone.getByRole('button', { name: 'Войти' }).click();
    await button.click();
    await expect(phone.locator('#signup input')).toHaveValue('');
    await next(phone, 'Кирилл');
    await next(phone, '25');
    await phone.getByRole('button', { name: 'В профиль' }).click();
    await expect(phone.locator('#profile-title')).toHaveText('Кирилл');
    await phone.getByRole('button', { name: 'Настройки' }).click();
    await expect(phone.getByRole('dialog')).toContainText(provider.toLowerCase() + '@example.com');
    await page.goto('/?plain=1');
    await page.locator('#onboarding-skip').click();
    await page.locator('[data-space="profile"]').click();
    await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible();
  });
}

test('a compact keyboard viewport keeps the code, error and action in reach', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  await page.locator('[data-space="profile"]').click();
  await page.locator('.profile-login').click();
  await page.getByText('Продолжить с почтой').click();
  await page.setViewportSize({ width: 320, height: 337 });
  await next(page, 'a'.repeat(60) + '@example.org');
  await next(page, '111111');
  const submit = page.locator('#signup .primary-button');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#signup input')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 });
});

test('desktop signup preview shows step-specific keyboards while physical typing uses one code input', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/?desk=1&scene=signup&device=se');
  const phone = page.frameLocator('iframe');
  const signup = phone.locator('#signup');
  const keyboard = phone.locator('.preview-keyboard');
  const field = signup.locator('#signup-form input');
  const submit = signup.getByRole('button', { name: 'Далее', exact: true });

  await phone.getByText('Продолжить с почтой').click();
  await expect(signup).toHaveAttribute('data-step', 'email');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/[a-z]/i);
  await field.pressSequentially('anya@example.org');
  await expect(field).toHaveValue('anya@example.org');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'code');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/\d/);
  await expect(signup.locator('#signup-form input[autocomplete="one-time-code"]')).toHaveCount(1);
  await expect(signup.locator('[data-code-slot]')).toHaveCount(6);
  await field.pressSequentially('123456');
  await expect(field).toHaveValue('123456');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'name');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/[а-я]/i);
  await field.pressSequentially('Анна');
  await expect(field).toHaveValue('Анна');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'age');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/\d/);
  await field.pressSequentially('27');
  await expect(field).toHaveValue('27');
  await expect(submit).toBeInViewport({ ratio: 1 });
});

test('mobile signup keeps focus and follows keyboard resize and dismissal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  await page.locator('[data-space="profile"]').click();
  await page.locator('.profile-login').click();
  const signup = page.locator('#signup');
  await page.evaluate(() => document.fonts.ready);
  const consent = signup.locator('.signup-consent');
  expect(await consent.evaluate(node => Math.round(node.clientHeight / parseFloat(getComputedStyle(node).lineHeight)))).toBe(2);
  await expect(signup.getByText(/без подключения аккаунтов/)).toHaveCount(0);
  const art = signup.locator('#signup-art');
  const bounds = await art.boundingBox();
  expect(bounds.width).toBeGreaterThan(390);
  expect(bounds.width).toBeCloseTo(bounds.height);
  expect(bounds.y + bounds.height / 2).toBeCloseTo(211, 0);
  await page.getByText('Продолжить с почтой').click();
  await expect(signup).toHaveAttribute('data-step', 'email');
  await expect(signup.locator('.preview-keyboard')).toHaveCount(0);
  const field = signup.locator('input');
  const first = await field.elementHandle();
  const setHeight = height => page.evaluate(value => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value });
    visualViewport.dispatchEvent(new Event('resize'));
  }, height);
  await setHeight(384);
  for (const [mode, value] of [['email', 'a@example.org'], ['numeric', '123456'], ['text', 'Катя'], ['numeric', '25']]) {
    await expect(page.locator('#scene-art .mode-material')).toBeHidden();
    await expect(field).toHaveAttribute('inputmode', mode);
    expect(await first.evaluate(node => document.activeElement === node)).toBe(true);
    const action = await signup.locator('.primary-button').boundingBox();
    expect(action.y + action.height).toBeLessThanOrEqual(384);
    if (mode === 'text') {
      await field.blur();
      await setHeight(844);
      await expect(signup).toHaveCSS('height', '844px');
      await field.focus();
      await setHeight(384);
    }
    await next(page, value);
  }
  await expect(signup).toHaveAttribute('data-step', 'done');
  await expect(art).toHaveCSS('opacity', '1');
  await expect(signup).toHaveCSS('height', '844px');
  await setHeight(844);
  expect(await art.boundingBox()).toEqual(bounds);
});

test('consent opens local information and returns focus without leaving signup', async ({ page }) => {
  await page.goto('/?desk=1&scene=signup');
  const phone = page.frameLocator('iframe');
  for (const name of ['условиями', 'политикой конфиденциальности']) {
    const link = phone.getByRole('button', { name });
    await link.click();
    await expect(phone.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeFocused();
    await expect(phone.locator('#signup')).toHaveAttribute('data-step', 'welcome');
  }
});
