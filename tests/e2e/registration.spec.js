import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.beforeEach(({ page }) => {
  page.on('pageerror', error => { throw error; });
});

function pronounPicker(app) {
  return app.getByRole('button', { name: /^Местоимения/ });
}

async function choosePronouns(app) {
  await pronounPicker(app).click();
  await app.getByRole('radio', { name: 'Она / её' }).click();
  await expect(app.getByRole('radiogroup')).toBeHidden();
  await expect(pronounPicker(app)).toHaveAccessibleName('Местоимения Она / её');
}

async function next(app, value) {
  const field = app.locator('#signup input');
  await expect(field).toBeFocused();
  await field.fill(value);
  await app.locator('#signup button[type=submit]').click();
}

test('guest settings use a custom picker and keep uncommitted choices local', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  const settings = page.locator('#profile-edit-button');
  await settings.click();
  const sheet = page.locator('#profile-editor');
  const picker = pronounPicker(sheet);
  await expect(sheet.locator('.settings-name svg, select')).toHaveCount(0);
  for (const row of await sheet.locator('.settings-row').all()) {
    await expect(row).toHaveCSS('font-family', /JetBrains Mono/);
    await expect(row).toHaveCSS('text-transform', 'uppercase');
  }
  await expect(sheet.locator('.primary-button')).toHaveText('Войти в аккаунт');
  await picker.click();
  const group = sheet.getByRole('radiogroup');
  await expect(group).toBeInViewport({ ratio: 1 });
  await expect(group).toHaveCSS('text-transform', 'uppercase');
  await expect(group.getByRole('radio', { name: 'Не указывать' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(group).toBeHidden();
  await expect(sheet).toBeVisible();
  await picker.press('Enter');
  await expect(group.getByRole('radio', { name: 'Не указывать' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(picker).toHaveAccessibleName('Местоимения Они / их');
  await expect(picker).toBeFocused();
  await page.keyboard.press('Escape');
  await settings.click();
  await expect(picker).toHaveAccessibleName('Местоимения Не указывать');
});

test('settings focus is visible for keyboard navigation and suppressed after touch', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPractice(page);
    await page.locator('[data-space="profile"]').tap();
    const settings = page.locator('#profile-edit-button');
    const sheet = page.locator('#profile-editor');
    await settings.tap();
    await sheet.getByRole('button', { name: 'Закрыть настройки' }).tap();
    await expect(sheet).toBeHidden();
    await expect(settings).toHaveCSS('outline-style', 'none');

    await page.locator('#profile-screen').focus();
    await page.keyboard.press('Tab');
    await expect(settings).toBeFocused();
    await expect(settings).toHaveCSS('outline-style', 'solid');
    // Simulate a browser that keeps :focus-visible after switching to touch.
    await settings.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
    expect(await settings.evaluate(button => button.matches(':focus-visible'))).toBe(true);
    await expect(settings).toHaveCSS('outline-style', 'none');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(settings).toBeFocused();
    await expect(settings).toHaveCSS('outline-style', 'solid');
  } finally {
    await page.close();
  }
});

test('email, retry, profile details, practice, saved settings and sign out', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPractice(page);
  const profile = page.locator('[data-space="profile"]');
  const login = page.getByRole('button', { name: 'Войти' });
  await profile.click();
  await login.click();
  await page.getByText('Войти по почте').click();
  await next(page, 'invalid');
  await expect(page.getByRole('alert')).toHaveText('Проверь адрес почты');
  await next(page, 'anna@example.org');
  await next(page, '01010');
  await expect(page.getByRole('alert')).toContainText('Введи все 6 цифр');
  await page.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect(page.locator('#signup input')).toHaveValue('anna@example.org');
  await next(page, 'anya@example.org');
  await expect(page.locator('#signup input')).toHaveValue('');
  await next(page, '095 820');
  await next(page, '  Анна  ');
  await next(page, '0');
  await expect(page.getByRole('alert')).toContainText('возраст');
  await next(page, '27');
  await expect(page.locator('#signup-title')).toContainText('Анна!');
  await page.getByRole('button', { name: 'К практике' }).click();
  await expect(page.locator('#mode-selection')).toBeVisible();
  await page.reload();
  await profile.click();
  await expect(page.locator('.profile-heading')).not.toContainText('Анна');
  const settings = page.getByRole('button', { name: 'Настройки' });
  await settings.click();
  const sheet = page.getByRole('dialog', { name: 'Настройки' });
  await expect(sheet.getByLabel('Имя', { exact: true })).toHaveValue('Анна');
  await expect(sheet).toContainText('anya@example.org');
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await settings.click();
  await sheet.getByLabel('Имя', { exact: true }).fill('Аня');
  await choosePronouns(sheet);
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await settings.click();
  await expect(sheet.getByLabel('Имя', { exact: true })).toHaveValue('Аня');
  await expect(pronounPicker(sheet)).toHaveAccessibleName('Местоимения Она / её');
  await expect(sheet).toContainText('anya@example.org');
  await sheet.getByText('Выйти из аккаунта').click();
  await expect(login).toBeVisible();
  const heading = await page.locator('.profile-heading').boundingBox();
  const left = await settings.boundingBox();
  const right = await login.boundingBox();
  expect(left.x).toBeCloseTo(heading.x, 0);
  expect(right.x + right.width).toBeCloseTo(heading.x + heading.width, 0);
  expect(left.y).toBeCloseTo(right.y, 0);
  await expect(page.locator('.profile-heading')).not.toContainText('Профиль');
});

for (const reducedMotion of ['reduce', 'no-preference']) {
  test(`signed-in settings float above the viewport edges and dismiss (${reducedMotion})`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => localStorage.setItem('emsi-demo-account', JSON.stringify({
      name: 'Анна', age: 27, provider: 'email', email: 'anna@example.org',
    })));
    await openPractice(page);
    await page.locator('[data-space="profile"]').click();
    const settings = page.getByRole('button', { name: 'Настройки', exact: true });
    const sheet = page.getByRole('dialog', { name: 'Настройки' });
    await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
    await expect(page.locator('.profile-heading button')).toHaveCount(1);
    await expect(settings).toHaveText('Настройки');
    const box = await settings.boundingBox();
    expect(box.x + box.width / 2).toBeCloseTo(195, 0);
    await settings.click();
    await expect.poll(() => sheet.evaluate(node => {
      const { left, right, bottom } = node.getBoundingClientRect();
      return { left, right: innerWidth - right, bottom: innerHeight - bottom };
    })).toEqual({ left: 8, right: 8, bottom: 8 });
    for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
      await expect(sheet).toHaveCSS(`border-${corner}-radius`, /^[1-9]\d*px$/);
    }

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(settings).toBeFocused();
    await settings.click();
    await expect(sheet).toBeVisible();
    await page.mouse.click(195, 40);
    await expect(sheet).toBeHidden();
    await settings.click();
    await sheet.getByRole('button', { name: 'Закрыть настройки' }).click();
    await expect(sheet).toBeHidden();
  });
}

