import { expect, test } from '@playwright/test';

async function reachLastAnswer(phone) {
  for (let step = 1; step < 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', '6');
  await expect(phone.locator('#quiz-title')).toBeFocused();
  return phone.locator('#quiz-answers button').first();
}

test('the wave reveals the heading, model and scores in reading order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  const answer = await reachLastAnswer(phone);
  // Inspect the first frame synchronously, even when the GPU is slow.
  const stages = await answer.evaluate(button => {
    button.click();
    return Array.from(document.querySelectorAll(
      '#quiz-result-title, #quiz-result-summary, #quiz-result-chart emsi-thermal, #quiz-result-metrics > div, #quiz-result footer',
    ), element => ({
      opacity: getComputedStyle(element).opacity,
      delay: element.getAnimations()[0]?.effect.getTiming().delay,
    }));
  });
  expect(stages).toHaveLength(10);
  for (const [index, stage] of stages.entries()) {
    expect(stage.opacity).toBe('0');
    expect(stage.delay).toBeGreaterThan(stages[index - 1]?.delay ?? 0);
  }
  await expect(phone.locator('#quiz-result-title')).toBeFocused();
  await expect(phone.locator('#quiz-result-metrics > div').last()).toHaveCSS('opacity', '1');
  await expect(phone.locator('#profile-quiz > canvas')).toHaveCount(0);
  await phone.locator('#quiz-done').click();
  await expect(phone.locator('#profile-quiz')).toBeHidden();
});

test('reduced motion enters the quiz and shows the complete portrait immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  const answer = await reachLastAnswer(phone);
  expect(await answer.evaluate(button => {
    button.click();
    return {
      focus: document.activeElement.id,
      opacity: getComputedStyle(document.querySelector('#quiz-result-metrics > div:last-child')).opacity,
      wave: Boolean(document.querySelector('#profile-quiz > canvas')),
    };
  })).toEqual({ focus: 'quiz-result-title', opacity: '1', wave: false });
  await phone.locator('#quiz-done').click();
  await expect(phone.locator('#profile-chart')).toBeVisible();
});
