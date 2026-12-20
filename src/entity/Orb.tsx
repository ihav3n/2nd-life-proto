// Adapted from SmoothUI Orb (MIT): https://smoothui.dev/docs/components/orb
import { useEffect, useRef, useState } from "react";
import { createColorTransition, defaultTransition, transitionGLSL } from './color-transition.js';
import { defaultLighting, createLensPass } from './light-effects.js';
import { createReactionUniforms, reactionsGLSL } from './entity-reactions.js';
import { dropPalettes, shaderPalette } from './drop-palettes.js';
import { reflectionInteriorGLSL } from './reflection-interior.js';
import { opalLightGLSL } from './opal-light.js';
import { plasmaVolumeGLSL } from './plasma-volume.js';
import { createPortraitUniforms, portraitFieldGLSL, type createPortraitField } from './portrait-field.js';
import { defaultRotation, createCloudRotationUniforms, createCloudView } from './cloud-rotation.js';

/**
 * A configurable WebGL2 orb: a lit sphere with colour marbling inside it.
 *
 * Two ideas carry the whole thing.
 *
 * The loop is seamless by construction, not by crossfade. Every point walks a
 * circle in a flow field whose angle advances by exactly one turn per loop, so
 * the displacement returns to where it started. Neighbouring points begin at
 * different angles, and that is what reads as swirling — offset the whole
 * domain by one shared vector instead and you get a pulse.
 *
 * Colour is mixed in OkLab. The midpoint between two stops stays clean instead
 * of going muddy through sRGB, each picked colour reproduces exactly at its own
 * stop, and the hue ripple is a real rotation in the a/b plane.
 *
 * A participating-medium march integrates self-shadowed light through moving
 * 3D color masses. There is no opaque lit surface or painted specular lobe.
 *
 * Contains two public-domain pieces of prior art, marked at their definitions:
 * the MurmurHash3 finalizer (Austin Appleby) and the OkLab transform matrices
 * (Björn Ottosson).
 */

export interface OrbProps {
  /**
   * Rim dispersion. Splits the palette lookup per channel toward the edge, the
   * way a lens fringes.
   */
  aberration?: number;
  /** Which colour dominates. `0.5` is even; below favours the first stop. */
  balance?: number;
  /** Interior cell size. Small is busy, large is one slow swell. */
  blobScale?: number;
  /** Hue ripple through the palette. */
  chroma?: number;
  className?: string;
  /** Two to four stops. Two read as a material, four as iridescent. */
  colors?: string[];
  /** Four OkLab stops controlled by a live carousel pose. */
  paletteLab?: Float32Array;
  /** Lets the owning scene request a frame after changing a live value. */
  invalidate?: { current: (() => void) | null };
  portrait?: { amount: number; field: ReturnType<typeof createPortraitField> | null };
  camera?: { depth: number; sky?: Float32Array };
  appearance?: { current?: {
    settings: Partial<Pick<OrbProps, 'blobScale' | 'duration' | 'flow' | 'turbulence' | 'wobble' | 'softness' | 'chroma' | 'refraction' | 'glow' | 'surfaceFocus' | 'opal'>>
      & { customPalette?: number; paletteTint?: number; haloDensity?: number; haloBlur?: number; highlightBrightness?: number };
    lighting: typeof defaultLighting;
    rotation: typeof defaultRotation;
  } };
  /** Lightness contrast around the midpoint. */
  contrast?: number;
  /** Seconds for one full, seamless loop. */
  duration?: number;
  /** How far the flow field carries the field over a loop. */
  flow?: number;
  /** A halo cast outside the silhouette. `0` is none. */
  glow?: number;
  /** Film grain. Also hides the banding large soft gradients show. */
  grain?: number;
  /** Internal scatter, offset away from the highlight. Fake subsurface. */
  inner?: number;
  /** Fresnel-driven hue rotation — thin-film sheen. */
  iridescence?: number;
  /** Light direction, x. */
  lightX?: number;
  /** Light direction, y. */
  lightY?: number;
  /** Freeze on the current frame. */
  paused?: boolean;
  /** Shared logical clock supplied by the conversation's pause controller. */
  clock?: () => number;
  /** Bends the noise lookup by the surface normal. */
  refraction?: number;
  /** Fresnel edge brightness. This is what reads as glass. */
  rim?: number;
  /** Blends the palette toward plain diffuse shading. */
  shading?: number;
  /** Rotates the palette. */
  shift?: number;
  /** Rendered size. Numbers are pixels. */
  size?: number | string;
  /** Edge feather. `0` still resolves to about 1.5 device pixels. */
  softness?: number;
  /** Strength of the moving silhouette mask. */
  surfaceFocus?: number;
  opal?: number;
  /** Specular highlight strength. */
  specular?: number;
  /** Strength of the second, nested warp — marbling rather than blobs. */
  turbulence?: number;
  /** Silhouette deformation, so the orb is a drop rather than a ball. */
  wobble?: number;
  transition?: { mode: string; duration: number; strength?: number };
  lighting?: typeof defaultLighting;
  rotation?: typeof defaultRotation;
  view?: ReturnType<typeof createCloudView>;
  reactions?: { sample: ReactionSample; sampleReduced?: ReactionSample };
}

