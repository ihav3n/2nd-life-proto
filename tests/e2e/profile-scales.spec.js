import { expect, test } from '@playwright/test';

test('quiz and profile share neutral bars and aligned radar labels at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?plain=1');
  await page.locator('#onboarding-skip').click();
  await page.locator('[data-space="profile"]').click();
  await page.locator('#profile-start-quiz').click();
  for (let step = 1; step <= 6; step++) {
    await expect(page.locator('#quiz-progress')).toHaveAttribute('aria-valuenow', String(step));
    await page.locator('#quiz-answers button').nth(2).click();
  }

  for (const prefix of ['quiz-result', 'profile']) {
    const chart = page.locator('#' + prefix + '-chart svg');
    await expect(chart).toBeVisible();
    const labels = await chart.locator('text').evaluateAll(async nodes => {
      await document.fonts.ready;
      return nodes.map(node => node.getBoundingClientRect().toJSON());
    });
    expect(labels).toHaveLength(6);
    expect(labels[1].left).toBeCloseTo(labels[2].left, 0);
    for (const [index, label] of labels.entries()) {
      expect(label.left).toBeGreaterThanOrEqual(0);
      expect(label.right).toBeLessThanOrEqual(320);
      for (const other of labels.slice(index + 1)) {
        expect(label.bottom <= other.top || label.top >= other.bottom ||
          label.right <= other.left || label.left >= other.right).toBe(true);
      }
    }

    const bars = await page.locator('#' + prefix + '-metrics > div').evaluateAll(rows =>
      rows.map(row => ({
        score: row.querySelector('dd').textContent,
        image: getComputedStyle(row, '::after').backgroundImage,
      })),
    );
    expect(bars).toHaveLength(6);
    for (const { score, image } of bars) {
      expect(image).toContain('rgb(44, 45, 50) ' + score);
      expect(image).toContain('rgb(189, 199, 219) ' + score);
    }
    if (prefix === 'quiz-result') await page.locator('#quiz-done').click();
  }
});
