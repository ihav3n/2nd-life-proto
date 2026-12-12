import entityProfile from './presets/color-drop-2.json';

const vertexSource = `
  attribute vec2 position;
  void main() {
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  uniform vec4 viewport;
  uniform vec3 eye;
  uniform vec2 rotation;
  uniform vec2 timeAndOrigin;
  uniform sampler2D noiseGrid;
  uniform vec3 entityViolet;
  uniform vec3 entityRose;
  uniform vec3 entityPeach;
  uniform vec3 entityCyan;

  float halo(vec2 uv, vec2 spread, float curve) {
    float x = uv.x / spread.x;
    float y = (uv.y - curve * x * x) / spread.y;
    return exp(-x * x - y * y);
  }

  vec3 lightPlane(vec3 ray, float depth, float tilt) {
    float distance = (eye.z - depth - eye.x * tilt) / max(0.25, -ray.z + ray.x * tilt);
    return vec3((eye.xy + ray.xy * distance) / viewport.xy, smoothstep(0.10, 0.88, distance));
  }

  float noise3D(vec3 p) {
    vec3 cell = floor(p);
    vec3 t = fract(p);
    t = t * t * (3.0 - 2.0 * t);
    // The grid's bilinear filter provides x/y interpolation. Offset successive z slices.
    vec2 slice = vec2(11.0, 19.0);
    vec2 uv = (cell.xy + t.xy + cell.z * slice + 0.5) / 64.0;
    return mix(texture2D(noiseGrid, uv).r, texture2D(noiseGrid, uv + slice / 64.0).r, t.z);
  }

  vec3 prismaticLight(float angle) {
    vec3 cool = mix(entityViolet, entityCyan, smoothstep(0.08, 0.60, angle));
    vec3 warm = mix(entityRose, entityPeach, smoothstep(0.78, 1.0, angle) * 0.62);
    return mix(cool, warm, smoothstep(0.43, 0.84, angle));
  }

  vec3 dustVolume(vec3 ray, vec3 background) {
    vec3 scattered = vec3(0.0);
    float transmission = 1.0;
    float drift = sin(timeAndOrigin.x * 0.41) * 0.24;

    for (int i = 0; i < 6; i++) {
      float depth = 0.32 - float(i) * 1.12;
      float distance = (eye.z - depth) / max(0.25, -ray.z);
      vec2 xy = (eye.xy + ray.xy * distance) / viewport.xy;
      vec3 p = vec3(xy * vec2(0.73, 1.35), depth * 0.84);
      p += vec3(drift * 0.35, drift * 0.24, 0.0);

      // Keep the folds coherent across depths and taper the volume around the horizon.
      float axis = p.x + p.y * 0.36 + 0.56 * sin(p.y * 0.94 + depth * 0.54);
      float falloff = exp(-axis * axis * 0.076 - (p.y - 0.72) * (p.y - 0.72) * 0.061);
      float shape = noise3D(p * 0.65);
      p.x += (shape - 0.5) * 2.35;
      p.y += (shape - 0.5) * 1.28;
      float detail = 0.56 * noise3D(p) + 0.27 * noise3D(p * 2.26) + 0.17 * noise3D(p * 5.1);
      float density = smoothstep(0.48, 0.78, detail) * falloff * smoothstep(0.18, 0.90, distance);
      float edge = smoothstep(0.58, 0.82, detail);
      float lit = 0.50 + 0.50 * sin(p.x * 0.69 - p.y * 0.47 + depth * 0.56 + timeAndOrigin.x * 0.38);
      vec3 tint = mix(entityViolet, prismaticLight(lit), 0.64) * 0.74;
      scattered += transmission * density * (0.105 + edge * 0.22) * tint;
      transmission *= 1.0 - density * 0.21;
    }
    return scattered + background * transmission;
  }

  void main() {
    // Two stacked render passes share the same camera. The upper one is composited in front of the cards.
    float ahead = step(0.5, gl_FragCoord.y / viewport.w);
    vec2 point = vec2(gl_FragCoord.x / viewport.z, 1.0 - fract(gl_FragCoord.y / (viewport.w * 0.5)));
    vec2 cameraRay = (point - vec2(0.5, timeAndOrigin.y)) * viewport.xy;
    vec3 ray = vec3(cameraRay.x * rotation.y - rotation.x, cameraRay.y, -rotation.y - cameraRay.x * rotation.x);

    vec3 color;
    if (ahead < 0.5) {
      vec3 atmosphere = lightPlane(ray, -4.6, 0.17);
      vec3 horizon = lightPlane(ray, -1.3, -0.16);
      vec3 reflection = lightPlane(ray, -0.15, 0.09);

      float drift = sin(timeAndOrigin.x * 0.52) * 0.16;
      float dawn = halo(atmosphere.xy - vec2(-1.25, 1.1), vec2(5.9, 2.5), 0.8);
      vec2 crest = horizon.xy - vec2(0.65 + drift, 0.48);
      float spill = halo(crest - vec2(0.0, 0.39), vec2(3.7, 1.14), 0.75);
      float pearl = halo(crest, vec2(2.75, 0.37), 0.84);
      float echo = halo(reflection.xy - vec2(-0.85 - drift, 1.48), vec2(2.8, 0.45), 0.30);

      float phase = crest.x * 0.57 - crest.y * 0.66 + timeAndOrigin.x * 0.57 + rotation.x * 1.1;
      vec3 light = prismaticLight(0.54 + 0.46 * sin(phase + 0.42));
      vec3 bloom = mix(entityViolet, light, 0.55);
      vec3 highlight = mix(light, vec3(1.0), 0.30);
      float bounce = sin(reflection.x * 0.49 + reflection.y * 0.42 - timeAndOrigin.x * 0.39);
      vec3 reflected = mix(entityCyan, entityRose, 0.32 + 0.28 * bounce);

      color = mix(entityViolet, entityCyan, 0.22) * 0.15 * dawn * atmosphere.z;
      color += bloom * 0.39 * spill * horizon.z;
      color += highlight * 0.61 * pearl * horizon.z;
      color += reflected * 0.31 * echo * reflection.z;
      color = dustVolume(ray, color);
    } else {
      vec3 foreground = lightPlane(ray, 0.77, 0.11);
      float wash = halo(foreground.xy - vec2(-0.82, 1.9), vec2(3.9, 1.08), 0.49);
      float lowerEdge = smoothstep(0.60, 0.93, point.y);
      float phase = foreground.x * 0.39 - foreground.y * 0.23 + timeAndOrigin.x * 0.48;
      color = prismaticLight(0.45 + 0.31 * sin(phase)) * 0.16 * wash * lowerEdge * foreground.z;
    }
    color = clamp(color, 0.0, 1.0);
    float alpha = max(color.r, max(color.g, color.b));
    gl_FragColor = vec4(color, alpha);
  }
`;

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function bindNoiseGrid(gl) {
  const size = 64;
  const pixels = new Uint8Array(size * size);
  let seed = 667;
  for (let i = 0; i < pixels.length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }

  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, size, size, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, pixels);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
}