type ReactionSample = (now: number) => {
  touch: number[]; audio: number[]; life: number[]; behavior: number[];
  character?: number[]; emotion?: number[]; emotionExtra?: number[]; nuance?: number[]; expressionStrength?: number[]; matter?: number[];
};

/** The editor's own defaults, which are a good orb rather than a neutral one. */
const DEFAULTS = {
  aberration: 0.8,
  balance: 0.5,
  blobScale: 3,
  chroma: 1,
  colors: ["#ff5aab", "#ffd4e9", "#d93088"],
  contrast: 1,
  duration: 7,
  flow: 0.6,
  glow: 0,
  grain: 0.6,
  inner: 0.38,
  iridescence: 0,
  lightX: -0.6,
  lightY: -1,
  refraction: 0.25,
  rim: 1.3,
  shading: 0.05,
  shift: 0.23,
  softness: 0.005,
  surfaceFocus: 0,
  opal: 0,
  specular: 0.2,
  turbulence: 0.4,
  wobble: 0,
} as const;

const MAX_STOPS = 4;
const MAX_OUTPUT_DPR = 1.5;
const MAX_MATERIAL_DPR = 1.25;
const MAX_MATERIAL_SIZE = 416;
// Software WebGL runners can cap the backing buffer without changing layout.
const bufferDpr = Number(import.meta.env.VITE_MAX_BUFFER_DPR);
const RGB_MAX = 255;
const SRGB_KNEE = 0.040_45;
const TAU = Math.PI * 2;
/** Ambient motion gains nothing from 120 Hz. */
const AMBIENT_FRAME_MS = 1000 / 30;
const TRANSITION_FRAME_MS = 1000 / 60;
const LIGHT_Z = 0.65;
const BALANCE_BASE = 5;
/** Keeps rendering slightly before the orb scrolls into view. */
const ROOT_MARGIN = "120px";

/* The covering triangle is built from gl_VertexID, so there is no vertex
   buffer and no attribute state to manage. */
const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;   // the hash needs full 32-bit ints

uniform vec2  uRes;
uniform float uPhase;
uniform float uReflectionTime;
uniform vec3  uLab[4];
uniform float uCount;
uniform float uScaleN;
uniform float uFlow;
uniform float uTurb;
uniform float uShift;
uniform float uBalance;
uniform float uChroma;
uniform float uContrast;
uniform float uRim;
uniform float uSpec;
uniform float uInner;
uniform float uShading;
uniform float uRefract;
uniform float uIrid;
uniform float uAberr;
uniform float uGrain;
uniform float uSoft;
uniform float uOpal;
uniform float uPaletteTint;
uniform float uCustomPalette;
uniform float uOpalTime;
uniform float uHighlightBrightness;
uniform float uWobble;
uniform float uGlow;
uniform vec3  uLight;

out vec4 fragColor;
${transitionGLSL}
${reactionsGLSL}
${plasmaVolumeGLSL}
${opalLightGLSL}
${portraitFieldGLSL}
${reflectionInteriorGLSL}

const float TAU = 6.28318530718;
const float RAD = 0.62;         // leave room for the more fluid, asymmetric silhouette

/* MurmurHash3 finalizer, Austin Appleby, public domain. Exact at any lattice
   coordinate, so unlike a fract(sin(...)) hash it never bands as the input
   grows — which matters for the grain, whose input runs into the thousands. */
uint hashU(uint x) {
  x ^= x >> 16; x *= 0x85EBCA6Bu;
  x ^= x >> 13; x *= 0xC2B2AE35u;
  x ^= x >> 16;
  return x;
}
uint hashU2(uvec2 p) { return hashU(p.x * 0x9E3779B9u ^ hashU(p.y)); }
uint hashU3(uvec3 p) { return hashU(p.x * 0x9E3779B9u ^ hashU(p.y) ^ hashU(p.z) * 0x27D4EB2Fu); }
float rand2(ivec2 p) { return float(hashU2(uvec2(p + 4096)) >> 8) / 16777216.0; }
float rand3(ivec3 p) { return float(hashU3(uvec3(p + 4096)) >> 8) / 16777216.0; }

float vnoise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rand2(i),               rand2(i + ivec2(1, 0)), u.x),
             mix(rand2(i + ivec2(0, 1)), rand2(i + ivec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 3; k++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; }
  return s / 0.875;
}

/* Each point walks its own circle, completing exactly one turn per loop. */
vec2 flowField(vec2 p) {
  float ang = TAU * vnoise(p + 11.3) + uPhase;
  float mag = 0.35 + 0.65 * vnoise(p + 27.9);
  return vec2(cos(ang), sin(ang)) * mag;
}

/* Fresnel-driven hue rotation in the a/b plane — thin-film sheen. */
vec3 iridesce(vec3 lab, float f) {
  float a = uIrid * f * -2.2;
  float c = cos(a), s = sin(a);
  return vec3(lab.x, c * lab.y - s * lab.z, s * lab.y + c * lab.z);
}

vec3 labRamp(float x) {
  float xx = clamp(x, 0.0, 1.0) * (uCount - 1.0);
  vec3 c = mix(uLab[0], uLab[1], clamp(xx, 0.0, 1.0));
  c = mix(c, uLab[2], clamp(xx - 1.0, 0.0, 1.0));
  c = mix(c, uLab[3], clamp(xx - 2.0, 0.0, 1.0));
  return c;
}

