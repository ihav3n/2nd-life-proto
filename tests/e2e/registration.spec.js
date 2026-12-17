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
