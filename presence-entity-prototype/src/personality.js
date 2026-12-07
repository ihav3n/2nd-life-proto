export const temperaments = [
  { id: 'calm', label: 'Спокойный', description: 'Мягко реагирует и быстро успокаивается' },
  { id: 'playful', label: 'Игривый', description: 'Любопытен, тянется к касаниям и оживленно откликается' },
  { id: 'timid', label: 'Пугливый', description: 'Легко пугается, постепенно привыкает к касаниям' },
];

export const defaultPersonality = {
  temperament: 'playful', mood: 0, strength: 1,
  tapResponse: true, audioResponse: true, audioSensitivity: 1,
  emotionColorStrength: 1, emotionShapeStrength: 1, emotionHalfLife: 14, emotionResponseSpeed: 1,
};

export const temperamentProfiles = {
  calm: { activation: .35, stimulation: .55, threshold: 2.4, tolerance: 2.5, recovery: 1.6, stiffness: 26, damping: 11, attention: .045, audio: .5, idle: .5, tempo: .65 },
  playful: { activation: .7, stimulation: 1, threshold: 2, tolerance: 2, recovery: .85, stiffness: 50, damping: 8, attention: .085, audio: 1, idle: 1, tempo: 1 },
  timid: { activation: .95, stimulation: 1.25, threshold: .35, tolerance: 1.4, recovery: .55, stiffness: 66, damping: 10, attention: .1, audio: .85, idle: .7, tempo: 1.35 },
};

const personalitySettingLabels={mood:'настроение',strength:'сила реакций',audioSensitivity:'чувствительность к звуку',tapResponse:'реакция на касания',audioResponse:'реакция на звук',emotionColorStrength:'влияние на цвет',emotionShapeStrength:'влияние на форму',emotionHalfLife:'затухание эмоции',emotionResponseSpeed:'скорость отклика'};

export function parsePersonality(value) {
  if (value === undefined) return { ...defaultPersonality };
  if (!value || !temperaments.some((item) => item.id === value.temperament)) {
    throw new Error('Неизвестный темперамент. Выберите другой пресет');
  }
  for (const [key,min,max] of [['mood',-1,1],['strength',0,2],['audioSensitivity',0,2]]) {
    if (typeof value[key] !== 'number' || !Number.isFinite(value[key]) || value[key] < min || value[key] > max) {
      throw new Error(`Некорректная настройка характера: ${personalitySettingLabels[key] ?? key}. Выберите другой пресет`);
    }
  }
  for (const key of ['tapResponse','audioResponse']) {
    if (typeof value[key] !== 'boolean') throw new Error(`Некорректная настройка характера: ${personalitySettingLabels[key] ?? key}. Выберите другой пресет`);
  }
  const expression = {};
  for (const key of ['emotionColorStrength','emotionShapeStrength']) {
    // Older version-1 presets have personality but no expression controls.
    const strength = value[key] === undefined ? defaultPersonality[key] : value[key];
    if (typeof strength !== 'number' || !Number.isFinite(strength) || strength < 0 || strength > 2) {
      throw new Error(`Некорректная настройка характера: ${personalitySettingLabels[key]}. Выберите другой пресет`);
    }
    expression[key] = strength;
  }
  const emotionHalfLife=value.emotionHalfLife===undefined ? defaultPersonality.emotionHalfLife : value.emotionHalfLife;
  if(typeof emotionHalfLife!=='number' || !Number.isFinite(emotionHalfLife) || emotionHalfLife<1 || emotionHalfLife>120){
    throw new Error('Некорректная настройка характера: затухание эмоции. Выберите другой пресет');
  }
  const emotionResponseSpeed=value.emotionResponseSpeed===undefined ? defaultPersonality.emotionResponseSpeed : value.emotionResponseSpeed;
  if(typeof emotionResponseSpeed!=='number' || !Number.isFinite(emotionResponseSpeed) || emotionResponseSpeed<.25 || emotionResponseSpeed>3){
    throw new Error('Некорректная настройка характера: скорость отклика. Выберите другой пресет');
  }
  return {
    temperament:value.temperament,mood:value.mood,strength:value.strength,
    tapResponse:value.tapResponse,audioResponse:value.audioResponse,audioSensitivity:value.audioSensitivity,
    ...expression,emotionHalfLife,emotionResponseSpeed,
  };
}
