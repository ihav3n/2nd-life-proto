import { expect, test } from '@playwright/test';
import { openPractice } from './onboarding.js';

test.use({ viewport: { width: 393, height: 690 }, reducedMotion: 'no-preference' });

const fadeOpacity = locator => locator.evaluate(node => Number(getComputedStyle(node, '::before').opacity));

async function openWithPortrait(page) {
  await page.addInitScript(() => localStorage.setItem('uptou-profile-portrait', JSON.stringify({
    metrics: { u: 83, eq: 79, sg: 69, tp: 58, sm: 71, au: 87 },
    previousMetrics: { u: 76, eq: 77, sg: 68, tp: 55, sm: 69, au: 86 },
  })));
  await openPractice(page);
}

test('a tab-bar drag separates the drop and portrait before revealing profile controls', async ({ page }) => {
  await openWithPortrait(page);
  const tabs = await page.locator('#space-tabs').boundingBox();
  const x = tabs.x + tabs.width / 2;
  const y = tabs.y + tabs.height / 2;
  const dragTo = fraction => page.mouse.move(x + fraction * tabs.width * .43, y, { steps: 4 });
  const drop = page.locator('.mode-material');
  const map = page.locator('#profile-chart .volume-scene');
  const centerY = async node => {
    const box = await node.boundingBox();
    return box.y + box.height / 2;
  };
  const start = await centerY(drop);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await dragTo(.5);
  await expectFlyingDrop(page);
  const midway = await centerY(drop);
  expect(midway).toBeLessThan(start - 30);
  expect(await centerY(map)).toBeGreaterThan(midway + 90);
  await expect(page.locator('#mode-selection')).toHaveCSS('opacity', '0');
  await expect(page.locator('.profile-heading')).toHaveCSS('opacity', '0');
  await expect(map.locator('.axes')).toHaveCSS('opacity', '0');

  await dragTo(.85);
  await dragTo(.5);
  expect(await centerY(drop)).toBeCloseTo(midway, 1);
  await dragTo(.12);
  await page.mouse.up();
  await expect(page.locator('#profile-screen')).toBeHidden();
  await expectAlignedDrop(drop, page.locator('.mode-art'));
  await expect(page.locator('#mode-selection')).toHaveCSS('scale', 'none');
});

test('profile detail hides tabs until back restores the overview and tab navigation', async ({ page }) => {
  await openWithPortrait(page);
  const chart = page.locator('#profile-chart');
  const tabs = page.locator('#space-tabs');
  const shading = () => chart.locator('.volume-scene').evaluate(node => getComputedStyle(node, '::after').opacity);
  const selection = chart.locator('.readout[aria-hidden="false"] h2');
  await page.locator('[data-space="profile"]').click();
  const strategy = chart.getByRole('button', { name: /^Стратегия,/ });
  await strategy.click();
  await expect(selection).toHaveText('Стратегия');
  await expect(tabs).toBeHidden();
  await expect.poll(shading).toBe('1');

  await chart.locator('.back').click();
  await expect(strategy).toBeFocused();
  await expect(tabs).toBeVisible();
  await expect.poll(shading).toBe('0');
  await page.locator('[data-space="practice"]').click();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'chooser');
  await expect(chart).toBeHidden();
  await page.locator('[data-space="profile"]').click();
  await expect(strategy).toBeInViewport();
  await expect(selection).toHaveCount(0);
  await expect.poll(shading).toBe('0');
});

test('the progress cue scrolls to the selected metric and arrows update the comparison in place', async ({ page }) => {
  await openWithPortrait(page);
  await page.locator('[data-space="profile"]').click();
  const chart = page.locator('#profile-chart');
  const scroll = chart.locator('.metric-scroll');
  const progress = chart.locator('.metric-progress');
  const guidance = progress.locator('.metric-guidance');
  const cue = chart.locator('.metric-cue');
  await chart.locator('.axis').filter({ hasText: 'Уверенность' }).click();
  await expect(cue).toBeInViewport({ ratio: 1 });
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await cue.click();
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  await expect(progress).toContainText('+7');
  await expect(guidance).toBeInViewport({ ratio: 1 });
  await expect(guidance).toHaveText(/\S/);
  const advice = await guidance.innerText();

  await chart.locator('.switch button').first().click();
  await expect(chart.locator('.readout[aria-hidden="false"] h2')).toHaveText('Эмоциональный интеллект');
  await expect(progress).toContainText('+2');
  await expect(guidance).not.toHaveText(advice);
  await expect(guidance).toHaveText(/\S/);
  await expect(guidance).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#space-tabs')).toBeHidden();
  await chart.locator('.back').click();
  await expect(chart.locator('.axis').nth(1)).toBeFocused();
  await chart.locator('.axis').nth(1).click();
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await expect(cue).toBeInViewport({ ratio: 1 });

  await scroll.hover();
  await page.mouse.wheel(0, 700);
  await expect(guidance).toBeInViewport({ ratio: 1 });
  await page.mouse.wheel(0, -700);
  await expect(scroll).toHaveJSProperty('scrollTop', 0);
  await expect(chart.locator('.readout[aria-hidden="false"] h2')).toHaveText('Эмоциональный интеллект');
});

