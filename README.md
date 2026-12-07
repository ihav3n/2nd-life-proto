# 2nd Life Proto — Диалог × Color Drop

Прототип психологического тренажёра для отработки сложных разговоров, объединяющий камерный интерфейс диалога с объёмной эмоциональной сущностью **Color Drop 2**.

Репозиторий содержит объединённую версию и два исходных прототипа, из которых она собрана.

## Совместная работа

Общая версия проекта хранится в [ihav3n/2nd-life-proto](https://github.com/ihav3n/2nd-life-proto). Основной прототип для совместных изменений — `combined-prototype/`; два других каталога остаются отдельными песочницами.

Для первого запуска на другом компьютере:

```sh
git clone https://github.com/ihav3n/2nd-life-proto.git
cd 2nd-life-proto/combined-prototype
npm install
npm run dev
```

Перед новой задачей обновите `main` и создайте отдельную ветку, например:

```sh
git switch main
git pull --ff-only
git switch -c design/update-dialogue
```

После проверки отправьте ветку и откройте pull request на GitHub:

```sh
git add <изменённые-файлы>
git commit -m "Update dialogue layout"
git push -u origin design/update-dialogue
```

Объединяйте изменения в `main` через pull request, чтобы видеть правки друг друга. Перед переключением веток сохраняйте текущую работу отдельным коммитом. Зависимости `node_modules`, файлы `.env` и результаты сборки `dist` в Git не добавляются.

## Структура репозитория

```text
.
├── combined-prototype/          # Объединённый прототип: интерфейс диалога + 3D/шейдерная сущность Color Drop
├── conversation-prototype/      # Автономный прототип интерфейса разговора (без сборки и npm-зависимостей)
└── presence-entity-prototype/   # Автономный прототип сущности присутствия Color Drop 2 (песочница эмоций, аудио и материалов)
```

## Что внутри

### 1. `combined-prototype/` — Объединённый прототип (`Диалог · Color Drop`)
Основной рабочий прототип на React 19 + Vite:
- **Сценарий разговора:** «Новый год с девушкой, разговор с мамой» (12 подготовленных ходов в `scenario.js`).
- **Естественный ритм набора (`typing.js`):** посимвольная печать с паузами между словами и знаками препинания; клик по клавиатуре запускает набор подготовленного ответа, после чего активируется кнопка «Ответить».
- **Эмоциональная сущность на фоне:** при отправке реплики состояние капли меняется согласно реакции собеседника (`replyReactions` в `scenario.js` — растерянность, печаль, настороженность, раздражение, досада, светлая грусть, спокойствие, надежда, доверие, умиротворение и др.). Используется пресет `presets/color-drop-2.json`.
- **Режим подсказки и разбора:** ставит на паузу и сцену, и анимацию сущности, показывает историю уже сказанных фраз, чекпоинты диалога и комментарии нейтрального помощника; возврат продолжает сценарий и движение сущности с того же места.

Подробнее: [combined-prototype/README.md](combined-prototype/README.md).

### 2. `conversation-prototype/` — Прототип разговора
Изолированный прототип текстового взаимодействия без сборщика и внешних зависимостей (локальный сервер `server.mjs`, порт `4174`). Оставляет зарезервированный контейнер `#presence` и событие `window` `dialogue:state`.

Подробнее: [conversation-prototype/README.md](conversation-prototype/README.md).

### 3. `presence-entity-prototype/` — Прототип сущности (`Color Drop 2 · Presence`)
Песочница визуального движка присутствия на React + Vite + Tailwind CSS + Base UI:
- Непрерывная модель из 21 эмоции и нейтрального состояния (см. [presence-entity-prototype/docs/EMOTIONS.md](presence-entity-prototype/docs/EMOTIONS.md)).
- Реакции на касания, удержание, аудио/музыку и голосовые реплики из `public/audio/`.
- Настройка характера, силы реакций, цветовых переходов, света и объёма.

## Запуск и тесты

> Требуется **Node.js 22.18+** (для встроенного `node --test` и Vite 8).

### Объединённый прототип (`combined-prototype`)

```sh
cd combined-prototype
npm install
npm run dev      # http://127.0.0.1:4175/
```

Сборка, предпросмотр и тесты:

```sh
npm run build
npm run preview  # http://127.0.0.1:4175/
npm test         # node --test tests/*.test.js
```

### Прототип сущности (`presence-entity-prototype`)

```sh
cd presence-entity-prototype
npm install
npm run dev
```

Также доступны `npm run build`, `npm run preview` и тесты в `presence-entity-prototype/tests/`.

### Прототип разговора (`conversation-prototype`)

Запускается без установки зависимостей:

```sh
cd conversation-prototype
node server.mjs  # http://127.0.0.1:4174/
```

Проверка синтаксиса:

```sh
npm run check
```
