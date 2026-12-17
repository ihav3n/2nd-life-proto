import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortraitField, size } from '../src/entity/portrait-field.js';

function coverage(top) {
  const points = Array.from({ length: 6 }, (_, index) => {
    const radius = index ? .4 : top;
    const angle = index * Math.PI / 3;
    return { x: .5 + radius * Math.sin(angle), y: .5 - radius * Math.cos(angle), score: radius / .4 };
  });
  const { mask } = createPortraitField(points);
  return y => mask[Math.floor(y * size) * size + size / 2];
}

test('portrait light fades inside the boundary, even at an inward vertex', () => {
  for (const radius of [.4, .15]) {
    const alpha = coverage(radius);
    const edge = .5 - radius;
    assert.equal(alpha(edge - .02), 0);
    assert.equal(alpha(edge), 0);
    assert.ok(alpha(edge + .05) > 0);
    assert.ok(alpha(edge + .05) < alpha(edge + .1));
    assert.equal(alpha(.5), 255);
  }
});
