const practicePalette = ['#466cdd', '#a059f8', '#ffdb32', '#305a88'];

export const modePalettes = {
  profile: ['#1155dd', '#16bcff', '#ffd76c', '#ff4727'],
  practice: practicePalette,
  reflection: ['#459fd1', '#65c5f6', '#c9edff', '#4a99c4'],
  dialogue: practicePalette,
};

const originalPractice = {
  settings: {
    blobScale: 3.5,
    duration: 7,
    flow: .71,
    turbulence: 1,
    wobble: 2.7,
    softness: .34,
    surfaceFocus: 0,
    opal: 1,
    chroma: .07,
    refraction: .85,
    glow: .8,
  },
  lighting: { intensity: .9, size: .35 },
  rotation: { speed: 18 },
};

const focusedPractice = {
  ...originalPractice,
  settings: {
    ...originalPractice.settings,
    surfaceFocus: 1,
    haloDensity: 55,
    haloBlur: 141,
    highlightBrightness: 144,
  },
};

const practiceMenuAppearance = originalPractice;

const reviewAppearance = {
  ...practiceMenuAppearance,
  settings: { ...practiceMenuAppearance.settings, chroma: .1 },
};

const reflectionAppearance = {
  ...focusedPractice,
  settings: { ...focusedPractice.settings, paletteTint: 1 },
};

export function modeAppearance(mode, original = false) {
  if (mode === 'review') return reviewAppearance;
  if (mode === 'dialogue') return practiceMenuAppearance;
  if (mode === 'reflection') return reflectionAppearance;
  if (mode !== 'practice') return undefined;
  return original ? originalPractice : practiceMenuAppearance;
}
