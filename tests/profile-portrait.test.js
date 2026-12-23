import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_METRICS, QUIZ_SCENES, loadPortrait, savePortrait, saveQuizResult, scoreProfile,
} from '../src/features/profile/profile-quiz-data.js';
import { profilePoint } from '../design-plans/portrait/profile-chart.js';

function usePortraitStorage(t) {
  const values = new Map();
  const localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.window = { localStorage };
  window.parent = window;
  t.after(() => { delete globalThis.window; });
}

test('Only completed quizzes advance the comparison across all six metrics', t => {
  usePortraitStorage(t);
  const first = scoreProfile([2, 2, 2, 2, 2], '');
  assert.deepEqual(saveQuizResult(first), first);
  assert.equal(loadPortrait().previousMetrics, undefined);

  const second = scoreProfile([0, 0, 0, 0, 0], '');
  const result = saveQuizResult(second);
  assert.deepEqual(result, { ...second, previousMetrics: first.metrics });
  assert.deepEqual(loadPortrait(), result);

  const edited = { ...loadPortrait(), pronouns: 'она/её' };
  savePortrait(edited);
  assert.deepEqual(loadPortrait(), edited);
  savePortrait({ ...loadPortrait(), skipped: true });
  assert.deepEqual(loadPortrait(), { ...edited, skipped: true });

  const repeated = scoreProfile([0, 0, 0, 0, 0], edited.pronouns);
  saveQuizResult(repeated);
  assert.deepEqual(loadPortrait(), { ...repeated, previousMetrics: second.metrics });
});

test('Invalid previous scores leave a valid current portrait intact', t => {
  usePortraitStorage(t);
  const portrait = scoreProfile([2, 0, 2, 0, 2], '');
  for (const u of [undefined, '50', 9, 91, 50.5]) {
    const invalid = { ...portrait.metrics, u };
    savePortrait({ ...portrait, previousMetrics: invalid });
    assert.deepEqual(loadPortrait(), portrait);
    savePortrait({ ...portrait, metrics: invalid });
    assert.equal(loadPortrait(), null);
    assert.deepEqual(saveQuizResult(portrait), portrait);
  }
});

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