vec3 paletteLab(float t) {
  float x = pow(clamp(0.5 + 0.5 * cos(TAU * t), 0.0, 1.0), uBalance);
  vec3 lab = labRamp(x);
  float ang = TAU * (t * 2.0 + 0.123);
  lab.yz += 0.17 * uChroma * length(lab.yz) * vec2(sin(ang), cos(ang * 1.37 + 1.1));
  /* Cap to roughly the sRGB chroma ceiling. Scaling a/b keeps the hue angle;
     overshooting and clamping RGB later posterises into flat patches. */
  float ch = length(lab.yz);
  if (ch > 0.33) { lab.yz *= 0.33 / ch; }
  // A bounded contrast curve has no clipped white plateau at the pale stop
  // of generated palettes. Contrast 1 remains the identity.
  float light=pow(max(lab.x,.000001),uContrast);
  float dark=pow(max(1.0-lab.x,.000001),uContrast);
  lab.x=light/(light+dark);
  return lab;
}

/* OkLab transform, Björn Ottosson, public domain. */
vec3 oklabToLinear(vec3 c) {
  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  vec3 lms = vec3(l_ * l_ * l_, m_ * m_ * m_, s_ * s_ * s_);
  return mat3( 4.0767416621, -1.2684380046, -0.0041960863,
              -3.3077115913,  2.6097574011, -0.7034186147,
               0.2309699292, -0.3413193965,  1.7076147010) * lms;
}

vec3 linearToSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055;
  return mix(lo, hi, step(0.0031308, c));
}

vec3 emotionalLinearLayer(vec3 lab,float layer){
  lab=emotionalLabLayer(lab,layer);
  // Reduce chroma at fixed hue and lightness. RGB clipping would turn the
  // emotional tint into flat islands around saturated palette stops.
  float low=0.0,high=1.0;
  for(int i=0;i<8;i++){
    float scale=(low+high)*.5;
    vec3 rgb=oklabToLinear(vec3(lab.x,lab.yz*scale));
    if(all(greaterThanEqual(rgb,vec3(0.0)))&&all(lessThanEqual(rgb,vec3(1.0))))low=scale;
    else high=scale;
  }
  return max(oklabToLinear(vec3(lab.x,lab.yz*low)),0.0);
}

