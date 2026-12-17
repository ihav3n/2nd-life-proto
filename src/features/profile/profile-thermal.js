import { reactionsGLSL } from '../../entity/entity-reactions.js';
import { plasmaVolumeGLSL } from '../../entity/plasma-volume.js';

const size = 288;
const palette = [
  [4, 12, 69], [9, 46, 194], [0, 134, 255], [0, 230, 245],
  [132, 249, 167], [255, 232, 41], [255, 115, 0], [255, 30, 6], [182, 4, 0],
];

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.);
  uv = vec2(p.x, 1. - p.y);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

// Use the same self-shadowed volume as practice and reflection.
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec4 sources[6];
uniform vec3 ramp[9];
uniform float phase;
uniform float radius;
${reactionsGLSL}
${plasmaVolumeGLSL}
void main() {
  vec2 p = (uv - .5) / radius;
  // Separate the carrier (G) and the two folds (R/B) before applying the
  // thermal palette. The same optical depth drives both flow and highlights.
  vec4 volume = plasmaVolume(p * vec2(1.22, -1.22),
    vec3(0., 1., 0.), vec3(1., 0., 0.), vec3(0., 0., 1.),
    phase, .74, vec4(1.8, 3., 1.1, .2), vec3(-.6, .8, .35), .52);
  vec3 light = plasmaToneMap(volume.rgb);
  vec2 flow = vec2(light.r - light.b, light.b - light.g);
  float fold = light.r + .45 * light.b - .22 * light.g;
  float heat = 0.;
  for (int i = 0; i < 6; ++i) {
    // Keep each peak anchored while the surrounding heat follows the folds.
    vec2 delta = p - sources[i].xy;
    delta += .55 * flow * smoothstep(.0, .38, length(delta));
    heat = max(heat, sources[i].z * exp(-sources[i].w * dot(delta, delta)));
  }
  float k = clamp(.02 + heat * 1.09 + fold * (.59 - heat * .43), 0., 1.) * 8.;
  int i = min(7, int(k));
  vec3 tint = mix(ramp[i], ramp[i+1], k - float(i)) / 255.;
  float glow = smoothstep(.18, .72, light.r + .55 * light.b);
  color = vec4(tint * (.68 + .38 * volume.a + .16 * glow) + .16 * glow, 1.);
}`;

function createRenderer(canvas, sources, radius) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, powerPreference: 'low-power',
  });
  const program = gl?.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const uniform = name => gl.getUniformLocation(program, name);
  gl.uniform4fv(uniform('sources[0]'), sources.flatMap(({ x, y, peak, falloff }) => [x, y, peak, falloff]));
  gl.uniform3fv(uniform('ramp[0]'), palette.flat());
  // The SVG labels occupy most of the canvas. Skip the entire margin when
  // marching rays, leaving a pixel for filtering along the clipped boundary.
  const margin = Math.max(0, Math.floor(size * (.5 - radius)) - 1);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(margin, margin, size - 2 * margin, size - 2 * margin);
  gl.uniform1f(uniform('radius'), radius);
  gl.uniform4f(uniform('uMatter'), 1, 1, 1, 1);
  gl.uniformMatrix3fv(uniform('uCloudView'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const rotation = uniform('uCloudRotation');
  const phase = uniform('phase');
  return {
    draw(time) {
      const t = 2.45 + time * .00032;
      gl.uniform3f(rotation, .45, -.6 + t * .34, .3);
      gl.uniform1f(phase, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { gl.deleteProgram(program); },
  };
}

function paintFallback(canvas, sources, radius) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const pixels = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    const y = ((row + .5) / size - .5) / radius;
    for (let column = 0; column < size; column++) {
      const x = ((column + .5) / size - .5) / radius;
      let heat = 0;
      for (const point of sources) {
        const distance = (x - point.x) ** 2 + (y - point.y) ** 2;
        heat = Math.max(heat, point.peak * Math.exp(-point.falloff * distance));
      }
      const k = Math.min(1, .02 + 1.09 * heat + .29 * Math.exp(-3.5 * (x * x + y * y))) * 8;
      const step = Math.min(7, Math.floor(k));
      const offset = (row * size + column) * 4;
      for (let c = 0; c < 3; c++) {
        const low = palette[step][c];
        pixels.data[offset + c] = low + (palette[step + 1][c] - low) * (k - step);
      }
      pixels.data[offset + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
}

export function mountDrop(host, points) {
  // Fit both the quiz preview and the labelled chart to the same volume.
  const radius = Math.max(.01, ...points.map(({ x, y }) => Math.hypot(x - .5, y - .5)));
  const sources = points.map(({ x, y, score }) => ({
    x: (x - .5) * .74 / radius, y: (y - .5) * .74 / radius,
    peak: score ** 1.25, falloff: 7.5 / Math.max(.3, score),
  }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let renderer;
  let frame;
  let lastDraw = 0;
  let elapsed = 0;

  function makeCanvas(className) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.className = className;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    host.replaceChildren(canvas);
    return canvas;
  }

  function fallback() {
    cancelAnimationFrame(frame);
    renderer?.dispose();
    renderer = null;
    paintFallback(makeCanvas('portrait-static'), sources, radius);
  }

  function tick(time) {
    if (time - lastDraw >= 1000 / 30 - 1) {
      elapsed += time - lastDraw;
      renderer.draw(elapsed);
      lastDraw = time;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || renderer === null) return;
    if (!renderer) {
      renderer = createRenderer(makeCanvas('portrait-drop'), sources, radius);
      if (!renderer) return fallback();
    }
    lastDraw = performance.now();
    renderer.draw(elapsed);
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }

  const viewport = new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    sync();
  });
  viewport.observe(host);
  host.addEventListener('webglcontextlost', fallback, true);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    cancelAnimationFrame(frame);
    viewport.disconnect();
    host.removeEventListener('webglcontextlost', fallback, true);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    renderer?.dispose();
  };
}
