import test from 'node:test';
import assert from 'node:assert/strict';
import { duet } from '../src/features/onboarding/motion/duet.js';

const frame = t => duet(3, t, 10 + t, 3.6);

test('two speakers take turns and the camera follows the wave in either direction', () => {
  assert.equal(duet(2, 0, 0, 3.6).speaker, 0);
  assert.equal(duet(2, 0, Math.PI / 1.45, 3.6).speaker, 1);
  for (const [position, closeup] of [[2, 0], [2.5, .5], [3, 1], [2.5, .5], [2, 0]]) {
    const scene = duet(position, 0, 0, 3.6);
    assert.equal(scene.visibility, 1);
    assert.equal(scene.closeup, closeup);
    assert.equal(scene.tension, 0);
  }
});

test('the replay starts gently, reaches a sharp peak and resolves to the same calm wave', () => {
  assert.equal(frame(0).tension, 0);
  assert.equal(frame(.8).tension, 1);
  assert.equal(frame(5.2).tension, 0);
  for (let t = 1; t < 4; t += .05) {
    assert.ok(frame(t).tension >= frame(t + .05).tension);
  }
});

test('a swipe at any point takes the viewer inside the same centered blue drop', () => {
  for (const t of [0, .61, 1.2, 1.9, 3.7, 5.2]) {
    const scene = duet(4, t, t + 10, 3.6);
    assert.equal(scene.visibility, 0);
    assert.equal(scene.depth, 1);
    assert.equal(scene.scale, 3.6);
    assert.equal(duet(5, t, t + 10, 3.6).depth, 0);
  }
});
