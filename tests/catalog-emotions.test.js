import test from 'node:test';
import assert from 'node:assert/strict';
import { CASE_CATEGORIES } from '../src/features/practice/home-data.js';
import { createDialoguePresence } from '../src/entity/dialogue-presence.js';
import { defaultPersonality } from '../src/entity/personality.js';

test('each catalog reply has a distinct next expression the model can render', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  for (const item of CASE_CATEGORIES.flatMap(category => category.cases)) {
    assert.equal(item.replyEmotions.length, 1 + item.followUps.length, item.id);
    let previous = 'Neutral';
    for (const [turn, emotionId] of item.replyEmotions.entries()) {
      assert.notEqual(emotionId, 'Neutral', item.id);
      assert.notEqual(emotionId, previous, item.id);
      model.setDialogueState({ session: item.id, phase: 'responding', turn, emotionId });
      const end = wall + 5000;
      for (; wall < end; wall += 33) model.sample();
      assert.equal(model.getEmotion(), emotionId, item.id);
      previous = emotionId;
    }
    model.setDialogueState({ phase: 'idle', turn: 0, paused: true, emotionId: 'Neutral' });
    assert.equal(model.getEmotion(), 'Neutral');
    assert.deepEqual(model.sample().emotion, [0, 0, 0, 0]);
  }
});
