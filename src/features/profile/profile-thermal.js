const vertex = `#version 300 es
out vec2 position;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  position = corner * vec2(1., -1.);
  gl_Position = vec4(corner, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 position;
out vec4 color;
uniform vec3 sources[6];
uniform float time;
uniform sampler2D palette;

void main() {
  // Advect the material between the measurement sites. At the sites themselves
  // the displacement and temperature disturbance taper back to zero.
  vec2 p = position;
  float freeFlow = 1.;
  for (int i = 0; i < 6; i++) {
    vec2 d = p - sources[i].xy;
    float reach = mix(.012, .043, sources[i].z);
    freeFlow *= smoothstep(.0004, reach, dot(d, d));
  }
  vec2 flow = sin(p.yx * vec2(6., -5.) + time * vec2(.63, .46)
                + 1.3 * sin(p * 6. + time * vec2(-.4,.35)));
  vec2 q = p + freeFlow * (.025 * flow + .008 * sin(15. * p.yx + flow * 1.7 - time * .6));
  float density = 0., weight = 0., heat = 0.;
  for (int i = 0; i < 6; i++) {
    vec3 site = sources[i];
    vec2 d = q - site.xy;
    vec2 spine = q - .49 * site.xy;
    float core = exp(-22. * dot(d, d));
    float bridge = exp(-13. * dot(spine, spine));
    float influence = (core * core + .085 * bridge * bridge) / (.012 + dot(d, d));
    density += core + .37 * bridge;
    weight += influence;
    heat += site.z * influence;
  }

  float score = heat / max(weight, .0001);
  float current = sin(9. * q.x - 6. * q.y + 2. * flow.x + 1.4 * flow.y - time * .65);
  float folds = sin(current * 1.6 + 16. * q.y + flow.y * 2. + time * .54);
  float swell = freeFlow * (.071 * current + .022 * folds);
  float body = smoothstep(.29, 1.17, density);
  float temp = (.18 + .82 * score) * (.42 + .58 * body) + swell;
  vec3 pigment = texture(palette, vec2(clamp(temp, 0., 1.), .5)).rgb;

  // A rounded meniscus at the boundary and broader undulations inside.
  float skin = density - .52;
  float relief = mix(.57, .37, smoothstep(.25, .68, score));
  float height = sqrt(max(.002, skin)) * .22 + body * (.105 * score + swell * relief);
  vec3 normal = normalize(vec3(-dFdx(height), -dFdy(height), dFdx(p.x)));
  vec3 light = normalize(vec3(-.63 + .32 * sin(time * .47), .75, .87));
  vec3 halfVector = normalize(light + vec3(0., 0., 1.));
  float diffuse = max(dot(normal, light), 0.);
  float reflection = max(dot(normal, halfVector), 0.);
  float rim = pow(1. - normal.z, 2.);
  float shadow = smoothstep(.05, .9, density);
  vec3 lit = pigment * (.56 + .58 * diffuse) * (.73 + .27 * shadow);
  vec3 sheen = mix(vec3(.59, .78, 1.), vec3(1., .81, .68), smoothstep(.32, .62, score));
  lit += sheen * (.19 * pow(reflection, 14.) + .27 * pow(reflection, 74.));
  lit += vec3(.52, .64, 1.) * rim * (.35 + .55 * diffuse);
  float alpha = smoothstep(-.015, .025, skin);
  float haze = .35 * smoothstep(.045, .52, density);
  color = vec4(mix(pigment * haze, lit, alpha), mix(haze, 1., alpha));
}`;

function createRenderer(canvas, sources, ramp) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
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
  gl.uniform3fv(gl.getUniformLocation(program, 'sources[0]'), sources);
  const time = gl.getUniformLocation(program, 'time');
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 256, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, ramp);
  return {
    draw(seconds) {
      gl.uniform1f(time, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

// The chart is moved between the result, the transition layer and the profile.
// Let the DOM own its lifetime, including replacement on a subsequent quiz.
export function thermalSurface(sources, ramp, fallback) {
  if (!customElements.get('emsi-thermal')) {
    customElements.define('emsi-thermal', class extends HTMLElement {
      connectedCallback() {
        this.dispose ??= this.mount();
      }
      disconnectedCallback() {
        queueMicrotask(() => {
          if (this.isConnected) return;
          this.dispose?.();
          this.dispose = null;
        });
      }
    });
  }
  const host = document.createElement('emsi-thermal');
  host.style.display = 'block';
  host.mount = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 448;
    canvas.style.cssText = 'display:block;width:100%';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let disposed = false;
    let renderer;
    let frame;
    let elapsed = 0;
    let last = 0;

    function tick(now) {
      if (now - last >= 1000 / 30 - .5) {
        elapsed += Math.min(now - last, 80) / 1000;
        renderer.draw(elapsed);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      if (disposed || !visible || document.hidden || getComputedStyle(host).visibility !== 'visible') return;
      if (!renderer) {
        renderer = createRenderer(canvas, sources, ramp);
        if (!renderer) {
          showFallback();
          return;
        }
        host.replaceChildren(canvas);
      }
      renderer.draw(elapsed);
      last = performance.now();
      if (!reduced.matches) frame = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver((entries) => {
      visible = entries.at(-1).isIntersecting;
      sync();
    });
    observer.observe(host.parentNode);
    const shell = host.closest('.space-shell');
    const mode = new MutationObserver(sync);
    if (shell) mode.observe(shell, { attributes: true, attributeFilter: ['data-live-portrait'] });
    const material = shell?.querySelector('.mode-material');
    if (material) mode.observe(material, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    canvas.addEventListener('webglcontextlost', showFallback);

    function dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      mode.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      canvas.removeEventListener('webglcontextlost', showFallback);
      renderer?.dispose();
      renderer = null;
    }

    function showFallback() {
      dispose();
      const image = fallback();
      if (image) {
        image.style.cssText = canvas.style.cssText;
        host.replaceChildren(image);
      }
    }
    return dispose;
  };
  return host;
}