test('a profile swipe reveals the portrait separately and can be reversed', async ({ page }) => {
  await openWithPortrait(page);
  const profile = page.locator('#profile-screen');
  const axes = profile.locator('.axes');
  await page.mouse.move(45, 340);
  await page.mouse.down();
  await page.mouse.move(252, 340, { steps: 5 });
  await expect(profile).toBeVisible();
  await expectFlyingDrop(page);
  await page.mouse.move(45, 340, { steps: 4 });
  await page.mouse.up();
  await expect(profile).toBeHidden();

  await page.mouse.down();
  await page.mouse.move(334, 340, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
  await expect(axes).toHaveCSS('opacity', '1');
  await expect(axes).not.toHaveAttribute('data-moving', '');
});

test('rotating a saved portrait keeps the active tab and account controls in place', async ({ page }) => {
  await openWithPortrait(page);
  const drop = page.locator('.mode-material');
  await page.mouse.move(45, 340);
  await page.mouse.down();
  await page.mouse.move(174, 340, { steps: 6 });
  const map = page.locator('#profile-chart .volume-scene');
  await expect(map).toBeVisible();
  await expectFlyingDrop(page);
  await page.mouse.move(302, 340, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
  await expect(page.locator('#profile-chart h1')).toHaveCount(0);
  await expect(drop).toBeHidden();
  await expect(map.locator('.axes')).toHaveCSS('opacity', '1');
  const bounds = await map.boundingBox();
  const pins = await map.locator('.pin').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect();
    return rect.top + rect.height / 2;
  }));
  expect(Math.abs((Math.min(...pins) + Math.max(...pins)) / 2 - bounds.y - bounds.height / 2)).toBeLessThan(1);
  const profile = page.locator('#profile-screen');
  const heading = profile.locator('.profile-heading');
  const start = await heading.boundingBox();
  const first = profile.locator('.pin').first();
  await expect(first).toBeVisible();
  const before = await first.boundingBox();
  await page.mouse.move(282, 332);
  await page.mouse.down();
  await page.mouse.move(105, 332, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await first.boundingBox()).x - before.x)).toBeGreaterThan(30);
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'profile');
  expect((await heading.boundingBox()).y).toBe(start.y);
  await expect(page.locator('.mode-material')).toBeHidden();
  await expect(profile.locator('#profile-edit-button')).toBeInViewport({ ratio: 1 });
  await expect(profile.locator('.profile-login')).toBeInViewport({ ratio: 1 });
  await page.locator('[data-space="practice"]').click();
  await expect(page.locator('#space-shell')).toHaveAttribute('data-view', 'chooser');
});

