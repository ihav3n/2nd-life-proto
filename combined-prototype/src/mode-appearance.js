import preset from '../presets/color-drop-2.json';

export const modePalettes = {
  profile: ['#151519', '#3b3c41', '#c5c7cd', '#202025'],
  practice: ['#466cdd', '#a059f8', '#ffdb32', '#305a88'],
  reflection: ['#459fd1', '#65c5f6', '#c9edff', '#4a99c4'],
  dialogue: preset.palette,
};

export const practiceMenuAppearance = {
  settings: {
    blobScale: 3.5,
    duration: 7,
    flow: .71,
    turbulence: 1,
    wobble: 2.7,
    softness: .34,
    chroma: .07,
    refraction: .85,
    glow: .8,
  },
  lighting: { intensity: .9, size: .35 },
  rotation: { speed: 18 },
};
