import { softContour } from '../shared/study-routes.js';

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

const originalPractice = {
  ...originalVolume,
  settings: { ...originalVolume.settings, opal: softContour ? 0 : 1, chroma: .07 },
};

export const practiceMenuAppearance = softContour ? originalPractice : {
  ...originalPractice,
  settings: {
    ...originalPractice.settings,
    surfaceFocus: 1,
    haloDensity: 55,
    haloBlur: 141,
    highlightBrightness: 144,
  },
};

const reviewAppearance = {
  ...practiceMenuAppearance,
  settings: { ...practiceMenuAppearance.settings, chroma: .1 },
};

// The soft reflection and sign-up keep the base palette's color gain.
const reflectionAppearance = softContour ? originalVolume : {
  ...practiceMenuAppearance,
  settings: { ...practiceMenuAppearance.settings, paletteTint: 1 },
};

export function modeAppearance(mode, original = false) {
  if (mode === 'review') return reviewAppearance;
  if (mode === 'reflection') return reflectionAppearance;
  if (mode === 'profile' && softContour) return originalPractice;
  if (mode === 'dialogue') return practiceMenuAppearance;
  if (mode === 'practice') return original ? originalPractice : practiceMenuAppearance;
}
