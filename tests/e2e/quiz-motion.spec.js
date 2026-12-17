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
  const { stages, overlap } = await answer.evaluate(async button => {
    button.click();
    const stages = Array.from(document.querySelectorAll(
      '#quiz-result-title, #quiz-result-summary, #quiz-result-chart emsi-thermal, #quiz-result-metrics > div, #quiz-result footer',
    ), element => ({
      opacity: getComputedStyle(element).opacity,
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
  expect(stages).toHaveLength(10);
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
      wave: Boolean(document.querySelector('#profile-quiz > canvas')),
    };
  })).toEqual({ focus: 'quiz-result-title', opacity: '1', wave: false });
  await checkRadar(phone.locator('#quiz-result-chart'));
  await phone.locator('#quiz-done').click();
  await expect(phone.locator('#profile-chart')).toBeVisible();
  await checkRadar(phone.locator('#profile-chart'));
});
