import { getProgressItem, setProgressItem } from '../../preview/preview-environment.js';

export const ONBOARDING_CARDS = [
  {
    title: 'Пространство для себя',
    description: 'Репетируйте сложные разговоры и разбирайтесь в том, что вас волнует.',
    motif: 'orbit',
  },
  {
    title: 'В основе — психология',
    description: 'Мы создаём э́мси вместе с психологами. В основе наших упражнений и ситуаций — научно обоснованные методы, которые помогают лучше понимать себя, свои реакции и отношения с другими людьми.',
    motif: 'folds',
  },
  {
    title: 'У каждого своя история',
    description: 'Со временем практики будут учитывать твой опыт и стиль общения.',
    motif: 'wave',
  },
  {
    title: 'Не обязательно знать ответ',
    description: 'Пробуй разные подходы — самостоятельно или с подсказкой.',
    motif: 'atom',
  },
  {
    title: 'Первый разговор',
    description: 'Выбери ситуацию в практике и попробуй начать сложный разговор.',
    motif: 'grid',
  },
];

const storageKey = 'uptou-onboarding-progress';

export function loadOnboardingProgress() {
  try {
    const saved = JSON.parse(getProgressItem(storageKey));
    if (['skipped', 'complete'].includes(saved?.status) &&
        Number.isInteger(saved.step) && saved.step >= 0 && saved.step < ONBOARDING_CARDS.length) {
      return saved;
    }
  } catch { /* Start from the first card when storage is unavailable or invalid. */ }
  return null;
}

export function saveOnboardingProgress(progress) {
  try { setProgressItem(storageKey, JSON.stringify(progress)); }
  catch { /* Progress is still available for the current page. */ }
}
