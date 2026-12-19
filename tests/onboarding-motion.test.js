import test from 'node:test';
import assert from 'node:assert/strict';
import { duet } from '../src/features/onboarding/motion/duet.js';

const frame = t => duet(3, t, 10 + t, 3.6);

test('the first attempt freezes and retraces the same path before the exchange', () => {
  const frozen = frame(1.1);
  const held = frame(1.35);
  assert.deepEqual(held.left, frozen.left);
  assert.deepEqual(held.right, frozen.right);
  assert.ok(Math.abs(held.local - frozen.local) < 1e-6);

  for (const t of [1.55, 1.8, 2.05, 2.25]) {
    const rewind = frame(t);
    assert.ok(rewind.fx[1] > 0);
    const forward = frame(rewind.local - 10);
    for (const side of ['left', 'right']) {
      rewind[side].forEach((value, i) => assert.ok(Math.abs(value - forward[side][i]) < 1e-6));
    }
  }
  assert.equal(frame(0).fx[3], 0);
  assert.equal(frame(5.2).fx[3], 1);
});

test('a swipe at any point takes the viewer inside the same centered blue drop', () => {
  for (const t of [0, .61, 1.2, 1.9, 3.7, 5.2]) {
    const scene = duet(4, t, t + 10, 3.6);
    assert.deepEqual(scene.left.slice(0, 2), [.5, .5]);
    assert.deepEqual(scene.fx, [0, 0, 0, 1]);
    assert.equal(scene.depth, 1);
    assert.equal(scene.scale, 3.6);
    assert.equal(duet(5, t, t + 10, 3.6).depth, 0);
  }
});
