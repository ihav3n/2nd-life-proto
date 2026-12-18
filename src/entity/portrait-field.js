export const size = 288;
export const palette = [
  [6, 14, 78], [14, 59, 213], [0, 130, 255], [0, 202, 255],
  [95, 238, 222], [255, 220, 111], [255, 128, 47], [255, 45, 21], [203, 9, 17],
];

// Bake the feather once per chart. Distance to finite edges also works for
// concave scores. Overlapping fades round off the six corners in both renderers.
function makeMask(points, radius) {
  const mask = new Uint8Array(size * size);
  const edges = points.map(({ x, y }, index) => {
    const next = points[(index + 1) % points.length];
    const dx = next.x - x;
    const dy = next.y - y;
    const width = Math.min(radius * .4, .58 * Math.min(
      Math.hypot(x - .5, y - .5), Math.hypot(next.x - .5, next.y - .5),
    ));
    return { x, y, dx, dy, length2: Math.max(1e-8, dx * dx + dy * dy), width: Math.max(1 / size, width) };
  });
  const start = Math.floor(size * (.5 - radius));
  for (let row = start; row < size - start; row++) {
    const y = (row + .5) / size;
    for (let column = start; column < size - start; column++) {
      const x = (column + .5) / size;
      let inside = false;
      let alpha = 1;
      for (const edge of edges) {
        const u = x - edge.x;
        const v = y - edge.y;
        if ((v > 0) !== (v > edge.dy) && u < edge.dx * v / edge.dy) inside = !inside;
        const t = Math.max(0, Math.min(1, (u * edge.dx + v * edge.dy) / edge.length2));
        const distance = Math.sqrt((u - t * edge.dx) ** 2 + (v - t * edge.dy) ** 2);
        const f = Math.max(0, Math.min(1, distance / edge.width - .06));
        alpha *= f * f * (3 - 2 * f);
      }
      if (inside) mask[row * size + column] = Math.round(255 * alpha);
    }
  }
  return mask;
}

export function createPortraitField(points) {
  // Fit both the quiz preview and the labelled chart to the same volume.
  const radius = Math.max(.01, ...points.map(({ x, y }) => Math.hypot(x - .5, y - .5)));
  const sources = points.map(({ x, y, score }) => ({
    x: (x - .5) * .59 / radius, y: (y - .5) * .59 / radius,
    peak: score ** 1.25, falloff: 9 / Math.max(.3, score),
  }));
  return { radius, sources, mask: makeMask(points, radius) };
}

// Both renderers use the same six sources and opacity mask. Texture unit zero
// belongs to the lens pass, so the profile mask stays bound on unit one.
export function createPortraitUniforms(gl, program) {
  const at = name => gl.getUniformLocation(program, name);
  const sources = at('sources[0]');
  const radius = at('uPortraitRadius');
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(at('uPortraitMask'), 1);
  const ramp = at('ramp[0]');
  let current;
  return {
    upload(field) {
      if (current === field) return;
      current = field;
      gl.uniform3fv(ramp, (field.ramp ?? palette).flat());
      gl.uniform4fv(sources, field.sources.flatMap(({ x, y, peak, falloff }) => [x, y, peak, falloff]));
      gl.uniform1f(radius, field.radius);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, field.mask);
      gl.activeTexture(gl.TEXTURE0);
    },
    dispose() { gl.deleteTexture(texture); },
  };
}

export const portraitFieldGLSL = `
uniform float uPortrait;
uniform vec4 sources[6];
uniform vec3 ramp[9];
uniform sampler2D uPortraitMask;
uniform float uPortraitRadius;

// Separate the carrier and the two folds into G/R/B as the drop turns thermal.
vec4 portraitVolume(vec2 uv, vec3 pigment, vec3 hot, vec3 deep, float phase, float turbulence,
    vec4 lighting, vec3 direction, float softness, float morph) {
  return plasmaVolume(uv,
    mix(pigment, vec3(0., 1., 0.), morph),
    mix(hot, vec3(1., 0., 0.), morph),
    mix(deep, vec3(0., 0., 1.), morph),
    phase, mix(turbulence, .74, morph), mix(lighting, vec4(1.8, 3., 1.1, .2), morph),
    mix(direction, vec3(-.6, .8, .35), morph), mix(softness, .52, morph));
}

vec4 portraitColor(vec2 p, vec4 volume, float alpha) {
  vec3 light = plasmaToneMap(volume.rgb);
  vec2 flow = vec2(light.r - light.b, light.b - light.g);
  float fold = light.r + .45 * light.b - .22 * light.g;
  float heat = 0.;
  for (int i = 0; i < 6; ++i) {
    // Keep each peak anchored while the surrounding heat follows the folds.
    vec2 delta = p - sources[i].xy;
    delta += .36 * flow * smoothstep(.0, .38, length(delta));
    float peak = sources[i].z * exp(-sources[i].w * dot(delta, delta));
    heat += peak * peak * peak * peak;
  }
  heat = sqrt(sqrt(heat));
  float k = clamp(.02 + heat * 1.06 + fold * (.46 - heat * .32), 0., 1.) * 8.;
  int i = min(7, int(k));
  vec3 tint = mix(ramp[i], ramp[i+1], k - float(i)) / 255.;
  float glow = smoothstep(.18, .72, light.r + .55 * light.b);
  alpha *= .48 + .52 * volume.a;
  vec3 rgb = tint * (.74 + .28 * volume.a + .12 * glow) + .19 * glow;
  return vec4(min(rgb, vec3(1.)) * alpha, alpha);
}`;
