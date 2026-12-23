import { getProgressItem, setProgressItem } from '../../preview/preview-environment.js';

export const PROFILE_METRICS = ['u', 'eq', 'sg', 'tp', 'sm', 'au'];

export const QUIZ_SCENES = [
  {
    title: 'Одиночество вдвоём',
    context: 'Вы вместе полгода. Вечером партнёр говорит: «Мне нужно побыть наедине с собой». Что вы чувствуете?',
    answers: [
      ['Думаю, что партнёр меня больше не любит, и ищу этому подтверждение.', 'anxious', { u: -2, eq: -1, sg: -1, au: 1 }],
      ['Сначала чувствую облегчение, а потом вину.', 'avoidant', { u: 1, eq: -1, sg: 1, au: 2 }],
      ['Спокойно занимаюсь своими делами.', 'secure', { u: 2, eq: 2, sg: 2, au: 3 }],
      ['Ничего не чувствую, просто киваю.', 'avoidant', { u: -1, eq: -2, au: -2 }],
    ],
  },
  {
    title: 'Критика при всех',
    context: 'Руководитель при всех говорит, что ваша идея слабая. Что вы делаете?',
    answers: [
      ['Соглашаюсь вслух, хотя внутри кипит.', 'anxious', { u: -2, eq: -1, sm: 1, au: -2 }],
      ['Начинаю сразу защищаться, даже если могу ошибаться.', 'anxious', { u: 2, eq: -2, sg: -2, au: 2 }],
      ['Спрашиваю, что именно кажется слабым, и слушаю.', 'secure', { u: 1, eq: 2, tp: 2, sm: 2, au: 2 }],
      ['Молчу, а потом избегаю этого человека.', 'avoidant', { u: -2, sg: -1, au: -2 }],
    ],
  },
  {
    title: 'Отменённая встреча',
    context: 'Друг в третий раз отменяет встречу в последний момент. Как вы реагируете?',
    answers: [
      ['Говорю, что всё в порядке, хотя мне обидно.', 'anxious', { u: -1, eq: -1, au: -2 }],
      ['Пишу резко: «Если не хочешь встречаться, так и скажи».', 'anxious', { u: 1, eq: -2, sg: -2, au: 1 }],
      ['Говорю: «Мне обидно. Давай обсудим».', 'secure', { u: 2, eq: 3, sg: 2, au: 3 }],
      ['Перестаю предлагать встретиться.', 'avoidant', { u: -2, eq: -1, sg: -1, au: -1 }],
    ],
  },
  {
    title: 'Обед у родителей',
    context: {
      'она/её': 'За обедом мама говорит: «Дочка тёти Люды уже вышла замуж и родила ребёнка. А ты всё карьеру строишь. Мы с отцом за тебя переживаем». Что вы отвечаете?',
      'он/его': 'За обедом мама говорит: «Сын тёти Люды уже вторую квартиру купил. А ты всё на этой работе сидишь. Мы с отцом за тебя переживаем». Что вы отвечаете?',
      '': 'За обедом мама говорит: «В семье тёти Люды уже и квартиру купили, и семью создали. А ты всё никак не повзрослеешь. Мы с отцом за тебя переживаем». Что вы отвечаете?',
    },
    answers: [
      ['Мне стыдно. Говорю, что стараюсь и сейчас сложный период.', 'anxious', { u: -2, eq: -1, au: -2 }],
      ['Злюсь и говорю: «Хватит меня сравнивать!»', 'anxious', { u: 2, eq: -2, sg: -2, au: 2 }],
      ['Говорю: «Я понимаю, что ты переживаешь. Но я буду жить в своём темпе».', 'secure', { u: 2, eq: 2, sg: 1, sm: 1, au: 3 }],
      ['Отшучиваюсь и спрашиваю, что на десерт.', 'avoidant', { u: -1, eq: -1, tp: 1, au: -2 }],
    ],
  },
  {
    title: 'Воскресный вечер',
    context: 'В воскресенье вечером все куда-то идут, а вы остались дома. Как вам с этим?',
    answers: [
      ['Тревожно. Кажется, что со мной что-то не так.', 'anxious', { u: -2, eq: -1, au: 1 }],
      ['Чувствую облегчение. Наконец-то никого рядом.', 'avoidant', { u: 1, eq: 1, au: 2 }],
      ['Спокойно. Мне хорошо наедине с собой.', 'secure', { u: 2, eq: 2, sg: 1, au: 3 }],
      ['Чувствую пустоту и не знаю, что с ней делать.', 'avoidant', { u: -2, eq: -2, tp: -1, au: -2 }],
    ],
  },
];

const storageKey = 'uptou-profile-portrait';
const attachmentOrder = ['secure', 'anxious', 'avoidant'];
const partnerFor = { anxious: 'secure', avoidant: 'anxious', secure: 'avoidant' };

function scoreBounds(key) {
  return QUIZ_SCENES.reduce(([minimum, maximum], scene) => {
    const values = scene.answers.map(([, , deltas]) => deltas[key] ?? 0);
    return [minimum + Math.min(...values), maximum + Math.max(...values)];
  }, [0, 0]);
}
const bounds = Object.fromEntries(PROFILE_METRICS.map((key) => [key, scoreBounds(key)]));

export function scoreProfile(choices, pronouns) {
  if (choices.length !== QUIZ_SCENES.length) return null;
  const metrics = Object.fromEntries(PROFILE_METRICS.map((key) => [key, 0]));
  const counts = { secure: 0, anxious: 0, avoidant: 0 };
  for (const [index, scene] of QUIZ_SCENES.entries()) {
    const choice = scene.answers[choices[index]];
    if (!choice) return null;
    const [, type, deltas] = choice;
    counts[type] += 1;
    for (const [key, delta] of Object.entries(deltas)) metrics[key] += delta;
  }
  for (const key of PROFILE_METRICS) {
    const [minimum, maximum] = bounds[key];
    // Map each dimension against the range actually reachable in this quiz.
    metrics[key] = maximum === minimum ? 50 : Math.round(10 + 80 * (metrics[key] - minimum) / (maximum - minimum));
  }
  // Stable tie break for the prototype, starting with the secure response.
  const attachmentType = attachmentOrder.reduce((best, type) => counts[type] > counts[best] ? type : best);
  return { metrics, pronouns, attachmentType, partnerType: partnerFor[attachmentType] };
}

function validMetrics(metrics) {
  return PROFILE_METRICS.every((key) => {
    const value = metrics?.[key];
    return Number.isInteger(value) && value >= 10 && value <= 90;
  });
}

export function loadPortrait() {
  try {
    const result = JSON.parse(getProgressItem(storageKey));
    if (!validMetrics(result?.metrics)) return null;
    if (!validMetrics(result.previousMetrics)) delete result.previousMetrics;
    return result;
  } catch {
    return null;
  }
}

export function savePortrait(portrait) {
  try { setProgressItem(storageKey, JSON.stringify(portrait)); }
  catch { /* The current session can show the result without storage. */ }
}

export function saveQuizResult(portrait) {
  // Skipping the introduction only hides the last completed result.
  const previous = loadPortrait();
  const result = previous ? { ...portrait, previousMetrics: previous.metrics } : portrait;
  savePortrait(result);
  return result;
}
