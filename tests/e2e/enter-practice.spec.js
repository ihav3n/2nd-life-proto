import { expect, test } from '@playwright/test';
import { openQuizOffer } from './onboarding.js';

test.use({ viewport: { width: 390, height: 844 } });

test('the chart moves into practice before the title and tabs settle', async ({ page }) => {
  await page.goto('/?plain=1');
  await openQuizOffer(page);
  await page.locator('#quiz-start').click();
  for (let i = 0; i < 6; i++) await page.locator('#quiz-answers button').first().click();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('#quiz-done')).toHaveAccessibleName('К практике');
  const stages = await page.locator('#quiz-done').evaluate(async button => {
    const canvas = document.querySelector('#quiz-result-chart .volume-scene canvas');
    const before = canvas.getBoundingClientRect();
    button.click();
    const orb = document.querySelector('.mode-material');
    const bridge = document.querySelector('.mode-portrait-bridge');
    const first = canvas.getBoundingClientRect();
    const tab = document.querySelector('#space-tabs');
    const title = document.querySelector('#practice-heading');
    const movement = orb.getAnimations().find(animation => animation.effect.getKeyframes()[0].transform);
    movement.pause();
    // The first resize notification used to cancel the handoff.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const result = {
      inFlight: movement.playState,
      quizInert: document.querySelector('#profile-quiz').inert,
      hasChart: bridge.contains(canvas) && canvas.width > 0,
      displacement: Math.max(...['left', 'top', 'width', 'height'].map(key => Math.abs(first[key] - before[key]))),
      titleDelay: title.getAnimations()[0].effect.getTiming().delay,
      tabsDelay: tab.getAnimations()[0].effect.getTiming().delay,
      duration: movement.effect.getTiming().duration,
    };
    movement.play();
    return result;
  });
  expect(stages.inFlight).toBe('paused');
  expect(stages.quizInert).toBe(true);
  expect(stages.hasChart).toBe(true);
  expect(stages.displacement).toBeLessThan(1);
  expect(stages.titleDelay).toBeGreaterThan(0);
  expect(stages.tabsDelay).toBeGreaterThan(stages.titleDelay);
  expect(stages.duration).toBeGreaterThan(stages.tabsDelay);
  await expect(page.locator('#profile-quiz')).toBeHidden();
  await expect(page.locator('.mode-portrait-bridge')).toBeEmpty();
  await expect(page.locator('#quiz-result-chart .volume-scene > canvas')).toHaveCount(1);
  await expect(page.locator('#mode-open')).toBeFocused();
  await page.locator('[data-space="profile"]').click();
  await expect(page.locator('#profile-chart .axis strong')).toHaveCount(6);
  await expect(page.locator('#profile-chart')).toBeVisible();
});

test('closing the quiz offer reveals practice and allows an immediate scroll', async ({ page }) => {
  await page.goto('/?plain=1');
  await openQuizOffer(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const start = await page.locator('#quiz-offer .quiz-close').evaluate(button => {
    button.click();
    return getComputedStyle(document.querySelector('#practice-heading')).opacity;
  });
  expect(Number(start)).toBe(0);
  await page.locator('#practice-scroll').evaluate(node => { node.scrollTop = node.scrollHeight; });
  await expect(page.locator('.case-card[aria-hidden="false"] .case-start')).toBeInViewport();
  await expect(page.locator('#onboarding')).toBeHidden();
  await expect(page.locator('#profile-quiz')).toBeHidden();
  await expect(page.locator('#space-tabs')).toHaveCSS('opacity', '1');
});
