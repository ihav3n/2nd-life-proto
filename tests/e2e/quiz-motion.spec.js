import { expect, test } from '@playwright/test';

async function reachLastAnswer(phone) {
  for (let step = 1; step < 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await phone.locator('#quiz-answers button').first().click();
  }
  await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', '6');
  await expect(phone.locator('#profile-quiz')).not.toHaveAttribute('inert');
  await expect(phone.locator('#quiz-title')).toBeFocused();
  return phone.locator('#quiz-answers button').first();
}

test('question steps crossfade in both directions with answers following the prompt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  const entry = await phone.locator('#quiz-start').evaluate(button => {
    button.click();
    const chart = document.querySelector('#quiz-offer .quiz-chart');
    const slide = document.querySelector('#quiz-offer').getAnimations()[0].effect;
    const end = new DOMMatrix(slide.getKeyframes().at(-1).transform);
    const draw = document.querySelector('#quiz-motif path').getAnimations()[0].effect;
    return {
      scale: end.a, x: end.m41,
      chartAnimations: chart.getAnimations().length,
      exitEnd: slide.getTiming().duration,
      promptDelay: draw.getTiming().delay,
    };
  });
  expect(entry.scale).toBe(1);
  expect(entry.x).toBeLessThan(0);
  expect(entry.chartAnimations).toBe(0);
  const quiz = phone.locator('#profile-quiz');
  const title = phone.locator('#quiz-title');
  await expect(quiz).not.toHaveAttribute('inert');
  await expect(title).toBeFocused();
  for (const direction of [1, -1]) {
    const action = direction === 1 ? '#quiz-answers button' : '#quiz-back';
    const motion = await phone.locator(action).first().evaluate(button => {
      button.click();
      const previous = document.querySelector('.quiz-question-body[inert]');
      const prompt = document.querySelector('#quiz-title').closest('.quiz-prompt');
      const answers = document.querySelector('#quiz-answers');
      const exit = previous.getAnimations()[0].effect;
      const optionTimings = Array.from(answers.children, option => option.getAnimations()[0].effect.getComputedTiming());
      const animations = [prompt, answers].flatMap(node => node.getAnimations({ subtree: true }));
      return {
        offset: new DOMMatrix(getComputedStyle(prompt).transform).m41,
        promptDelay: prompt.getAnimations()[0].effect.getTiming().delay,
        answersDelay: answers.getAnimations()[0].effect.getTiming().delay,
        exitEnd: exit.getComputedTiming().endTime,
        optionDelays: optionTimings.map(timing => timing.delay),
        optionEnd: optionTimings.at(-1).endTime,
        motionEnd: Math.max(...animations.map(animation => animation.effect.getComputedTiming().endTime)),
        duplicateIds: previous.querySelectorAll('[id]').length,
      };
    });
    expect(entry.exitEnd - motion.exitEnd).toBe(120);
    expect(entry.promptDelay - motion.promptDelay).toBe(120);
    expect(motion.offset * direction).toBeGreaterThan(0);
    expect(motion.promptDelay).toBeLessThan(motion.exitEnd);
    expect(motion.answersDelay).toBeGreaterThan(motion.promptDelay);
    expect(motion.optionDelays.at(-1)).toBeGreaterThan(motion.optionDelays[0]);
    expect(motion.motionEnd).toBe(motion.optionEnd);
    expect(motion.duplicateIds).toBe(0);
    await expect(quiz).not.toHaveAttribute('inert');
    await expect(title).toBeFocused();
    await expect(phone.locator('.quiz-question-body')).toHaveCount(1);
  }
  await expect(phone.locator('#quiz-answers button').first()).toHaveAttribute('data-chosen', '');
});

test('the quiz keeps plural pronouns in settings and uses neutral wording', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  await phone.getByRole('button', { name: 'Они / их' }).click();
  for (let step = 2; step <= 6; step++) {
    await expect(phone.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    if (step === 5) await expect(phone.locator('#quiz-context')).toContainText('В семье тёти Люды');
    await phone.locator('#quiz-answers button').first().click();
  }
  await phone.locator('#quiz-done').click();
  await phone.locator('#profile-edit-button').click();
  await expect(phone.getByRole('button', { name: 'Местоимения Они / их' })).toBeVisible();
});

