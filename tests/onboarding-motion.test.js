import test from 'node:test';
import assert from 'node:assert/strict';
import { duet } from '../src/features/onboarding/motion/duet.js';

const frame = t => duet(3, t, 10 + t, 3.6);

test('light moves from the first voice to the second while the forms remain separate', () => {
  assert.deepEqual(frame(0).light, [0, 0]);
  assert.deepEqual(frame(1.3).light, [1, 0]);
  assert.deepEqual(frame(3.35).light, [0, 1]);
  assert.deepEqual(frame(5.2).light, [0, 0]);

  for (let t = 0; t <= 5.2; t += .05) {
    const { left, right } = frame(t);
    const next = frame(t + .05);
    assert.ok(right[0] - right[2] > left[0] + left[2]);
    assert.ok(Math.abs(next.left[0] - left[0]) < .02);
    assert.ok(Math.abs(next.right[0] - right[0]) < .02);
  }
});

test('a swipe at any point takes the viewer inside the same centered blue drop', () => {
  for (const t of [0, .61, 1.2, 1.9, 3.7, 5.2]) {
    const scene = duet(4, t, t + 10, 3.6);
    assert.deepEqual(scene.left.slice(0, 2), [.5, .5]);
    assert.deepEqual(scene.light, [0, 0]);
    assert.equal(scene.depth, 1);
    assert.equal(scene.scale, 3.6);
    assert.equal(duet(5, t, t + 10, 3.6).depth, 0);
  }
});