vec3 emotionalLinear(vec3 lab){return emotionalLinearLayer(lab,smoothstep(.56,.72,lab.x));}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / min(uRes.x, uRes.y);
  // Expand the visible aperture before the camera square reaches the viewport.
  float entry = smoothstep(0., .84, uDive);
  float daylight = smoothstep(.30, .93, uDive);
  float aperture = 1. - smoothstep(.70 + .27 * entry, 1., length(uv));
  aperture = mix(aperture, 1., smoothstep(.83, .96, uDive));
  vec3 interior = vec3(0.);
  if (daylight > 0.) {
    // Match the fifth card's 46dvh artwork inside the 118dvh camera square.
    // Keep the luminous center above the answer and the quieter edge below it.
    vec2 point = reactToInput(uv) * vec2(1., -1.) * (1.18 / (.46 * 2.)) + vec2(0., .29);
    interior = reactiveLight(reflectionInterior(point, uReflectionTime));
    if (daylight == 1.) {
      fragColor = vec4(interior, 1.) * aperture;
      return;
    }
  }
  vec2 chartPlane = uv;
  float morph = smoothstep(0., 1., uPortrait);
  vec2 chartUV = vec2(.5, -.5) * chartPlane + .5;
  float coverage = morph > 0. ? texture(uPortraitMask, chartUV).r : 0.;
  if (morph >= 1. && coverage == 0.) { fragColor = vec4(0.); return; }
  uv = reactToInput(uv) / (1. + 1.65 * entry);
  uv = colorMorph(uv);
  // Bound the inverse warp even at maximum deformation. Reserve space for
  // both the largest possible lobe and its halo throughout the whole loop.
  float strength = 0.07 * max(uWobble, 0.0);
  strength /= 1.0 + strength * 1.74;
  float minWarp = 1.0 - strength * 1.74;
  uv /= min(RAD, 0.78 * minWarp);
  strength *= emotionalDetail();
  // Give the form a steady diagonal posture so the deformation reads as a
  // liquid presence, not a circular badge.
  uv = mat2(0.8480, -0.5299, 0.5299, 0.8480) * uv;

  /* Silhouette wobble. Integer harmonics of the angle keep it continuous all
     the way round; integer multiples of the phase keep it periodic in time.
     Faded in with radius so the rim deforms like a drop while the core stays
     put — which also keeps it away from atan()'s singularity at the centre. */
  if (uWobble > 0.0) {
    float r0 = length(uv);
    float th = atan(uv.y, uv.x + 1e-6);
    float wob = 0.42 * sin(2.0 * th + uPhase)
              + 0.32 * sin(3.0 * th - 2.0 * uPhase)
              + 0.18 * sin(5.0 * th + 3.0 * uPhase)
              + 0.82 * cos(th - 0.65 + uPhase);
    uv *= 1.0 - strength * wob * smoothstep(0.0, 0.5, r0);
  }

  // Keep one volume and one animation clock across the entire swipe.
  vec2 chartPoint = (chartUV - .5) / max(.01, uPortraitRadius);
  uv = mix(uv, chartPoint * vec2(1.22, -1.22), morph);
  float r = length(uv);
  float pixelWidth = fwidth(r);
  if (coverage == 0. && daylight == 0. && outsidePlasma(uv)) {
    fragColor = vec4(0.0);
    return;
  }
  vec2 pd = uv / max(r, 1.0);
  float z = sqrt(max(1.0 - dot(pd, pd), 0.0));
  vec3 n = vec3(pd, z);

  /* Domain warping. The base fBm is static; all the motion comes from warping
     its input through the looping flow field, and nesting a second warp is
     what turns smooth blobs into marbled, ink-in-water flow. */
  vec2 p0 = (pd - n.xy * uRefract) * uScaleN;
  vec2 p1 = p0 + uFlow * flowField(p0);
  vec2 p2 = p1 + uTurb * flowField(p1 * 1.7 + 5.2);
  float t = mix(0.5, fbm(p2 + 3.7), 1.35) + uShift;

  float fres3 = pow(1.0 - n.z, 3.0);
  vec3 lab = iridesce(paletteLab(t), fres3);

  vec3 base;
  if (uAberr > 0.001) {
    // Dispersion: the palette lookup shifts per channel, strongest at the rim.
    float d = uAberr * 0.05 * r * r;
    base = vec3(emotionalLinear(iridesce(paletteLab(t - d), fres3)).r,
                emotionalLinear(lab).g,
                emotionalLinear(iridesce(paletteLab(t + d), fres3)).b);
  } else {
    base = emotionalLinear(lab);
  }
  base = max(base, 0.0);
  // Generated palettes start with a pale highlight. Keep that highlight
  // local; the gas itself carries the main chromatic pigment.
  vec3 primary=mix(uLab[1],uLab[0],smoothstep(.04,.1,length(uLab[0].yz)));
  vec3 plasmaHot=emotionalLinearLayer(vec3(min(.82,uLab[2].x),uLab[2].yz*uChroma*.8),1.0);
  vec3 deep=uLab[3];
  vec3 plasmaDeep=emotionalLinearLayer(vec3(max(.25,min(deep.x,.72)),deep.yz*uChroma*.83),0.0);
  vec3 plasmaPigment=mix(base,emotionalLinearLayer(vec3(primary.x,primary.yz*uChroma*.83),.2),.95);
  // Share the opening card's pigment and light without a second volume pass.
  float thickness = sqrt(max(0., 1. - dot(uv, uv) / (.94 * .94)));
  vec2 parallax = vec2(sin(.54 * uOpalTime), cos(.47 * uOpalTime));
  vec2 point = (uv + .27 * thickness * parallax * uSurfaceFocus) * vec2(.31, -.31) + .5;
  float angle = .32 * sin(uOpalTime * .48);
  vec2 cloud = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * (point - .5) * 2.28;
  float a = atan(cloud.y, cloud.x + .00001);
  float phase = .68 * uOpalTime;
  cloud *= 1. - (.072*sin(3.*a+phase)+.065*cos(2.*a-phase)+.05*sin(5.*a+phase))*smoothstep(.05,.6,length(cloud));
  // Retain the stand's palette adjustments in the underlying volume.
  float opalMix = uOpal * .9;
  plasmaPigment = mix(plasmaPigment, vec3(.27,.38,.67), opalMix);
  plasmaHot = mix(plasmaHot, vec3(1.,.89,.73), opalMix);
  plasmaDeep = mix(plasmaDeep, vec3(.068,.11,.26), opalMix);
  vec4 volume = portraitVolume(mix(uv, cloud, uOpal), plasmaPigment, plasmaHot, plasmaDeep,
    mix(uPhase, phase, uOpal), clamp(uTurb,0.,1.),
    vec4(1.3+uSpec,2.2+uShading*1.5,.25+uInner*.7+uGlow*.2,uRim*.15),
    vec3(uLight.xy,max(.3,uLight.z*.35)),clamp(.2+uSoft*2.,0.,1.), morph);
  vec3 outCol=linearToSrgb(plasmaToneMap(volume.rgb));
  float alpha=max(volume.a,max(outCol.r,max(outCol.g,outCol.b)));
  if (uOpal > 0.) {
    vec2 waves = opalWaves(point, uOpalTime);
    vec3 dye = mix(vec3(.19,.55,1.), vec3(.48,.33,.92), waves.y);
    dye = mix(dye, vec3(1.,.55,.36), waves.x * waves.x * .76);
    vec3 pearl = opalLight(point, uOpalTime, outCol, dye, waves.x, waves.y, 1.);
    vec3 surface = opalSurface(pearl, uv, cloud, phase, thickness, parallax, uHighlightBrightness);
    pearl = mix(pearl, surface, uSurfaceFocus);
    float luminance = dot(pearl, vec3(.2126, .7152, .0722));
    // Carry the same moving light through the swipe, tinting its shadows
    // and highlights with the reflection palette.
    if (uPaletteTint > 0.) {
      vec3 shadow = mix(uLab[3], uLab[0], waves.y);
      vec3 tint = mix(shadow, uLab[1], smoothstep(.3, .78, luminance));
      tint = mix(tint, uLab[2], smoothstep(.75, 1.17, luminance));
      tint.x = clamp(.15 + .79 * luminance, 0., 1.);
      vec3 sky = linearToSrgb(max(vec3(0.), oklabToLinear(tint)));
      pearl = mix(pearl, sky, uPaletteTint);
    }
    // Use the speaker's smoothed expression for the dark and light folds.
    // The reflection palette and neutral menu have no speaker tint.
    float emotion = max(uFeelingShape.w, max(max(uEmotion.x, uEmotion.y), max(uEmotion.z, uEmotion.w)));
    if (emotion > 0. && uPaletteTint < 1.) {
      vec2 accent = vec2(-.07, .035) * uEmotion.x + vec2(-.10, -.10) * uEmotion.y
        + vec2(.09, .08) * uEmotionA.y
        + vec2(.11, -.09) * uEmotion.w + vec2(.13, -.10) * uEmotionA.x;
      vec3 lab = vec3(clamp(.12 + .76 * luminance, .18, .99), accent);
      vec3 tone = emotionalLinearLayer(lab, smoothstep(.36, 1.08, luminance));
      float weight = smoothstep(0., .8, emotion) * (1. - uPaletteTint);
      pearl = mix(pearl, linearToSrgb(tone), weight * .94);
    }
    pearl = mix(vec3(luminance), pearl, clamp(uChroma / .07, 0., 1.6));
    if (uCustomPalette > 0.) {
      vec3 baseTint = mix(uLab[0], uLab[1], waves.y * .72);
      vec3 dyed = mix(uLab[3], baseTint, smoothstep(.18, .72, luminance));
      dyed = mix(dyed, uLab[2], smoothstep(.69, 1.18, luminance));
      pearl = mix(pearl, linearToSrgb(max(vec3(0.), oklabToLinear(dyed))), uCustomPalette * .85);
    }
    pearl = opalCompress(pearl);
    float skin = mix(1. - smoothstep(.67, 1.21, r), 1., uSurfaceFocus);
    outCol = mix(outCol, pearl * skin, uOpal);
    alpha = mix(alpha, skin, uOpal);
  }
  outCol/=max(alpha,.0001);
  // Grain plus an always-on deband dither, stepped to 24 frames per loop so it
  // animates without breaking the seam.
  int frame = int(uPhase / TAU * 24.0);
  outCol += (rand3(ivec3(ivec2(gl_FragCoord.xy), frame)) - 0.5)
          * (uGrain * 0.1 + .014 * uOpal + 1.0 / 255.0);

  outCol = clamp(outCol, 0.0, 1.0);
  fragColor = vec4(reactiveLight(outCol) * alpha, alpha);
  if (uSurfaceFocus > 0.) {
    // Limit coverage to the moving contour. Keep the original volume inside.
    float feather = opalFeather(1., pixelWidth);
    float body = 1. - smoothstep(.94 - feather, .94 + feather, r);
    fragColor *= mix(1., body, uSurfaceFocus);
  }
  if (daylight > 0.) fragColor = mix(fragColor, vec4(interior, 1.), daylight);
  if (uDive > 0.) fragColor *= mix(1., aperture, smoothstep(0., .24, uDive));
  if (morph > 0.) {
    fragColor = mix(fragColor, portraitColor(chartPoint, volume, coverage), smoothstep(.05, 1., morph));
  }
}`;

/**
 * Any CSS colour to OkLab, in two steps because neither alone is enough.
 *
 * `getComputedStyle` resolves `var()` and named colours, but Chrome hands back
 * `oklch(0.72 0.21 322)` verbatim rather than converting it — read that as three
 * sRGB channels and a magenta comes out blue. A 1x1 2D canvas rasterises
 * whatever syntax survives into actual pixels, which is the only step that
 * cannot lie about the result.
 */
const cssToOklab = (input: string): [number, number, number] => {
  const probe = document.createElement("span");
  probe.style.color = input;
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();

  const surface = document.createElement("canvas");
  surface.width = 1;
  surface.height = 1;
  const ctx = surface.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return [1, 0, 0];
  }
  ctx.fillStyle = resolved;
  ctx.fillRect(0, 0, 1, 1);
  const [r8, g8, b8] = ctx.getImageData(0, 0, 1, 1).data;

  return rgbToOklab([r8, g8, b8]);
};

export const rgbToOklab = (channels: number[]): [number, number, number] => {
  // biome-ignore-start lint/style/useNumericSeparators: published colour-space constants, kept digit-for-digit against the reference
  const [r, g, b] = channels.map((channel) => {
    const u = channel / RGB_MAX;
    return u <= SRGB_KNEE ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
  // biome-ignore-end lint/style/useNumericSeparators: published colour-space constants
};

const compileShader = (
  gl: WebGL2RenderingContext,
  type: number,
  source: string
) => {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

export default function Orb({ className, size = 240, transition = defaultTransition, lighting = defaultLighting, rotation = defaultRotation, view, reactions, clock, paletteLab, portrait, camera, appearance, invalidate, ...rest }: OrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The fallback lives here rather than in the caller: a stand-in drawn by
  // whoever embeds the orb ends up painted over the canvas, which hides the
  // real thing on every machine that can render it.
  const [supported, setSupported] = useState(true);

  // Read inside the loop rather than closed over, so turning a knob pushes a
  // uniform instead of tearing down and rebuilding the GL context.
  const syncConfig = useRef<(() => void) | null>(null);
  const config = useRef({ ...DEFAULTS, ...rest });
  config.current = { ...DEFAULTS, ...rest };
  const transitionRef = useRef(transition);
  transitionRef.current = transition;
  const viewRef = useRef(view);
  viewRef.current = view;
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const lightingRef = useRef(lighting);
  lightingRef.current = lighting;
  const portraitRef = useRef(portrait);
  portraitRef.current = portrait;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const appearanceRef = useRef(appearance);
  appearanceRef.current = appearance;
  const paletteLabRef = useRef(paletteLab);
  paletteLabRef.current = paletteLab;
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const clockRef = useRef(clock);
  clockRef.current = clock;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false, // a covering triangle has no geometric edges to sample
      depth: false,
      powerPreference: "low-power",
      premultipliedAlpha: true,
      stencil: false,
    });
    if (!gl) {
      setSupported(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!(vs && fs && program)) {
      setSupported(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      setSupported(false);
      return;
    }
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL2RenderingContext.useProgram is not a React hook.
    gl.useProgram(program);
    let lens: ReturnType<typeof createLensPass>;
    try {
      lens = createLensPass(gl, program);
    } catch {
      gl.deleteProgram(program);
      setSupported(false);
      return;
    }
    const pushReactions = createReactionUniforms(gl, program);
    const pushRotation = createCloudRotationUniforms(gl, program);
    // Recoverable: a failed first attempt must not disable the orb forever.
    setSupported(true);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND); // the shader writes premultiplied RGBA straight out

    const at = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      aberr: at("uAberr"),
      balance: at("uBalance"),
      chroma: at("uChroma"),
      contrast: at("uContrast"),
      count: at("uCount"),
      flow: at("uFlow"),
      glow: at("uGlow"),
      grain: at("uGrain"),
      inner: at("uInner"),
      irid: at("uIrid"),
      lab: at("uLab"),
      light: at("uLight"),
      phase: at("uPhase"),
      refract: at("uRefract"),
      res: at("uRes"),
      rim: at("uRim"),
      scaleN: at("uScaleN"),
      shading: at("uShading"),
      shift: at("uShift"),
      soft: at("uSoft"),
      surfaceFocus: at("uSurfaceFocus"),
      opal: at("uOpal"),
      customPalette: at("uCustomPalette"),
      sky: at("uSky[0]"),
      paletteTint: at("uPaletteTint"),
      opalTime: at("uOpalTime"),
      highlightBrightness: at("uHighlightBrightness"),
      wobble: at("uWobble"),
      spec: at("uSpec"),
      turb: at("uTurb"),
      colorMotion: at('uColorMotion'),
      portrait: at('uPortrait'),
      dive: at('uDive'),
      reflectionTime: at('uReflectionTime'),
    };
    const portraitUniforms = createPortraitUniforms(gl, program);

    const colorTransition = createColorTransition();
    let uploadedColors: string[] | null = null;
    const noColorMotion = new Float32Array(4);
    let uploadedAppearance: NonNullable<OrbProps['appearance']>['current'];

    const defaultSky = shaderPalette(dropPalettes.interior);
    const pushConfig = () => {
      uploadedAppearance = appearanceRef.current?.current;
      const c = uploadedAppearance ? { ...config.current, ...uploadedAppearance.settings } : config.current;
      const stops = c.colors.slice(0, MAX_STOPS);
      if (!paletteLabRef.current && uploadedColors !== c.colors) {
        uploadedColors = c.colors;
        const palette = Array.from({ length: MAX_STOPS }, (_, i) => {
          const [l, a, b] = cssToOklab(stops[Math.min(i, stops.length - 1)]);
          return [l, Math.hypot(a, b), Math.atan2(b, a)];
        });
        for (let i = 0; i < MAX_STOPS; i++) {
          if (palette[i][1] < .005) palette[i][2] = palette.find((stop) => stop[1] >= .005)?.[2] ?? 0;
          if (i > 0) {
            const delta = palette[i][2] - palette[i - 1][2];
            palette[i][2] = palette[i - 1][2] + Math.atan2(Math.sin(delta), Math.cos(delta));
          }
        }
        colorTransition.setTarget(palette, clockRef.current?.() ?? performance.now(), transitionRef.current,
          window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }
      gl.uniform1f(u.count, paletteLabRef.current ? MAX_STOPS : Math.max(2, Math.min(stops.length, MAX_STOPS)));
      // The prop reads as blob size, so invert it into cell frequency.
      gl.uniform1f(u.scaleN, 1.45 / Math.max(c.blobScale, 0.05));
      gl.uniform1f(u.flow, c.flow);
      gl.uniform1f(u.turb, c.turbulence);
      gl.uniform1f(u.shift, c.shift);
      gl.uniform1f(u.balance, BALANCE_BASE ** ((0.5 - c.balance) * 2));
      gl.uniform1f(u.chroma, c.chroma);
      gl.uniform1f(u.contrast, c.contrast);
      gl.uniform1f(u.rim, c.rim);
      gl.uniform1f(u.spec, c.specular);
      gl.uniform1f(u.inner, c.inner);
      gl.uniform1f(u.shading, c.shading);
      gl.uniform1f(u.refract, c.refraction);
      gl.uniform1f(u.irid, c.iridescence);
      gl.uniform1f(u.aberr, c.aberration);
      gl.uniform1f(u.grain, c.grain);
      gl.uniform1f(u.soft, c.softness);
      gl.uniform1f(u.surfaceFocus, c.surfaceFocus);
      gl.uniform1f(u.opal, c.opal);
      gl.uniform3fv(u.sky, cameraRef.current?.sky ?? defaultSky);
      gl.uniform1f(u.customPalette, uploadedAppearance?.settings.customPalette ?? 0);
      gl.uniform1f(u.paletteTint, uploadedAppearance?.settings.paletteTint ?? 0);
      gl.uniform1f(u.highlightBrightness, (uploadedAppearance?.settings.highlightBrightness ?? 100) / 100);
      gl.uniform1f(u.wobble, c.wobble);
      gl.uniform1f(u.glow, c.glow);
      gl.uniform3f(u.light, c.lightX, c.lightY, LIGHT_Z);
    };

    let renderWidth = 0, renderHeight = 0;
    let materialWidth = 0, materialHeight = 0;
    let materialScale = 1;

    function resizeMaterial() {
      renderWidth = Math.max(1, Math.round(materialWidth * materialScale));
      renderHeight = Math.max(1, Math.round(materialHeight * materialScale));
      gl.uniform2f(u.res, renderWidth, renderHeight);
    }
    let hasSize = false;
    let lastDive = 0, lastPortrait = 0;
    let reflectionTime = 0;
    let opalTime = 0;

    const renderFrame = () => {
      const time = clockRef.current?.() ?? performance.now();
      const live = appearanceRef.current?.current;
      const map = portraitRef.current;
      const lighting = live?.lighting ?? lightingRef.current;
      lastDive = cameraRef.current?.depth ?? 0;
      lastPortrait = map?.amount ?? 0;
      // The interior already carries its own highlights. Fade out the exterior bloom.
      const fade = Math.max(lastPortrait, lastDive);
      const light = fade ? { ...lighting, intensity: lighting.intensity * (1 - fade) } : lighting;
      lens.begin(light, renderWidth, renderHeight);
      if (live !== uploadedAppearance) pushConfig();
      pushReactions(time, reduce.matches, reactionsRef.current);
      pushRotation(time, live?.rotation ?? rotationRef.current, reduce.matches || config.current.paused, viewRef.current);
      if (paletteLabRef.current) {
        gl.uniform3fv(u.lab, paletteLabRef.current);
        gl.uniform4fv(u.colorMotion, noColorMotion);
      } else {
        if (reduce.matches) colorTransition.finish();
        const frame = colorTransition.sample(time);
        const lab = frame.palette.flatMap(([l, c, h]: number[]) => [l, c * Math.cos(h), c * Math.sin(h)]);
        gl.uniform3fv(u.lab, new Float32Array(lab));
        gl.uniform4fv(u.colorMotion, frame.motion);
      }
      gl.uniform1f(u.opalTime, opalTime);
      gl.uniform1f(u.dive, lastDive);
      if (lastDive > 0) gl.uniform1f(u.reflectionTime, reflectionTime);
      gl.uniform1f(u.portrait, lastPortrait);
      if (map?.field && map.amount > 0) portraitUniforms.upload(map.field);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      lens.end(light, live?.settings.surfaceFocus ?? 0,
        (live?.settings.haloDensity ?? 100) / 100, (live?.settings.haloBlur ?? 100) / 100);
    };

    let failed = false;
    const draw = () => {
      if (!hasSize || failed) return;
      try {
        renderFrame();
      } catch {
        // A driver can reject a render target even after the initial link succeeds.
        // Leave the last layout in place and let the scene's CSS artwork take over.
        failed = true;
        stop();
        setSupported(false);
      }
    };

    let phase = 0;
    let pending = 0;
    let last = 0;
    let previousVsync = 0;
    let slowFrames = 0;
    let raf = 0;
    let redraw = 0;
    let running = false;
    let onScreen = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const drawOnDemand = () => Boolean(invalidate && reduce.matches);
    const requestDraw = () => {
      if (running || redraw || failed || !hasSize || !onScreen) return;
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        draw();
      });
    };

    const tick = (now: number) => {
      if (config.current.paused) { stop(); return; }
      raf = requestAnimationFrame(tick);
      // Some GPUs cannot sustain the volume shader at the default resolution.
      // Measure vsync separately from the capped render cadence and dialogue clock.
      const frameTime = previousVsync ? now - previousVsync : 0;
      if (frameTime > 26) slowFrames += frameTime > 80 ? 4 : 2;
      else slowFrames = Math.max(0, slowFrames - 1);
      previousVsync = now;
      if (slowFrames >= 8 && materialScale > .4 && hasSize) {
        materialScale = Math.max(.4, materialScale * .68);
        slowFrames = 0;
        resizeMaterial();
      }
      const time = clockRef.current?.() ?? now;
      // Match changing colours and camera motion to the gesture. Keep the
      // quieter cadence for drift and compositor-only shifts of the canvas.
      const inTransition = uploadedAppearance !== appearanceRef.current?.current
        || lastDive !== (cameraRef.current?.depth ?? 0)
        || lastPortrait !== (portraitRef.current?.amount ?? 0);
      const interval = inTransition ? TRANSITION_FRAME_MS : AMBIENT_FRAME_MS;
      const dt = last ? Math.min(Math.max(0, time - last), 100) : interval;
      last = time;
      pending += dt;
      /* Half a frame of slack: without it, a display whose vsync divides the
         cap almost exactly drops an extra frame and the cadence stutters. */
      if (pending < interval - dt * 0.5) {
        return;
      }
      const duration = appearanceRef.current?.current?.settings.duration ?? config.current.duration;
      // The refracted layers drift continuously across the orb's phase wrap.
      if (!reduce.matches && cameraRef.current?.depth) {
        reflectionTime += pending / 1000 * config.current.duration / duration;
      }
      opalTime = reduce.matches ? 0 : opalTime + pending / 1000 * 7 / duration;
      phase = reduce.matches ? 0 : (phase + pending / 1000 / duration) % 1;
      pending = 0;
      gl.uniform1f(u.phase, phase * TAU);
      draw();
    };

    const start = () => {
      if (running || failed || config.current.paused || !onScreen || drawOnDemand()) {
        return;
      }
      cancelAnimationFrame(redraw);
      redraw = 0;
      running = true;
      last = previousVsync = slowFrames = 0;
      pending = 0;
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      if (raf) {
        cancelAnimationFrame(raf);
      }
      raf = 0;
      cancelAnimationFrame(redraw);
      redraw = 0;
    };

    const applyMotionPreference = () => {
      if (config.current.paused) {
        stop();
        return;
      }
      if (reduce.matches) {
        phase = reflectionTime = opalTime = 0;
        gl.uniform1f(u.phase, 0);
      }
      if (drawOnDemand()) {
        stop();
        requestDraw();
      } else {
        start();
      }
    };

    syncConfig.current = () => {
      const changed = uploadedAppearance !== appearanceRef.current?.current;
      pushConfig();
      applyMotionPreference();
      if (!config.current.paused || changed) requestDraw();
    };
    if (invalidate) invalidate.current = requestDraw;

    pushConfig();
    gl.uniform1f(u.phase, 0);

    const observer = new ResizeObserver(([entry]) => {
      // Keep the buffers across hidden scenes. A zero-sized box is temporary.
      const { width, height } = entry.contentRect;
      const wasVisible = hasSize;
      hasSize = width > 0 && height > 0;
      if (!hasSize) return;

      // WebKit may only expose CSS pixels. Use the untransformed content box:
      // a rotated canvas or a scene in flight has a different bounding rect.
      const box = entry.devicePixelContentBoxSize?.[0];
      const native = window.devicePixelRatio || 1;
      const dpr = Math.min(native, bufferDpr > 0 ? bufferDpr : MAX_OUTPUT_DPR, MAX_OUTPUT_DPR);
      const w = Math.max(1, Math.round((box?.inlineSize ?? width * native) * (dpr / native)));
      const h = Math.max(1, Math.round((box?.blockSize ?? height * native) * (dpr / native)));
      const scale = Math.min(1, MAX_MATERIAL_DPR / dpr, MAX_MATERIAL_SIZE / Math.max(w, h));
      const sourceW = Math.max(1, Math.round(w * scale));
      const sourceH = Math.max(1, Math.round(h * scale));
      if (wasVisible && canvas.width === w && canvas.height === h && materialWidth === sourceW && materialHeight === sourceH) return;
      materialWidth = sourceW;
      materialHeight = sourceH;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      resizeMaterial();
      draw();
    });
    try {
      observer.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      observer.observe(canvas);
    }

    /* Scrolled out of view is the common case. Nothing is gained by burning
       GPU on an orb nobody can see. */
    const seen = new IntersectionObserver(
      (entries) => {
        onScreen = entries.at(-1)?.isIntersecting ?? true;
        if (onScreen) {
          start();
          requestDraw();
        } else {
          stop();
        }
      },
      { rootMargin: ROOT_MARGIN }
    );
    seen.observe(canvas);

    // Removing the shared canvas reveals the current scene's fallback.
    const onContextLost = () => {
      stop();
      setSupported(false);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    reduce.addEventListener("change", applyMotionPreference);
    applyMotionPreference();

    return () => {
      syncConfig.current = null;
      if (invalidate) invalidate.current = null;
      stop();
      observer.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      reduce.removeEventListener("change", applyMotionPreference);
      portraitUniforms.dispose();
      lens.dispose();
      gl.deleteProgram(program);
      /* Deliberately NOT calling WEBGL_lose_context here. React remounts
         effects in development, and the second pass gets the same canvas back
         with a context that is still lost — the program then fails to link and
         the component latches into its fallback for good. Dropping the canvas
         is enough; the context goes with it. */
    };
  }, [supported, invalidate]);

  // Synchronize committed props even when animation is paused or reduced.
  // Keep the GPU resources stable; never convert colors on every frame.
  useEffect(() => {
    syncConfig.current?.();
  });

  const dimension = typeof size === "number" ? `${size}px` : size;

  if (!supported) {
    return null;
  }

  return (
    <canvas
      aria-hidden="true"
      className={className || "block"}
      ref={canvasRef}
      style={{ height: dimension, width: dimension }}
    />
  );
}
