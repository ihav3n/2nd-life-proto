import test from 'node:test';
import assert from 'node:assert/strict';
import { duet, exchangeDuration } from '../src/features/onboarding/motion/duet.js';

test('light moves between the speakers while their silhouettes remain apart', () => {
  const frame = t => duet(3, t, 10 + t, 3.6);
  assert.deepEqual(frame(0).light, [0, 0]);
  assert.deepEqual(frame(1.35).light, [1, 0]);
  assert.deepEqual(frame(3.55).light, [0, 1]);
  assert.deepEqual(frame(exchangeDuration).light, [0, 0]);
  for (let t = 0; t < 16; t += .05) {
    const { left, right } = frame(t);
    // Allow for the outermost lobes of the moving contours.
    assert.ok(right[0] - left[0] > 1.12 * (left[2] + right[2]));
  }
});

test('a swipe at any point takes the viewer inside the same centered blue drop', () => {
  for (const t of [0, .61, 1.2, 1.9, 3.7, 5.2]) {
    const scene = duet(4, t, t + 10, 3.6);
    assert.deepEqual(scene.left.slice(0, 2), [.5, .5]);
    assert.equal(scene.depth, 1);
    assert.equal(scene.scale, 3.6);
    assert.equal(duet(5, t, t + 10, 3.6).depth, 0);
  }
});

test('both colours meet on one contour before the camera moves inside', () => {
  for (const t of [0, 1.35, 3.55, 10]) {
    const frame = pos => duet(pos, t, t, 3.6);
    let previous = frame(3);
    for (let i = 1; i <= 50; i++) {
      const current = frame(3 + i / 100);
      assert.ok(current.left[0] >= previous.left[0]);
      assert.ok(current.right[0] <= previous.right[0]);
      if (i <= 38) assert.equal(current.scale, 1);
      previous = current;
    }
    assert.equal(previous.merge, 1);
    assert.deepEqual(previous.left, previous.right);
    assert.ok(previous.left[2] > frame(3).left[2]);
  }
});
