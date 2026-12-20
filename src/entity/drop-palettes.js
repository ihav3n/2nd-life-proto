import { modePalettes } from './mode-appearance.js';

const sky = ['#86b7ee', '#9ec3ef', '#c0defc', '#3c78cb'];
const pearl = ['#87a4de', '#c7b7fb', '#fff2f0', '#6277ad'];
const question = ['#9484ed', '#657fdc', '#fff1fd', '#393877'];
const answer = ['#699ee5', '#8985e1', '#e4faff', '#253f80'];

// Main colour, secondary colour, highlight and shadow, in display order.
export const dropPalettes = {
  practice: pearl,
  cases: pearl,
  dialogue: pearl,
  review: pearl,
  reflection: modePalettes.reflection,
  interior: sky,
  signup: modePalettes.reflection,
  success: ['#087a75', '#25dda1', '#c5ffe4', '#18bb81'],
  intro: ['#4561ab', '#7a54eb', '#ffe3ba', '#111c42'],
  mind: ['#422699', '#bf692e', '#faa375', '#0a4fa3'],
  question, answer,
  firstDrop: question, secondDrop: answer,
  introSky: sky,
};

// After the speech bubbles morph, the drops follow their colours until edited separately.
const linked = { firstDrop: 'question', secondDrop: 'answer' };

export function paletteFor(key, overrides = {}) {
  return overrides[key] ?? overrides[linked[key]] ?? dropPalettes[key];
}

export function rgbChannels(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function shaderPalette(colors) {
  return new Float32Array(colors.flatMap(rgbChannels).map(value => value / 255));
}
