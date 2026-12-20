import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE_METRICS, QUIZ_SCENES, scoreProfile } from '../src/features/profile/profile-quiz-data.js';
import { profilePoint } from '../design-plans/portrait/profile-chart.js';

test('Each portrait score covers the same useful range across possible answers', () => {
  const ranges = Object.fromEntries(PROFILE_METRICS.map(key => [key, []]));
  function visit(choices) {
    if (choices.length === QUIZ_SCENES.length) {
      const { metrics } = scoreProfile(choices, '');
      for (const key of PROFILE_METRICS) ranges[key].push(metrics[key]);
      return;
    }
    QUIZ_SCENES[choices.length].answers.forEach((_, index) => visit([...choices, index]));
  }
  visit([]);
  for (const key of PROFILE_METRICS) {
    assert.equal(Math.min(...ranges[key]), 10, key);
    assert.equal(Math.max(...ranges[key]), 90, key);
  }
  assert.equal(scoreProfile([0], ''), null);
});

test('Equal scores land equally far from the centre on all six axes', () => {
  const centre = profilePoint(0, 0);
  const distance = point => Math.hypot(point.x - centre.x, point.y - centre.y);
  for (let index = 0; index < 6; index += 1) {
    assert(Math.abs(distance(profilePoint(index, 50)) * 2 - distance(profilePoint(index, 100))) < .001);
  }
});
