import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario } from '../src/features/practice/scenario.js';
import { CASE_CATEGORIES } from '../src/features/practice/home-data.js';
import { caseTurns, levels, caseSession, progressLabel } from '../src/features/practice/case-session.js';

test('all case levels have contextual alternatives, matching reactions and a final line', () => {
  for (const item of CASE_CATEGORIES.flatMap(category => category.cases)) {
    for (const level of levels) {
      const turns = caseTurns(item, level.id);
      assert.equal(turns.length, level.total + 1);
      assert.equal(turns[0].line, item.opening);
      assert.deepEqual(turns.at(-1), { line: item.closing, reply: null, hint: item.closingHint });
      assert.equal(turns.includes(item.objection), level.id === 'hard');
      for (const { line, reply, alternate, reaction } of turns.slice(0, -1)) {
        assert.ok(line && reply && alternate && reaction, item.id);
        assert.notEqual(reply, alternate);
      }
    }
  }
});

test('each turn offers advice and only unfinished phrases when a reply is possible', () => {
  const cases = CASE_CATEGORIES.flatMap(category => category.cases);
  const turns = [...scenario.turns, ...cases.flatMap(item => caseTurns(item, 'hard'))];
  for (const { hint, reply, alternate, line } of turns) {
    assert.ok(hint.advice.trim(), line);
    assert.equal(hint.starters.length, reply === null ? 0 : 2, line);
    assert.equal(new Set(hint.starters).size, hint.starters.length, line);
    for (const text of hint.starters) {
      assert.match(text, /\S…$/u);
      assert.notEqual(text, reply);
      assert.notEqual(text, alternate);
    }
  }
});

test('checkpoints are independent per level and a retry preserves completion', () => {
  const session = caseSession('example');
  const [easy, medium] = levels;
  session.checkpoint(1);
  session.level = easy;
  assert.equal(progressLabel(session, easy), '');
  session.checkpoint(2);
  assert.equal(progressLabel(session, easy), 'Пройден');
  session.checkpoint(1);
  assert.equal(progressLabel(session, easy), 'Повтор · 1 из 2');
  session.checkpoint(0);
  assert.equal(progressLabel(session, easy), 'Пройден');
  assert.equal(progressLabel(session, medium), 'В процессе · 1 из 3');
});