function bindEntityColors(gl, program) {
  const swatches = document.createElement('canvas');
  swatches.width = entityProfile.palette.length;
  swatches.height = 1;
  const context = swatches.getContext('2d');
  entityProfile.palette.forEach((color, stop) => {
    context.fillStyle = color;
    context.fillRect(stop, 0, 1, 1);
  });

  const { data } = context.getImageData(0, 0, swatches.width, 1);
  ['entityViolet', 'entityRose', 'entityPeach', 'entityCyan'].forEach((name, stop) => {
    const offset = stop * 4;
    gl.uniform3f(gl.getUniformLocation(program, name), data[offset] / 255, data[offset + 1] / 255, data[offset + 2] / 255);
  });
}

export function createOnboardingLight() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, depth: false });
  if (!gl) return null;
  const vertex = createShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = createShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (vertex && fragment && program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (program) gl.deleteProgram(program);
    return null;
  }

  gl.useProgram(program);
  bindEntityColors(gl, program);
  bindNoiseGrid(gl);
  gl.uniform1i(gl.getUniformLocation(program, 'noiseGrid'), 0);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const viewport = gl.getUniformLocation(program, 'viewport');
  const eye = gl.getUniformLocation(program, 'eye');
  const rotation = gl.getUniformLocation(program, 'rotation');
  const timeAndOrigin = gl.getUniformLocation(program, 'timeAndOrigin');

  return function draw(far, near, { width, height, originY, perspective }, camera, verticalShift, time, amount) {
    if (gl.isContextLost() || amount < .008) return;
    const scale = Math.min(1, 780 / Math.max(width, height));
    const renderWidth = Math.max(1, Math.round(width * scale));
    const renderHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width !== renderWidth || canvas.height !== renderHeight * 2) {
      canvas.width = renderWidth;
      canvas.height = renderHeight * 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    gl.uniform4f(viewport, width / perspective, height / perspective, canvas.width, canvas.height);
    gl.uniform3f(eye, camera.x / perspective, (camera.y - verticalShift) / perspective, camera.z / perspective);
    gl.uniform2f(rotation, camera.sin, camera.cos);
    gl.uniform2f(timeAndOrigin, time, originY / height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    far.globalAlpha = amount;
    far.drawImage(canvas, 0, renderHeight, renderWidth, renderHeight, 0, 0, width, height);
    near.globalAlpha = amount;
    near.drawImage(canvas, 0, 0, renderWidth, renderHeight, 0, 0, width, height);
  };
}
