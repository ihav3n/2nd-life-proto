import test from 'node:test';
import assert from 'node:assert/strict';
import { createDialoguePresence, dialogueEmotions } from '../src/entity/dialogue-presence.js';
import { defaultPersonality } from '../src/entity/personality.js';
import { emotionCatalog } from '../src/entity/emotion-map.js';
import { scenario, replyReactions, getReplyReaction } from '../src/features/practice/scenario.js';

test('all scripted feelings use existing Color Drop expression profiles', () => {
  for (const id of Object.values(dialogueEmotions)) assert(emotionCatalog.some(emotion => emotion.id === id));
});

test('pause freezes logical time and resumes without advancing through the pause', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  wall = 100;
  assert.equal(model.now(), 100);
  wall = 140;
  model.setDialogueState({ turn: 1, phase: 'user', emotion: 'sadness', paused: true });
  wall = 5000;
  assert.equal(model.now(), 140);
  wall = 5100;
  model.setDialogueState({ turn: 1, phase: 'user', emotion: 'sadness', paused: false });
  wall = 5150;
  assert.equal(model.now(), 190);
});

test('helper mode retains the exact expression frame and emotional context', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  model.setDialogueState({ turn: 4, phase: 'speaking', emotion: 'irritation', paused: false });
  for (; wall <= 5000; wall += 33) model.sample(model.now());
  assert.equal(model.getEmotion(), 'Irritated');
  const last = model.sample(model.now());
  model.setDialogueState({ turn: 4, phase: 'speaking', emotion: 'irritation', paused: true });
  const count = model.getFrameCount();
  wall += 15000;
  assert.strictEqual(model.sample(model.now()), last);
  assert.equal(model.getFrameCount(), count);
  assert.equal(model.getSnapshot().emotionId, 'Irritated');
  model.setDialogueState({ turn: 4, phase: 'user', emotion: 'trust', paused: false });
  const end = wall + 8000;
  for (; wall < end; wall += 33) model.sample(model.now());
  assert.equal(model.getEmotion(), 'Trusting');
});

test('restart clears previous expression without moving the logical clock backwards', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  model.setDialogueState({ turn: 4, phase: 'speaking', emotion: 'irritation', paused: false });
  for (; wall < 4000; wall += 33) model.sample(model.now());
  const before = model.now();
  model.setDialogueState({ turn: 0, phase: 'speaking', emotion: 'neutral', paused: false });
  assert.equal(model.getEmotion(), 'Neutral');
  assert.equal(model.getSnapshot().generation, 1);
  assert(model.now() >= before);
});

test('every prepared message has a supported reaction; drafts and unknown text do not trigger it', () => {
  const replies = scenario.turns.filter(turn => turn.reply !== null);
  assert.equal(replyReactions.length, replies.length);
  replies.forEach((turn, index) => {
    const reaction = getReplyReaction(index, turn.reply);
    assert(emotionCatalog.some(emotion => emotion.id === reaction.emotionId));
    assert.notEqual(reaction.emotionId, 'Neutral');
    assert.equal(getReplyReaction(index, turn.reply.slice(0, -1)).emotionId, 'Neutral');
  });
  assert.equal(getReplyReaction(99, 'произвольная реплика').emotionId, 'Neutral');
  assert.equal(getReplyReaction(12, null).emotionId, 'Neutral');
});

test('a sent message changes the real expression and persists through the next speaker turn', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  for (let turn = 0; turn < replyReactions.length; turn += 1) {
    const { emotionId } = getReplyReaction(turn, scenario.turns[turn].reply);
    model.setDialogueState({ turn, phase: 'responding', emotionId, emotion: 'neutral' });
    assert.equal(model.getSnapshot().emotionId, emotionId);
    model.setDialogueState({ turn: turn + 1, phase: 'speaking', emotionId, emotion: 'neutral' });
    const end = wall + 8000;
    for (; wall < end; wall += 33) model.sample(model.now());
    assert.equal(model.getEmotion(), emotionId);
    model.setDialogueState({ turn: turn + 1, phase: 'user', emotionId, emotion: 'neutral' });
    assert.equal(model.getSnapshot().emotionId, emotionId);
  }
});

test('restarting during the very first reply clears its emotional state', () => {
  let wall = 0;
  const model = createDialoguePresence(defaultPersonality, () => wall);
  model.setDialogueState({ turn: 0, phase: 'responding', emotionId: 'Conflicted', session: 0 });
  for (; wall < 4000; wall += 33) model.sample(model.now());
  assert.equal(model.getEmotion(), 'Conflicted');
  const before = model.now();
  model.setDialogueState({ turn: 0, phase: 'speaking', emotionId: 'Neutral', session: 1 });
  assert.equal(model.getEmotion(), 'Neutral');
  assert.equal(model.getSnapshot().generation, 1);
  assert(model.now() >= before);
});
