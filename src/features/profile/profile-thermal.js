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

// Project the moving folds of Color Drop through the six stationary sources.
// A short depth march avoids the full lighting pass on small mobile charts.
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec3 sources[6];
uniform vec3 ramp[9];
uniform float phase;
${reactionsGLSL}
${plasmaVolumeGLSL}
void main() {
  vec2 p = uv - .5;
  float heat = 0.;
  vec2 drift = .025 * vec2(sin(phase + 12. * p.y), cos(phase * 1.3 + 13. * p.x));
  for (int i = 0; i < 6; ++i) {
    vec2 delta = p + drift - (sources[i].xy - .5) * .72;
    heat = max(heat, sources[i].z * exp(-65. * dot(delta, delta) / max(.28, sources[i].z)));
  }
  float fold = 0.;
  float angle = .42 * sin(phase * .7);
  mat2 turn = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  for (int j = 0; j < 6; ++j) {
    vec3 q = vec3(p * 2.65, float(j) * .21 - .525);
    q.xz = turn * q.xz;
    vec4 medium = plasmaMedium(q, phase, .74, .42);
    fold += medium.x * (.12 + medium.z + .45 * medium.w);
  }
  float ink = 1. - exp(-fold * .14);
  float k = clamp(.015 + 1.06 * pow(heat, 1.42) + .46 * ink * ink, 0., 1.) * 8.;
  int i = min(7, int(k));
  color = vec4(mix(ramp[i], ramp[i+1], k - float(i)) / 255., 1.);
}`;

function createRenderer(canvas, points) {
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
  gl.uniform3fv(uniform('sources[0]'), points.flatMap(({ x, y, score }) => [x, y, score]));
  gl.uniform3fv(uniform('ramp[0]'), palette.flat());
  const phase = uniform('phase');
  return {
    draw(time) {
      gl.uniform1f(phase, time * .00032);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { gl.deleteProgram(program); },
  };
}

function paintFallback(canvas, points) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const pixels = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    const y = (row + .5) / size - .5;
    for (let column = 0; column < size; column++) {
      const x = (column + .5) / size - .5;
      let heat = 0;
      for (const point of points) {
        const distance = (x - (point.x - .5) * .72) ** 2 + (y - (point.y - .5) * .72) ** 2;
        heat = Math.max(heat, point.score * Math.exp(-65 * distance / Math.max(.28, point.score)));
      }
      const k = Math.min(1, .025 + 1.06 * heat ** 1.42 + .29 * Math.exp(-23 * (x * x + y * y))) * 8;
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
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let renderer;
  let frame;
  let lastDraw = 0;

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
    paintFallback(makeCanvas('portrait-static'), points);
  }

  function tick(time) {
    if (time - lastDraw >= 1000 / 30 - 1) {
      renderer.draw(time);
      lastDraw = time;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || renderer === null) return;
    if (!renderer) {
      renderer = createRenderer(makeCanvas('portrait-drop'), points);
      if (!renderer) return fallback();
    }
    renderer.draw(reduced.matches ? 0 : performance.now());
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