test('touching the handle during the entrance does not count as a dismiss gesture', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
  await page.locator('#profile-edit-button').evaluate(button => {
    button.click();
    const slide = document.querySelector('#profile-editor').getAnimations().find(a => a.id === 'sheet-slide');
    slide.pause();
    slide.currentTime = slide.effect.getTiming().duration * .1;
  });
  const header = page.locator('#profile-editor .sheet-header');
  await header.click();
  await expect.poll(() => header.evaluate(node => {
    const sheet = node.closest('dialog');
    return sheet.open && getComputedStyle(sheet).transform === 'none';
  })).toBe(true);
});

test('guest settings survive signing in before the first quiz', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  const settings = page.getByRole('button', { name: 'Настройки', exact: true });
  await settings.click();
  await page.getByLabel('Имя', { exact: true }).fill('Ира');
  await choosePronouns(page);
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await page.locator('.profile-login').click();
  await page.getByText('Войти через Apple').click();
  await expect(page.locator('#signup input')).toHaveValue('Ира');
  await next(page, 'Ирина');
  await next(page, '27');
  await page.getByRole('button', { name: 'В профиль' }).click();
  await settings.click();
  await expect(pronounPicker(page)).toHaveAccessibleName('Местоимения Она / её');
});

test('one settings sheet keeps edits above the keyboard and discards a cancelled draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    if (localStorage.getItem('uptou-profile-portrait')) return;
    localStorage.setItem('emsi-demo-account', JSON.stringify({ name: 'Ира' }));
    localStorage.setItem('uptou-profile-portrait', JSON.stringify({
      metrics: { u: 58, eq: 67, sg: 84, tp: 30, sm: 37, au: 60 },
    }));
  });
  await openPractice(page);
  const profile = page.locator('[data-space="profile"]');
  const settings = page.getByRole('button', { name: 'Настройки', exact: true });
  const sheet = page.getByRole('dialog', { name: 'Настройки' });
  const name = sheet.getByLabel('Имя', { exact: true });
  await profile.click();
  await settings.click();
  await name.fill('Черновик');
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 350 });
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 34 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  expect((await sheet.boundingBox()).y).toBeGreaterThanOrEqual(42);
  await expect(name).toBeInViewport({ ratio: 1 });
  const save = sheet.getByRole('button', { name: 'Сохранить' });
  const bounds = await save.boundingBox();
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(376);
  await page.keyboard.press('Escape');
  await expect(settings).toBeFocused();
  await expect(page.locator('#space-shell')).not.toHaveAttribute('data-profile-keyboard', '');
  await page.evaluate(() => {
    delete visualViewport.height;
    delete visualViewport.offsetTop;
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await settings.click();
  await expect(name).toHaveValue('Ира');
  await choosePronouns(sheet);
  await save.click();
  await page.reload();
  await profile.click();
  await settings.click();
  await expect(pronounPicker(sheet)).toHaveAccessibleName('Местоимения Она / её');
  await expect(sheet.getByText('Пройти тест заново')).toBeVisible();
  await sheet.getByText('Знакомство с Э́мси').click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#onboarding-position')).toHaveAttribute('aria-valuenow', '1');
});