test('the wave keeps the quiz inert until the portrait and its controls are ready', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  const answer = await reachLastAnswer(phone);
  // Sample the actual reveal in the iframe. The camera and labels use animation frames.
  const reveal = await answer.evaluate(async button => {
    const quiz = document.querySelector('#profile-quiz');
    const webgl = Boolean(document.querySelector('.mode-material canvas'));
    button.click();
    const locked = quiz.inert;
    let wave = false;
    let fading = false;
    while (quiz.inert) {
      wave ||= Boolean(quiz.querySelector(':scope > canvas')?.getClientRects().length);
      const axes = quiz.querySelector('#quiz-result-chart .axes');
      if (axes) {
        const opacity = Number(getComputedStyle(axes).opacity);
        fading ||= opacity > 0 && opacity < 1;
      }
      await new Promise(requestAnimationFrame);
    }
    return { locked, webgl, wave, fading };
  });
  expect(reveal.locked).toBe(true);
  // Without WebGL the quiz can skip the camera flight.
  if (reveal.webgl) expect(reveal.wave).toBe(true);
  if (reveal.wave) expect(reveal.fading).toBe(true);
  const chart = phone.locator('#quiz-result-chart.volume-portrait');
  await expect(chart.locator('#quiz-result-title')).toBeFocused();
  await expect(chart.locator('.volume-scene canvas')).toBeVisible();
  await expect(chart.locator('.axes')).toHaveCSS('opacity', '1');
  await expect(chart.locator('.axis strong')).toHaveText(['14%', '29%', '47%', '30%', '37%', '30%']);
  await expect(phone.locator('#profile-quiz > canvas')).toHaveCount(0);
  await expect(phone.locator('.quiz-wave-backdrop')).toHaveCount(0);
  await expect(phone.locator('#quiz-result-summary, .quiz-result-fade')).toHaveCount(0);
  await expect(chart.locator('#quiz-done')).toHaveAccessibleName('К практике');
  await chart.locator('#quiz-done').click();
  await expect(phone.locator('#profile-quiz')).toBeHidden();
});

test('a pin zooms to its score and the back button restores the overview on a small phone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?desk=1&scene=quiz&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  const answer = await reachLastAnswer(phone);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await answer.click();
  const chart = phone.locator('#quiz-result-chart');
  await expect(chart.locator('#quiz-result-title')).toBeFocused();
  await expect(chart.locator('#quiz-done')).toBeInViewport({ ratio: 1 });
  await chart.locator('button.pin').first().click();
  const detail = chart.locator('.readout[aria-hidden="false"]');
  await expect(detail.locator('.score')).toHaveText('14%');
  await expect(chart.locator('.axes')).toHaveCSS('opacity', '0');
  await chart.getByRole('button', { name: 'Предыдущее качество' }).click();
  await expect(detail.locator('.score')).toHaveText('29%');
  await chart.locator('.back').click();
  await expect(detail).toHaveCount(0);
  await expect(chart.locator('.axes')).toHaveCSS('opacity', '1');
  await expect(chart.locator('button.axis').nth(1)).toBeFocused();
  await expect(chart.locator('#quiz-done')).toBeInViewport({ ratio: 1 });
});

test('reduced motion enters the quiz and shows the complete portrait immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?desk=1&scene=profile&device=se');
  const phone = page.frameLocator('iframe');
  await phone.locator('#profile-start-quiz').click();
  const answer = await reachLastAnswer(phone);
  expect(await answer.evaluate(button => {
    button.click();
    const chart = document.querySelector('#quiz-result-chart');
    return {
      focus: document.activeElement.id,
      inert: document.querySelector('#profile-quiz').inert,
      axes: getComputedStyle(chart.querySelector('.axes')).opacity,
      button: getComputedStyle(chart.querySelector('#quiz-done')).opacity,
      animations: chart.getAnimations({ subtree: true }).length,
      wave: Boolean(document.querySelector('#profile-quiz > canvas')),
    };
  })).toEqual({ focus: 'quiz-result-title', inert: false, axes: '1', button: '1', animations: 0, wave: false });
  for (const id of ['quiz-result-chart', 'profile-chart']) {
    const chart = phone.locator('#' + id + '.volume-portrait');
    await expect(chart.locator('.volume-scene canvas')).toBeVisible();
    await expect(chart.locator('button.pin')).toHaveCount(6);
    await expect(chart.locator('.axis strong')).toHaveText(['14%', '29%', '47%', '30%', '37%', '30%']);
    if (id === 'quiz-result-chart') await chart.locator('#quiz-done').click();
  }
});
