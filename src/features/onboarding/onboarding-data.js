import { brandName } from '../../shared/interface-copy.js';
import { getProgressItem, setProgressItem } from '../../preview/preview-environment.js';

export const ONBOARDING_CARDS = [
  {
    title: 'Пространство для себя',
    description: `В ${brandName} можно отрепетировать трудный разговор и разобраться в своих чувствах.`,
  },
  {
    title: 'В основе — психология',
    description: 'Мы создаём упражнения вместе с психологами, опираясь на научные исследования.',
  },
  {
    title: 'Репетиция разговора',
    description: 'В «Практике» можно разыграть ситуацию из жизни. Например, как попросить о помощи с ужином.',
  },
  {
    title: 'Скажите по-другому',
    description: 'Попробуйте заменить упрёк просьбой и посмотрите, как изменится разговор.',
  },
  {
    title: 'Прислушайтесь к себе',
    description: 'Почему так трудно просить о помощи? В «Рефлексии» можно разобраться, что вас останавливает.',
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
