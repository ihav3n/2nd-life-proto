export const introScenes = ['intro', 'intro-mind', 'bubbles', 'exchange', 'intro-sky'];

export const dropScenes = [
  { id: 'practice', label: 'Практика', scene: 'home', material: 'practice' },
  { id: 'cases', label: 'Каталог кейсов', scene: 'cases', material: 'practice' },
  { id: 'dialogue', label: 'Диалог в практике', scene: 'dialogue', material: 'dialogue' },
  { id: 'review', label: 'Разбор практики', scene: 'review', material: 'dialogue' },
  { id: 'reflection', label: 'Рефлексия', scene: 'reflection', material: 'reflection' },
  { id: 'interior', label: 'Рефлексия · чат', scene: 'reflection-chat' },
  { id: 'intro', label: 'Знакомство · капля', scene: 'intro' },
  { id: 'mind', label: 'Знакомство · психология', scene: 'intro-mind' },
  { id: 'bubbles', label: 'Знакомство · облачка', scene: 'bubbles', pair: ['question', 'answer'] },
  { id: 'exchange', label: 'Знакомство · обмен', scene: 'exchange', pair: ['firstDrop', 'secondDrop'] },
  { id: 'introSky', label: 'Знакомство · погружение', scene: 'intro-sky' },
  { id: 'signup', label: 'Регистрация', scene: 'signup', material: 'reflection' },
  { id: 'success', label: 'Регистрация · финал', scene: 'signup-done', material: 'reflection' },
];

export function activeDropScene(shell) {
  switch (shell?.dataset.view) {
    case 'intro': return introScenes[Number(shell.querySelector('#onboarding').dataset.step)];
    case 'chooser': return shell.querySelector('#practice-categories').inert ? 'home' : 'cases';
    case 'case': return 'dialogue';
    case 'review': return 'review';
    case 'reflection': return shell.querySelector('#reflection-screen').dataset.state === 'chat' ? 'reflection-chat' : 'reflection';
    case 'signup': return shell.querySelector('#signup').dataset.step === 'done' ? 'signup-done' : 'signup';
    default: return null;
  }
}
