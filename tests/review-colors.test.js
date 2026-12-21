import assert from 'node:assert/strict';
import test from 'node:test';
import { createReviewColors, reviewColorStepMs } from '../src/entity/review-colors.js';
import { deriveFeelingAppearance } from '../src/entity/emotion-appearance.js';

test('review blends all five pigments continuously without changing the silhouette', () => {
  const colors = createReviewColors();
  const sample = step => colors.sample(900 + step * reviewColorStepMs);
  const first = sample(0);
  const pigments = new Set();
  for (let step = 0; step < 5; step++) {
    const start = sample(step);
    const middle = sample(step + .5);
    const end = sample(step + 1);
    const { low, high } = deriveFeelingAppearance([], [], start.nuance);
    pigments.add([...low, ...high].join(','));
    assert.deepEqual(middle.nuance, start.nuance.map((v, i) => (v + end.nuance[i]) / 2));
    assert.equal(middle.expressionStrength[1], 0);
  }
  assert.equal(pigments.size, 5);
  assert.deepEqual(sample(5).nuance, first.nuance);
  assert.deepEqual(colors.sampleReduced(21000), first);
  assert.deepEqual(createReviewColors().sample(80000), first);
});
