import React, { useEffect, useRef } from 'react';
import { parseColor } from './components/ui/color-picker.jsx';
import { prepareWavePalette } from './wave-palette.js';
import { createColorTransition, defaultTransition, transitionGLSL } from './color-transition.js';
import { defaultLighting, createLensPass } from './light-effects.js';
import { createReactionUniforms, reactionsGLSL } from './entity-reactions.js';
import { plasmaVolumeGLSL } from './plasma-volume.js';
import { defaultRotation, createCloudRotationUniforms } from './cloud-rotation.js';

const vertex = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uResolution;
uniform float uTime;
uniform float uDensity;
uniform float uSmoothness;
uniform float uColors;
uniform float uSpeed;
uniform float uMorph;
uniform float uShape;
uniform float uSharpness;
uniform float uHeat;
uniform float uGlow;
uniform vec3 uWarmPalette[4];
uniform float uCoolHueOffset;
out vec4 fragColor;
${transitionGLSL}
${reactionsGLSL}
${plasmaVolumeGLSL}

const float TAU = 6.28318530718;

uint hashU(uint x) {
  x ^= x >> 16; x *= 0x85EBCA6Bu;
  x ^= x >> 13; x *= 0xC2B2AE35u;
  x ^= x >> 16;
  return x;
}
uint hashU2(uvec2 p) { return hashU(p.x * 0x9E3779B9u ^ hashU(p.y)); }
float rand2(ivec2 p) { return float(hashU2(uvec2(p + 4096)) >> 8) / 16777216.0; }

float noise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rand2(i), rand2(i + ivec2(1, 0)), u.x),
             mix(rand2(i + ivec2(0, 1)), rand2(i + ivec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise(p);
    p *= 2.02;
    amp *= 0.5;
  }
  return sum / 0.9375;
}

vec2 flow(vec2 p, float t) {
  float a = TAU * noise(p + 11.3) + t;
  float m = 0.35 + 0.65 * noise(p + 27.9);
  return vec2(cos(a), sin(a)) * m;
}

vec3 palette(float p, vec3 a, vec3 b, vec3 c, vec3 d) {
  float bandCount = max(uColors - 1.0, 1.0);
  p += sin(p * TAU * bandCount) * (0.025 / bandCount) * (1.0 - uSmoothness);
  // One smooth Bezier curve in unwrapped OKLCH, without per-stop plateaus.
  float v = 1.0 - p;
  return a * v*v*v + 3.0*b*v*v*p + 3.0*c*v*p*p + d*p*p*p;
}

vec3 lchToLinear(vec3 lch) {
  float a = lch.y * cos(lch.z), b = lch.y * sin(lch.z);
  vec3 lms = vec3(lch.x + .3963377774*a + .2158037573*b,
                  lch.x - .1055613458*a - .0638541728*b,
                  lch.x - .0894841775*a - 1.2914855480*b);
  lms = lms*lms*lms;
  return mat3(4.0767416621,-1.2684380046,-.0041960863,
             -3.3077115913,2.6097574011,-.7034186147,
              .2309699292,-.3413193965,1.7076147010) * lms;
}

