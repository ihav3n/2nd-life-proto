import { reactionsGLSL } from '../../src/entity/entity-reactions.js';
import { plasmaVolumeGLSL } from '../../src/entity/plasma-volume.js';
import { createPortraitField, createPortraitUniforms, palette, portraitFieldGLSL, size } from '../../src/entity/portrait-field.js';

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
uniform float phase;
${reactionsGLSL}
${plasmaVolumeGLSL}
${portraitFieldGLSL}
void main() {
  float alpha = texture(uPortraitMask, uv).r;
  if (alpha == 0.) { color = vec4(0.); return; }
  vec2 p = (uv - .5) / uPortraitRadius;
  vec4 volume = portraitVolume(p * vec2(1.22, -1.22), vec3(0.), vec3(0.), vec3(0.),
    phase, 0., vec4(0.), vec3(0.), 0., 1.);
  color = portraitColor(p, volume, alpha);
}`;

function createRenderer(canvas, field) {
  const gl = canvas.getContext('webgl2', {
    alpha: true, antialias: false, depth: false, powerPreference: 'low-power',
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
  const uniforms = createPortraitUniforms(gl, program);
  uniforms.upload(field);
  const uniform = name => gl.getUniformLocation(program, name);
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
    dispose() {
      uniforms.dispose();
      gl.deleteProgram(program);
    },
  };
}

function paintFallback(canvas, { sources, radius, mask }) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const pixels = context.createImageData(size, size);
  for (let row = 0; row < size; row++) {
    const y = ((row + .5) / size - .5) / radius;
    for (let column = 0; column < size; column++) {
      const alpha = mask[row * size + column];
      if (!alpha) continue;
      const x = ((column + .5) / size - .5) / radius;
      // Approximate the two curved luminous sheets without a volume march.
      const r2 = x * x + y * y;
      const warm = Math.exp(-17 * (x - .16 * Math.cos(5 * y)) ** 2 - 3 * r2);
      const cool = Math.exp(-12 * (y + .19 * Math.sin(5 * x)) ** 2 - 2 * r2);
      let heat = 0;
      for (const point of sources) {
        const distance = (x + .09 * warm - point.x) ** 2 + (y - .1 * cool - point.y) ** 2;
        const peak = point.peak * Math.exp(-point.falloff * distance);
        heat += peak ** 4;
      }
      heat = Math.sqrt(Math.sqrt(heat));
      const k = Math.min(1, .02 + 1.06 * heat + (warm + .35 * cool) * (.46 - heat * .32)) * 8;
      const step = Math.min(7, Math.floor(k));
      const offset = (row * size + column) * 4;
      for (let c = 0; c < 3; c++) {
        const low = palette[step][c];
        pixels.data[offset + c] = low + (palette[step + 1][c] - low) * (k - step) + 48 * warm;
      }
      pixels.data[offset + 3] = alpha * (.48 + .52 * Math.exp(-4 * r2 * r2));
    }
  }
  context.putImageData(pixels, 0, 0);
}

export function mountDrop(host, points) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let renderer;
  let field;
  let frame;
  let lastDraw = 0;
  let elapsed = 0;

  function makeCanvas(className) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.className = className;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'display:block;width:100%;height:100%;filter:blur(2.5px)';
    host.replaceChildren(canvas);
    return canvas;
  }

  function fallback() {
    cancelAnimationFrame(frame);
    renderer?.dispose();
    renderer = null;
    paintFallback(makeCanvas('portrait-static'), field);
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
      field = createPortraitField(points);
      renderer = createRenderer(makeCanvas('portrait-drop'), field);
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
