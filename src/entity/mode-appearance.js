import preset from './presets/color-drop-2.json';

export const modePalettes = {
  profile: ['#1155dd', '#16bcff', '#ffd76c', '#ff4727'],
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
    softness: .13,
    surfaceFocus: 1,
    chroma: .07,
    refraction: .85,
    glow: .52,
  },
  lighting: { intensity: .24, size: .44, dispersion: .2 },
  rotation: { speed: 18 },
};

const originalPractice = {
  settings: { ...practiceMenuAppearance.settings, surfaceFocus: 0, softness: .34, glow: .8 },
  lighting: { intensity: .9, size: .35 },
  rotation: practiceMenuAppearance.rotation,
};

export function practiceAppearance(original) {
  return original ? originalPractice : practiceMenuAppearance;
}
