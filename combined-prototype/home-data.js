export const CASE_CATEGORIES = [
  {
    id: 'relationships',
    label: 'Отношения',
    cases: [
      {
        id: 'mom-new-year',
        title: 'Разговор с мамой',
        description: 'Ты решил провести Новый год с девушкой. Мама ждёт тебя дома вместе с семьёй.',
        artwork: '/cases/mom-new-year.webp',
        playable: true,
      },
      {
        id: 'unspoken-hurt',
        title: 'Невысказанная обида',
        description: 'Сказать близкому, что его слова задели, и объяснить, что хочется изменить.',
        playable: false,
      },
      {
        id: 'vacation-plans',
        title: 'Планы на отпуск',
        description: 'Согласовать тихий отдых и поездку, которой ждёт партнёр.',
        playable: false,
      },
    ],
  },
  {
    id: 'business',
    label: 'Бизнес',
    cases: [
      {
        id: 'extra-scope',
        title: 'Лишняя нагрузка',
        description: 'Обсудить новые задачи, когда текущие сроки уже согласованы.',
        playable: false,
      },
      {
        id: 'salary-raise',
        title: 'Разговор о повышении',
        description: 'Опираясь на результаты, обсудить с руководителем новые условия.',
        playable: false,
      },
      {
        id: 'deadline-shift',
        title: 'Сдвиг сроков',
        description: 'Сообщить о переносе релиза и согласовать следующий шаг.',
        playable: false,
      },
    ],
  },
];

export function getCategory(categoryId) {
  return CASE_CATEGORIES.find((category) => category.id === categoryId) || CASE_CATEGORIES[0];
}