for (const provider of ['Apple', 'Google']) {
  test(provider + ' demo starts with the name and keeps the preview isolated', async ({ page }) => {
    await page.goto('/?desk=1&scene=signup&device=se');
    const phone = page.frameLocator('iframe');
    const button = phone.getByText('Войти через ' + provider);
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
    await expect(phone.locator('.profile-heading')).not.toContainText('Кирилл');
    await phone.getByRole('button', { name: 'Настройки' }).click();
    await expect(phone.getByRole('dialog').getByLabel('Имя', { exact: true })).toHaveValue('Кирилл');
    await expect(phone.getByRole('dialog')).toContainText(provider.toLowerCase() + '@example.com');
    await openPractice(page);
    await page.locator('[data-space="profile"]').click();
    await expect(page.getByRole('button', { name: 'Войти' })).toBeVisible();
  });
}

test('a compact keyboard viewport keeps the code, error and action in reach', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await page.locator('.profile-login').click();
  await page.getByText('Войти по почте').click();
  await page.setViewportSize({ width: 320, height: 337 });
  await next(page, 'a'.repeat(60) + '@example.org');
  await next(page, '11111');
  await expect(page.getByRole('alert')).toHaveText('Введи все 6 цифр');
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
  const submit = signup.locator('button[type=submit]');

  await phone.getByText('Войти по почте').click();
  await expect(signup).toHaveAttribute('data-step', 'email');
  await expect(submit).toHaveAccessibleName('К вводу кода');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/[a-z]/i);
  await field.pressSequentially('anya@example.org');
  await expect(field).toHaveValue('anya@example.org');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'code');
  await expect(submit).toHaveAccessibleName('Дальше');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/\d/);
  await expect(signup.locator('#signup-form input[autocomplete="one-time-code"]')).toHaveCount(1);
  await expect(signup.locator('#signup-code-hint')).toContainText('Спам');
  await expect(signup).not.toContainText(/anya@example.org|тестовый код|деморежим/i);
  await expect(signup.locator('[data-code-slot]')).toHaveCount(0);
  await expect(field).toHaveCSS('opacity', '1');
  await field.pressSequentially('000');
  await expect(field).toHaveValue('000');
  await field.pressSequentially('000');
  await expect(field).toHaveValue('000000');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'name');
  await expect(submit).toHaveAccessibleName('Дальше');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/[а-я]/i);
  await field.pressSequentially('Анна');
  await expect(field).toHaveValue('Анна');
  await expect(submit).toBeInViewport({ ratio: 1 });
  await submit.click();

  await expect(signup).toHaveAttribute('data-step', 'age');
  await expect(submit).toHaveAccessibleName('Завершить регистрацию');
  await expect(keyboard).toBeVisible();
  await expect(keyboard).toContainText(/\d/);
  await field.pressSequentially('27');
  await expect(field).toHaveValue('27');
  await expect(submit).toBeInViewport({ ratio: 1 });
});

