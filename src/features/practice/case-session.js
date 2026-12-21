import { getProgressItem, isTestFrame, setProgressItem } from '../../preview/preview-environment.js';

export const levels = [
  { id: 'easy', title: 'Лёгкий', detail: 'Короткий разговор', total: 2 },
  { id: 'medium', title: 'Средний', detail: 'Собеседник уточняет детали', total: 3 },
  { id: 'hard', title: 'Сложный', detail: 'Собеседник возражает', total: 4 },
];

export function caseTurns(item, level) {
  const opening = { line: item.opening, reply: item.reply, alternate: item.alternate };
  const prompts = [opening, ...item.followUps].map((turn, i) => ({ ...turn, reaction: item.replyEmotions[i] }));
  if (level === 'easy') prompts.splice(1, 1);
  if (level === 'hard') prompts.splice(1, 0, item.objection);
  return [...prompts, { line: item.closing, reply: null }];
}

// Persist checkpoints, never the text someone typed.
const sessions = new Map();
const previews = new Map();

// A stand preview owns a throwaway session, including its replies and settings.
export function previewCase(id, state, levelId) {
  if (!isTestFrame()) return;
  if (!['new', 'partial', 'completed'].includes(state)) {
    previews.delete(id);
    return;
  }
  const current = caseSession(id);
  const level = levels.find(item => item.id === levelId) ?? current.level;
  const session = createSession(null, { level: level.id, hints: current.hints });
  session.checkpoint(state === 'completed' ? level.total : state === 'partial' ? Math.floor(level.total / 2) : 0, []);
  previews.set(id, session);
}

export function caseSession(id) {
  if (previews.has(id)) return previews.get(id);
  if (sessions.has(id)) return sessions.get(id);
  const key = 'uptou-case-' + id;
  let saved;
  try { saved = JSON.parse(getProgressItem(key)); } catch { /* Local storage may be disabled. */ }
  const session = createSession(key, saved);
  sessions.set(id, session);
  return session;
}

function createSession(key, saved) {
  const progress = {};
  for (const { id, total } of levels) {
    const entry = saved?.progress?.[id];
    const count = entry?.count;
    progress[id] = {
      count: Number.isInteger(count) && count > 0 && count < total ? count : 0,
      completed: entry?.completed === true,
    };
  }
  return {
    get previewState() {
      if (key) return '';
      const { count, completed } = progress[this.level.id];
      return count ? 'partial' : completed ? 'completed' : 'new';
    },
    level: levels.find(level => level.id === saved?.level) ?? levels[1],
    hints: saved?.hints === true,
    progress,
    history: {},
    save() {
      if (!key) return;
      const data = { level: this.level.id, hints: this.hints, progress };
      try { setProgressItem(key, JSON.stringify(data)); } catch { /* Keep this page's progress. */ }
    },
    checkpoint(count, history) {
      const { id, total } = this.level;
      const entry = progress[id];
      if (count === total) entry.completed = true;
      entry.count = count === total ? 0 : count;
      this.history[id] = entry.count ? history.slice() : [];
      this.save();
    },
  };
}

export function progressLabel(session, level) {
  const { count, completed } = session.progress[level.id];
  if (count) return (completed ? 'Повтор' : 'В процессе') + ' · ' + count + ' из ' + level.total;
  return completed ? 'Пройден' : '';
}
