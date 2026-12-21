import { paletteFor, rgbChannels } from '../../../entity/drop-palettes.js';
import { duet } from './duet.js';
import { webglRenderer } from './material.js';
import { makeFields, size } from './shapes.js';
import { softRenderer } from './soft.js';

const bufferDpr = Number(import.meta.env.VITE_MAX_BUFFER_DPR);
const maxDpr = bufferDpr > 0 ? Math.min(1.25, bufferDpr) : 1.25;
// The cloud is sampled with linear filtering and contains only soft details.
const cloudResolution = Math.min(256, Math.max(1, Math.round(size * maxDpr)));
const fallbackResolution = Math.min(160, cloudResolution);
const bubbleDpr = bufferDpr > 0 ? Math.min(2, bufferDpr) : 2;
let introFields;

// The controller owns the canvas inside an empty React host. A canvas with a
// WebGL context cannot switch to 2D in place, so read renderer.canvas after loss.
export function createIntroRenderer(canvas, overrides) {
  let palettes;
  function setPalettes(values) {
    const keys = ['intro', 'mind', 'question', 'answer', 'firstDrop', 'secondDrop', 'introSky'];
    palettes = Object.fromEntries(keys.map(key => [key, paletteFor(key, values).map(rgbChannels)]));
    palettes.introEdited = Boolean(values?.intro);
    palettes.mindEdited = Boolean(values?.mind);
  }
  setPalettes(overrides);
  const fields = introFields ??= makeFields();
  let gpu;
  let render;
  let lastFrame;
  let detailed = false;

  function resize() {
    const dpr = Math.min(detailed ? bubbleDpr : maxDpr, window.devicePixelRatio || 1);
    const side = Math.min(detailed ? 768 : 448, Math.max(1, Math.round(canvas.clientWidth * dpr)));
    if (canvas.width !== side) canvas.width = side;
    if (canvas.height !== side) canvas.height = side;
  }

  function releaseWebgl() {
    canvas.removeEventListener('webglcontextlost', fallback);
    gpu?.destroy();
    gpu = null;
  }

  function fallback() {
    releaseWebgl();
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    canvas.dataset.renderer = '2d';
    render = softRenderer(canvas, fields, fallbackResolution);
    // Reduced motion may leave the controller idle indefinitely.
    if (lastFrame) render(...lastFrame);
  }

  resize();
  try {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (gl) gpu = webglRenderer(gl, fields, cloudResolution);
  } catch (error) {
    console.warn('Color Drop', error.message);
  }
  if (gpu) {
    canvas.dataset.renderer = 'webgl';
    canvas.addEventListener('webglcontextlost', fallback);
    render = gpu.draw;
  } else {
    fallback();
  }

  return {
    get canvas() {
      return canvas;
    },
    resize,
    setPalettes,
    draw(position, elapsed, time, questionTime, fullScale) {
      // Spend the extra pixels on the silhouette only, keeping the expensive
      // volume pass fixed. Hysteresis avoids reallocations during a reversal.
      const distance = Math.abs(position - 2);
      const sharp = distance < (detailed ? .7 : .5);
      if (sharp !== detailed) {
        detailed = sharp;
        resize();
      }
      const state = duet(position, elapsed, time, fullScale);
      state.palettes = palettes;
      lastFrame = [position, time, state, questionTime];
      render(...lastFrame);
      return { depth: state.depth, scale: state.scale };
    },
    destroy() {
      releaseWebgl();
      render = lastFrame = null;
    },
  };
}