test('the shelf follows tab swipes, including cancellation and a return from reflection', async ({ page }) => {
  page.on('pageerror', error => { throw error; });
  await openPractice(page);
  const shell = page.locator('#space-shell');
  const tabs = page.locator('#space-tabs');
  const practice = page.locator('#mode-selection');
  const scroll = page.locator('#practice-scroll');
  expect(await fadeOpacity(tabs)).toBe(0);
  await page.locator('#mode-open').click();
  await expect.poll(() => scroll.evaluate(node => node.scrollTop)).toBe(690);
  await expect.poll(() => fadeOpacity(tabs)).toBeGreaterThan(0);
  const shelfFade = await fadeOpacity(tabs);
  const box = await tabs.boundingBox();
  expect(690 - box.y - box.height).toBeLessThanOrEqual(34);
  const y = box.y + box.height / 2;
  await page.mouse.move(196, y);
  await page.mouse.down();
  await page.mouse.move(110, y, { steps: 5 });
  const opacity = await practice.evaluate(node => Number(getComputedStyle(node).opacity));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
  expect(await fadeOpacity(tabs)).toBeLessThan(shelfFade);
  await expect(page.locator('#reflection-screen')).toHaveJSProperty('inert', true);
  const reflectionCopySlopes = () => shell.evaluate(node =>
    ['#reflection-welcome-copy', '#reflection-start', '[data-space="reflection"] span']
      .map(selector => new DOMMatrix(getComputedStyle(node.querySelector(selector)).transform).m13));
  const [copyDuringDrag, buttonDuringDrag, tabDuringDrag] = await reflectionCopySlopes();
  expect(Math.abs(tabDuringDrag)).toBeGreaterThan(.1);
  expect(copyDuringDrag).toBeCloseTo(tabDuringDrag, 4);
  expect(buttonDuringDrag).toBeCloseTo(tabDuringDrag, 4);
  await page.mouse.move(196, y, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#reflection-screen')).toBeHidden();
  expect((await reflectionCopySlopes()).slice(0, 2)).toEqual([0, 0]);
  await expect(practice).toHaveCSS('opacity', '1');
  await expect.poll(() => fadeOpacity(tabs)).toBe(shelfFade);
  await page.mouse.down();
  await page.mouse.move(70, y, { steps: 6 });
  await page.mouse.up();
  await expect(shell).toHaveAttribute('data-view', 'reflection');
  expect(await reflectionCopySlopes()).toEqual([0, 0, 0]);
  expect(await fadeOpacity(tabs)).toBe(0);
  await page.locator('[data-space="practice"]').click();
  await expect(shell).toHaveAttribute('data-view', 'chooser');
  await expect(scroll).toHaveJSProperty('scrollTop', 690);
  await page.locator('[data-space="profile"]').click();
  await expect(shell).toHaveAttribute('data-view', 'profile');
  expect(await fadeOpacity(tabs)).toBe(0);
  await expect(page.locator('#profile-empty .quiz-chart canvas.portrait-preview')).toBeVisible();
  await expect(page.locator('.mode-material')).toBeHidden();
  await page.locator('[data-space="practice"]').click();
  await expect(shell).toHaveAttribute('data-view', 'chooser');
  await expect(scroll).toHaveJSProperty('scrollTop', 690);
  await page.locator('.case-card[aria-hidden="false"] .case-start').click();
  await expect(page.locator('#call')).toBeVisible();
});

async function expectAlignedDrop(art, target) {
  const drop = await art.boundingBox();
  const box = await target.boundingBox();
  expect(Math.abs(drop.width - box.width)).toBeLessThan(1);
  expect(Math.abs(drop.x + drop.width / 2 - (box.x + box.width / 2))).toBeLessThan(1);
  expect(Math.abs(drop.y + drop.height / 2 - (box.y + box.height / 2))).toBeLessThan(1);
}

async function expectFlyingDrop(page) {
  const drop = page.locator('.mode-material');
  const box = await drop.boundingBox();
  const anchor = await page.locator('.mode-art').boundingBox();
  const chart = page.locator('#profile-screen :is(.volume-scene, .quiz-chart):visible').first();
  const map = await chart.boundingBox();
  const center = page.viewportSize().width / 2;
  expect(map.x + map.width / 2).toBeLessThan(center - 30);
  expect(box.x + box.width / 2).toBeGreaterThan(center + 50);
  expect(box.width).toBeLessThan(anchor.width);
  const depthSlope = node => new DOMMatrix(getComputedStyle(node).transform).m13;
  expect(await chart.evaluate(depthSlope)).toBeGreaterThan(0);
  expect(await drop.evaluate(depthSlope)).toBeLessThan(0);
  await expect(drop).toHaveAttribute('data-mode', 'practice');
  expect(Number(await drop.getAttribute('data-portrait-plane'))).toBe(0);
  const opacity = await drop.evaluate(node => Number(getComputedStyle(node).opacity));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
}

test('the practice drop flies away during profile swipes and returns on a tab change', async ({ page }) => {
  await openPractice(page);
  const art = page.locator('.mode-material');
  const shell = page.locator('#space-shell');
  const preview = page.locator('#profile-empty .quiz-chart canvas.portrait-preview');
  const canvas = await art.locator('canvas').elementHandle();
  async function expectPracticeRestored() {
    await expect(shell).toHaveAttribute('data-view', 'chooser');
    await expect(page.locator('#profile-screen')).toBeHidden();
    await expect(art).toHaveCSS('opacity', '1');
    await expect(art).toHaveCSS('clip-path', 'none');
    await expect(shell.locator('#practice-heading')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    await expect(art.locator('canvas')).toBeVisible();
    expect(await art.locator('canvas').evaluate((node, original) => node === original, canvas)).toBe(true);
    await expectAlignedDrop(art, page.locator('.mode-art'));
  }

  await expect(art).toHaveCSS('opacity', '1');
  await page.mouse.move(45, 340);
  await page.mouse.down();
  await page.mouse.move(178, 340, { steps: 5 });
  await expect(preview).toBeVisible();
  await expectFlyingDrop(page);
  const slopes = await shell.evaluate(node =>
    ['#profile-start-quiz', '#profile-empty .onboarding-card-copy', '.profile-login', '#practice-heading',
      '[data-space="profile"] span', '[data-space="practice"] span']
      .map(selector => new DOMMatrix(getComputedStyle(node.querySelector(selector)).transform).m13));
  expect(Math.abs(slopes[0])).toBeGreaterThan(.1);
  expect(slopes[0]).toBeCloseTo(slopes[4], 4);
  expect(slopes[1]).toBeCloseTo(slopes[4], 4);
  expect(slopes[2]).toBeCloseTo(slopes[4], 4);
  expect(slopes[3]).toBeCloseTo(slopes[5], 4);
  await page.mouse.move(45, 340, { steps: 5 });
  await page.mouse.up();
  await expectPracticeRestored();

  await page.mouse.down();
  await page.mouse.move(280, 340, { steps: 6 });
  await expect(preview).toBeVisible();
  await expectFlyingDrop(page);
  await page.mouse.up();
  await expect(shell).toHaveAttribute('data-view', 'profile');
  await expect(preview).toBeVisible();
  await expect(art).toHaveCSS('opacity', '0');
  await expect(art).toBeHidden();
  expect(await canvas.evaluate(node => node.isConnected)).toBe(true);
  await page.locator('[data-space="practice"]').click();
  await expectPracticeRestored();
});

test('crossing the practice center between pointer events keeps the drop aligned', async ({ page }) => {
  await openPractice(page);
  const drop = page.locator('.mode-material');
  const start = await drop.boundingBox();
  await page.mouse.move(160, 340);
  await page.mouse.down();
  await page.mouse.move(295, 340);
  await expectFlyingDrop(page);
  // Skip the exact starting coordinate on the way back.
  await page.mouse.move(159, 340);
  const current = await drop.boundingBox();
  expect(Math.abs(current.x - start.x)).toBeLessThan(2);
  expect(Math.abs(current.width - start.width)).toBeLessThan(2);
  await page.mouse.up();
  await expect(page.locator('#reflection-screen')).toBeHidden();
  await expectAlignedDrop(drop, page.locator('.mode-art'));
});

test('tapping reflection as it comes into view from profile keeps its drop visible', async ({ page }) => {
  await openWithPortrait(page);
  const shell = page.locator('#space-shell');
  await page.locator('[data-space="profile"]').click();
  await expect(shell).toHaveAttribute('data-view', 'profile');
  const viewAtTap = await shell.evaluate(node => new Promise(resolve => {
    const reflection = node.querySelector('[data-space="reflection"]');
    node.querySelector('[data-space="practice"]').click();
    // Tap on the first frame when Reflection becomes available.
    function tapWhenVisible() {
      if (getComputedStyle(reflection).visibility !== 'visible') {
        requestAnimationFrame(tapWhenVisible);
        return;
      }
      const view = node.dataset.view;
      reflection.click();
      resolve(view);
    }
    requestAnimationFrame(tapWhenVisible);
  }));
  expect(viewAtTap).toBe('profile');

  await expect(shell).toHaveAttribute('data-view', 'reflection');
  await expect(page.locator('#mode-selection')).toBeHidden();
  await expect(page.locator('#profile-screen')).toBeHidden();
  const drop = page.locator('.mode-material');
  await expect(drop).toBeVisible();
  await expect(drop).toHaveAttribute('data-mode', 'reflection');
  await expectAlignedDrop(drop, page.locator('.reflection-entity'));
});