test('mobile signup keeps focus and follows keyboard resize and dismissal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await page.locator('.profile-login').click();
  const signup = page.locator('#signup');
  await page.evaluate(() => document.fonts.ready);
  const consent = signup.locator('.signup-consent');
  const consentBox = await consent.boundingBox();
  expect(844 - consentBox.y - consentBox.height).toBeCloseTo(12, 0);
  expect(await consent.evaluate(node => Math.round(node.clientHeight / parseFloat(getComputedStyle(node).lineHeight)))).toBe(2);
  await expect(signup.getByText(/без подключения аккаунтов/)).toHaveCount(0);
  const art = signup.locator('#signup-art');
  const bounds = await art.boundingBox();
  expect(bounds.width).toBeGreaterThan(390);
  expect(bounds.width).toBeCloseTo(bounds.height);
  expect(bounds.y + bounds.height / 2).toBeCloseTo(211, 0);
  await page.getByText('Войти по почте').click();
  await expect(signup).toHaveAttribute('data-step', 'email');
  await expect(signup.locator('.preview-keyboard')).toHaveCount(0);
  const field = signup.locator('input');
  const first = await field.elementHandle();
  const setHeight = height => page.evaluate(value => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value });
    visualViewport.dispatchEvent(new Event('resize'));
  }, height);
  await setHeight(384);
  for (const [mode, value] of [['email', 'a@example.org'], ['numeric', '047951'], ['text', 'Катя'], ['numeric', '25']]) {
    await expect(page.locator('#scene-art .mode-material')).toBeHidden();
    await expect(field).toHaveAttribute('inputmode', mode);
    expect(await first.evaluate(node => document.activeElement === node)).toBe(true);
    const action = await signup.locator('.primary-button').boundingBox();
    expect(action.y + action.height).toBeLessThanOrEqual(384);
    const title = signup.locator('#signup-title');
    await expect(title).toHaveCSS('font-family', /JetBrains Mono/);
    await expect(field).not.toHaveCSS('font-family', /JetBrains Mono/);
    if (await field.getAttribute('autocomplete') === 'one-time-code') {
      const label = await title.boundingBox();
      const help = await signup.locator('#signup-code-hint').boundingBox();
      const entry = await field.boundingBox();
      expect(help.y - label.y - label.height).toBeLessThan(entry.y - help.y - help.height);
      expect(entry.y + entry.height).toBeLessThan(action.y);
    }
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

test('a single keyboard dismissal resize keeps the success artwork fixed while the form expands', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openPractice(page);
  await page.locator('[data-space="profile"]').click();
  await page.locator('.profile-login').click();
  const signup = page.locator('#signup');
  const art = signup.locator('#signup-art');
  const bounds = await art.boundingBox();
  await signup.getByText('Войти через Apple').click();
  await next(page, 'Катя');
  await page.evaluate(() => {
    Object.defineProperty(visualViewport, 'height', { configurable: true, value: 350 });
    Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 34 });
    visualViewport.dispatchEvent(new Event('resize'));
  });
  await expect(signup).toHaveCSS('height', '384px');
  expect(await art.boundingBox()).toEqual(bounds);
  await signup.locator('input').fill('25');
  const transition = await signup.evaluate(async panel => {
    panel.querySelector('form').requestSubmit();
    await new Promise(requestAnimationFrame);
    const resize = panel.getAnimations().find(animation => animation.transitionProperty === 'height');
    if (!resize) return null;
    resize.currentTime = resize.effect.getTiming().duration / 2;
    return { height: panel.clientHeight, artTop: panel.querySelector('#signup-art').getBoundingClientRect().top };
  });
  expect(transition).not.toBeNull();
  expect(transition.height).toBeGreaterThan(384);
  expect(transition.height).toBeLessThan(844);
  expect(transition.artTop).toBeCloseTo(bounds.y, 0);
  const drop = page.locator('#scene-art .mode-material');
  const delays = await signup.evaluate(panel => [
    document.querySelector('#scene-art .mode-material'), panel.querySelector('h1'),
    panel.querySelector('.signup-copy p'), panel.querySelector('.primary-button'),
  ].map(node => node.getAnimations().find(a => a.effect.getTiming().delay > 0).effect.getTiming().delay));
  const wave = page.locator('#scene-art > canvas');
  if (await wave.count()) {
    expect(delays[0]).toBe(1180);
    await expect.poll(() => drop.evaluate(el =>
      Number(getComputedStyle(el).opacity) > 0 && document.querySelector('#scene-art > canvas')?.checkVisibility(),
    )).toBe(true);
  } else {
    expect(delays[0]).toBe(180);
  }
  for (let i = 1; i < delays.length; i++) expect(delays[i]).toBeGreaterThan(delays[i - 1]);
  const pose = await drop.evaluate(el => el.style.transform);
  await expect(drop).toHaveCSS('opacity', '1');
  expect(await drop.evaluate(el => el.style.transform)).toBe(pose);
  await expect(page.locator('#scene-art > canvas')).toHaveCount(0);
  await expect(signup).toHaveAttribute('data-step', 'done');
  await expect(signup).toHaveCSS('height', '844px');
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
