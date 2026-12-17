// Display copy only. Behavioral IDs and exported preset keys stay stable.
import { emotionCatalog } from './emotion-map.js';
export const emotionLabels=Object.fromEntries(emotionCatalog.map(item=>[item.id,item.label]));
export const stateLabels={
  Idle:'Отдыхает',Noticing:'Замечает касание',Startled:'Вздрагивает',Curious:'Исследует',
  Excited:'Оживляется',Wary:'Осторожничает',Overwhelmed:'Перегружена',Relaxed:'Расслабляется',Listening:'Слушает',
};
