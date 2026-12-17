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
  await phone.locator('#quiz-start').click();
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
      return {
        offset: new DOMMatrix(getComputedStyle(prompt).transform).m41,
        promptDelay: prompt.getAnimations()[0].effect.getTiming().delay,
        answersDelay: answers.getAnimations()[0].effect.getTiming().delay,
        exitEnd: exit.getComputedTiming().endTime,
        duplicateIds: previous.querySelectorAll('[id]').length,
      };
    });
    expect(motion.offset * direction).toBeGreaterThan(0);
    expect(motion.promptDelay).toBeLessThan(motion.exitEnd);
    expect(motion.answersDelay).toBeGreaterThan(motion.promptDelay);
    expect(motion.duplicateIds).toBe(0);
    await expect(quiz).not.toHaveAttribute('inert');
    await expect(title).toBeFocused();
    await expect(phone.locator('.quiz-question-body')).toHaveCount(1);
  }
  await expect(phone.locator('#quiz-answers button').first()).toHaveAttribute('data-chosen', '');
});

test('the wave reveals the heading, model and scores in reading order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?desk=1&scene=quiz');
  const phone = page.frameLocator('iframe');
  await phone.locator('#quiz-start').click();
  const answer = await reachLastAnswer(phone);
  // Inspect the first frame synchronously, even when the GPU is slow.
  const { stages, overlap } = await answer.evaluate(async button => {
    button.click();
    const stages = Array.from(document.querySelectorAll(
      '#quiz-result-title, #quiz-result-summary, #quiz-result-chart emsi-thermal, #quiz-result-metrics > div, #quiz-result footer, #quiz-done',
    ), element => ({
      opacity: getComputedStyle(element).opacity,
      y: new DOMMatrix(getComputedStyle(element).transform).m42,
      duration: element.getAnimations()[0]?.effect.getTiming().duration,
      delay: element.getAnimations()[0]?.effect.getTiming().delay,
    }));
    const wave = document.querySelector('#profile-quiz > canvas');
    if (!wave) return { stages, overlap: null }; // WebGL fallback
    const title = document.querySelector('#quiz-result-title');
    while (wave.isConnected && Number(getComputedStyle(title).opacity) < .1) {
      await new Promise(requestAnimationFrame);
    }
    return {
      stages,
      overlap: wave.getClientRects().length > 0
        && getComputedStyle(title.closest('section')).opacity === '1'
        && Number(getComputedStyle(title).opacity) < 1,
    };
  });
  if (overlap !== null) expect(overlap).toBe(true);
  expect(stages).toHaveLength(11);
  const [footer, done] = stages.slice(-2);
  expect(footer.y).toBeGreaterThan(0);
  expect(done.delay).toBeGreaterThanOrEqual(footer.delay + footer.duration);
  for (const [index, stage] of stages.entries()) {
    expect(stage.opacity).toBe('0');
    expect(stage.delay).toBeGreaterThan(stages[index - 1]?.delay ?? 0);
  }
  await expect(phone.locator('#quiz-result-title')).toBeFocused();
  await expect(phone.locator('#quiz-result-metrics > div').last()).toHaveCSS('opacity', '1');
  await expect(phone.locator('#profile-quiz > canvas')).toHaveCount(0);
  await expect(phone.locator('.quiz-wave-backdrop')).toHaveCount(0);
  await phone.locator('#quiz-done').click();
  await expect(phone.locator('#profile-quiz')).toBeHidden();
});

async function checkRadar(chart) {
  const labels = chart.locator('svg text');
  await expect(labels).toHaveCount(6);
  const geometry = await labels.evaluateAll(nodes => {
    const svg = nodes[0].ownerSVGElement;
    const box = svg.viewBox.baseVal;
    const inside = nodes.every(node => {
      const { x, y, width, height } = node.getBBox();
      return x >= box.x && y >= box.y && x + width <= box.x + box.width && y + height <= box.y + box.height;
    });
    // The longest label comes closest to the sloped upper-left edge.
    const label = nodes.find(node => node.textContent === 'Аутентичность').getBBox();
    const ring = svg.querySelector('[data-portrait-ring]').points;
    const top = ring.getItem(0);
    const left = ring.getItem(5);
    const fraction = (top.x - label.x - label.width) / (top.x - left.x);
    const clearance = top.y + fraction * (left.y - top.y) - (label.y + label.height);
    return { inside, clearance };
  });
  expect(geometry.inside).toBe(true);
  expect(geometry.clearance).toBeGreaterThan(12);
}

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
      button: getComputedStyle(document.querySelector('#quiz-done')).opacity,
      wave: Boolean(document.querySelector('#profile-quiz > canvas')),
    };
  })).toEqual({ focus: 'quiz-result-title', opacity: '1', button: '1', wave: false });
  await checkRadar(phone.locator('#quiz-result-chart'));
  await phone.locator('#quiz-done').click();
  await expect(phone.locator('#profile-chart')).toBeVisible();
  await checkRadar(phone.locator('#profile-chart'));
});
