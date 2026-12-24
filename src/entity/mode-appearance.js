const practicePalette = ['#466cdd', '#a059f8', '#ffdb32', '#305a88'];

export const modePalettes = {
  profile: ['#1155dd', '#16bcff', '#ffd76c', '#ff4727'],
  practice: practicePalette,
  reflection: ['#459fd1', '#65c5f6', '#c9edff', '#4a99c4'],
  dialogue: practicePalette,
};

// The volume and lens settings from before the contour was added.
const originalVolume = {
  settings: {
    blobScale: 3.5,
    duration: 7,
    flow: .71,
    turbulence: 1,
    wobble: 2.7,
    softness: .34,
    surfaceFocus: 0,
    opal: 0,
    refraction: .85,
    glow: .8,
  },
  lighting: { intensity: .9, size: .35 },
  rotation: { speed: 18 },
};

const originalDrop = {
  ...originalVolume,
  settings: { ...originalVolume.settings, chroma: .07 },
};

const reviewAppearance = {
  ...originalDrop,
  settings: { ...originalDrop.settings, chroma: .1 },
};

export function modeAppearance(mode) {
  if (mode === 'review') return reviewAppearance;
  // Reflection and sign-up keep the base palette's color gain.
  if (mode === 'reflection') return originalVolume;
  if (mode === 'practice' || mode === 'dialogue' || mode === 'profile') return originalDrop;
}