vec3 displayColor(vec3 lch) {
  // Compress chroma at constant hue/lightness instead of clipping channels
  // into flat white/gray islands when an interpolated hue leaves sRGB.
  float low = 0.0, high = lch.y;
  for (int i = 0; i < 8; i++) {
    float chroma = (low + high) * 0.5;
    vec3 candidate = lchToLinear(vec3(lch.x, chroma, lch.z));
    if (all(greaterThanEqual(candidate, vec3(0.0))) && all(lessThanEqual(candidate, vec3(1.0)))) low = chroma;
    else high = chroma;
  }
  vec3 rgb = max(lchToLinear(vec3(lch.x, low, lch.z)), 0.0);
  return mix(rgb * 12.92, 1.055 * pow(rgb, vec3(1.0/2.4)) - 0.055, step(vec3(.0031308), rgb));
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
  p = reactToInput(p * 2.0) * 0.5;
  p *= 3.0;
  p = colorMorph(p);
  p = mat2(0.98, -0.2, 0.2, 0.98) * p;
  p *= vec2(1.18, 0.82);
  float t = uTime * (0.025 + uSpeed * 0.32);

  float density = mix(1.05, 2.4, uDensity);
  vec2 warp1 = flow(p * (1.05 + density * 0.16) + 3.2, t);
  vec2 warp2 = flow(p * (1.55 + density * 0.25) + 8.6, -t * 0.72);
  vec2 q = p + (0.04 + 0.24 * uMorph) * warp1 + (0.02 + 0.1 * uMorph) * warp2;
  float broad = fbm(q * density + vec2(t * 0.23, -t * 0.13));
  float detail = fbm(q * (density * 1.95) + 7.4 + vec2(-t * 0.17, t * 0.11));

  // A radial contour has exactly one boundary along each ray. Using the
  // warped material coordinates here folds the silhouette over itself and
  // creates holes, detached wisps and abrupt islands of opaque material.
  vec2 silhouette = p * vec2(0.92, 1.05);
  float r = length(silhouette);
  vec2 direction = silhouette / max(r, 0.0001);
  float angle = atan(silhouette.y, silhouette.x);
  float contourNoise = fbm(direction * (1.0 + uDensity) + vec2(t * 0.12, -t * 0.09));
  float lobes = sin(2.0 * angle + t * 0.4) * 0.5 + cos(3.0 * angle - t * 0.3) * 0.32 + sin(5.0 * angle + 1.8) * 0.18;
  float deformation = uShape * emotionalDetail() * (0.025 + (0.12 + 0.09 * uMorph) * lobes + (contourNoise - 0.5) * (0.04 + uMorph * 0.14));
  float contourRadius = 0.55 + deformation;

  vec2 material = q * vec2(0.92, 1.05);
  float pigmentField = (sqrt(dot(material, material) + 0.035) - 0.187) / 0.88
    + (broad - 0.5) * (0.12 + uMorph * 0.12)
    + (detail - 0.5) * mix(0.045, 0.012, uSmoothness);
  // Soft compression preserves gradients where a clamp would turn the
  // entire negative/overbright region into a flat palette endpoint.
  float pigmentX = (pigmentField - 0.48) * 2.1;
  float pigment = 0.5 + 0.5 * pigmentX / sqrt(1.0 + pigmentX * pigmentX);
  vec3 cool = palette(pigment, vec3(.65,.12,4.55), vec3(.55,.20,4.70), vec3(.55,.18,5.75), vec3(.35,.12,5.4));
  vec3 hot = palette(pigment, uWarmPalette[0], uWarmPalette[1], uWarmPalette[2], uWarmPalette[3]);
  // Choose one hue arc for the entire surface. Choosing a shortest arc per
  // pixel flips direction at 180 degrees and makes isolated color patches.
  cool.z += uCoolHueOffset;
  vec3 materialLch = mix(cool, hot, uHeat);

  float core = exp(-dot((q + vec2(0.08, -0.04)) * vec2(1.0, 1.12), (q + vec2(0.08, -0.04)) * vec2(1.0, 1.12)) * 3.4);
  materialLch.x += (1.0 - materialLch.x) * core * 0.08;
  vec3 mainLch=mix(materialLch,mix(vec3(.58,.22,4.7+uCoolHueOffset),uWarmPalette[1],uHeat),.95);
  mainLch.y*=1.35;
  vec3 color=displayColor(emotionalLchLayer(mainLch,.2));
  vec3 coreLch=mix(vec3(.65,.2,5.75+uCoolHueOffset),uWarmPalette[2],uHeat);
  coreLch.y*=1.35;
  vec3 deepLch=mix(vec3(.4,.2,5.4+uCoolHueOffset),uWarmPalette[3],uHeat);
  deepLch.y*=1.3;
  vec4 volume=plasmaVolume(silhouette/max(contourRadius,.2),plasmaDecode(color),
    plasmaDecode(displayColor(emotionalLchLayer(coreLch,1.0))),
    plasmaDecode(displayColor(emotionalLchLayer(deepLch,0.0))),t,uDensity,
    vec4(1.8,2.65,.3+uGlow*.5,uGlow*.35),vec3(-.65,.65,.55),
    clamp(mix(.12,.6,uSmoothness)*(1.0-uSharpness*.45),0.0,1.0));
  color=plasmaEncode(plasmaToneMap(volume.rgb));
  // Radiance is already integrated through opacity. Do not dim luminous
  // clouds by multiplying that energy by density a second time.
  float alpha=max(volume.a,max(color.r,max(color.g,color.b)));
  color/=max(alpha,.0001);
  // The halo is the continuation of the material, never a separate pigment
  // painted across its boundary. This removes the colored seam at the rim.
  float dither = (rand2(ivec2(gl_FragCoord.xy)) - 0.5) / 255.0;
  fragColor = vec4(clamp(reactiveLight(color) + dither, 0.0, 1.0) * alpha, alpha);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('WaveEntity shader:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

const defaults = { density: 42, smoothness: 67, colors: 4, speed: 24, morph: 51, shape: 55, sharpness: 38, heat: 86, glow: 48 };
const defaultColors = ['#fff4d2', '#ffd36c', '#ff8848', '#df3d64'];

export function WaveEntity({ settings = defaults, colors = defaultColors, transition = defaultTransition, lighting = defaultLighting, rotation = defaultRotation, view, reactions, className = '' }) {
  const canvasRef = useRef(null);
  const settingsRef = useRef(settings);
  const colorsRef = useRef(colors);
  const transitionRef = useRef(transition);
  transitionRef.current = transition;
  const viewRef = useRef(view);
  viewRef.current = view;
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const lightingRef = useRef(lighting);
  lightingRef.current = lighting;
  const drawStaticRef = useRef(null);
  settingsRef.current = settings;
  colorsRef.current = colors;

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power', premultipliedAlpha: true, stencil: false });
    if (!gl) return undefined;

    const vs = compile(gl, gl.VERTEX_SHADER, vertex);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    if (!vs || !fs || !program) return undefined;
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('WaveEntity program:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return undefined;
    }

    gl.useProgram(program); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(gl.createVertexArray());
    const lens = createLensPass(gl, program);
    const pushReactions = createReactionUniforms(gl, program, reactions);
    const pushRotation = createCloudRotationUniforms(gl, program);
    const uniform = (name) => gl.getUniformLocation(program, name);
    const uniforms = {
      resolution: uniform('uResolution'), time: uniform('uTime'), density: uniform('uDensity'), smoothness: uniform('uSmoothness'), colors: uniform('uColors'), warmPalette: uniform('uWarmPalette[0]'),
      speed: uniform('uSpeed'), morph: uniform('uMorph'), shape: uniform('uShape'), sharpness: uniform('uSharpness'), heat: uniform('uHeat'), glow: uniform('uGlow'),
      colorMotion: uniform('uColorMotion'), coolHueOffset: uniform('uCoolHueOffset'),
    };
    let raf = 0, startedAt = performance.now(), previous = 0, size = '';
    let renderWidth=1,renderHeight=1;
    let uploadedColors = null;
    const colorTransition = createColorTransition();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let still = reduce.matches;
    const resize = () => {
      const native=window.devicePixelRatio||1,dpr=Math.min(native,1.5);
      renderWidth=Math.max(1,Math.round(canvas.clientWidth*dpr));
      renderHeight=Math.max(1,Math.round(canvas.clientHeight*dpr));
      const w=Math.max(1,Math.round(canvas.clientWidth*native));
      const h=Math.max(1,Math.round(canvas.clientHeight*native));
      const key=`${w}x${h}:${renderWidth}x${renderHeight}`;
      if(size!==key){size=key;canvas.width=w;canvas.height=h;gl.uniform2f(uniforms.resolution,renderWidth,renderHeight);}
    };
    const drawFrame = (now, elapsed) => {
      resize();
      lens.begin(lightingRef.current, renderWidth, renderHeight);
      pushReactions(now, still);
      pushRotation(now, rotationRef.current, still, viewRef.current);
      const s = settingsRef.current || defaults;
      gl.uniform1f(uniforms.time, elapsed);
      gl.uniform1f(uniforms.density, (s.density ?? defaults.density) / 100);
      gl.uniform1f(uniforms.smoothness, (s.smoothness ?? defaults.smoothness) / 100);
      gl.uniform1f(uniforms.colors, s.colors ?? defaults.colors);
      gl.uniform1f(uniforms.speed, (s.speed ?? defaults.speed) / 100);
      gl.uniform1f(uniforms.morph, (s.morph ?? defaults.morph) / 100);
      gl.uniform1f(uniforms.shape, (s.shape ?? defaults.shape) / 100);
      gl.uniform1f(uniforms.sharpness, (s.sharpness ?? defaults.sharpness) / 100);
      gl.uniform1f(uniforms.heat, (s.heat ?? defaults.heat) / 100);
      gl.uniform1f(uniforms.glow, (s.glow ?? defaults.glow) / 100);
      if (uploadedColors !== colorsRef.current) {
        uploadedColors = colorsRef.current;
        const palette = prepareWavePalette(uploadedColors.slice(0, 4).map((color) => parseColor(color) ?? parseColor('#ffffff')));
        colorTransition.setTarget(palette, now, transitionRef.current, still);
      }
      if (still) colorTransition.finish();
      const frame = colorTransition.sample(now);
      gl.uniform3fv(uniforms.warmPalette, new Float32Array(frame.palette.flat()));
      gl.uniform4fv(uniforms.colorMotion, frame.motion);
      gl.uniform1f(uniforms.coolHueOffset, frame.coolHueOffset);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lens.end(lightingRef.current);
      previous = now;
    };
    const draw = (now) => {
      // Reduced motion freezes geometry, while slow emotional color and
      // live status can still settle after a contact or a mood change.
      if (!previous || now - previous >= 1000 / 30) drawFrame(now, still ? 0 : (now - startedAt) / 1000);
      raf = requestAnimationFrame(draw);
    };
    drawStaticRef.current = () => drawFrame(performance.now(), 0);
    const onMotion = (event) => {
      still = event.matches; cancelAnimationFrame(raf);
      if (!still) startedAt = performance.now();
      previous = 0;
      raf = requestAnimationFrame(draw);
    };
    reduce.addEventListener('change', onMotion);
    raf = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => { if (still) draw(performance.now()); });
    observer.observe(canvas);

    return () => { cancelAnimationFrame(raf); observer.disconnect(); reduce.removeEventListener('change', onMotion); drawStaticRef.current = null; lens.dispose(); gl.deleteProgram(program); };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) drawStaticRef.current?.();
  }, [settings, colors, lighting]);

  return <canvas ref={canvasRef} className={`wave-entity ${className}`} aria-hidden="true" />;
}
