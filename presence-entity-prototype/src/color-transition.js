export const transitionModes = [
  { id: 'liquid', label: 'Жидкий (Liquid morph)' },
  { id: 'flow', label: 'Текучий (Liquid flow)' },
  { id: 'twist', label: 'Закручивание (Twist)' },
  { id: 'pulse', label: 'Пульсация (Pulse)' },
];
export const defaultTransition = { mode: 'liquid', duration: 1.2, strength: 1 };
const TAU = Math.PI * 2;
const coolCenter = (4.55 + 3 * 4.70 + 3 * 5.75 + 5.4) / 8;
const center = (palette) => (palette[0][2] + 3 * palette[1][2] + 3 * palette[2][2] + palette[3][2]) / 8;
const coolOffset = (palette) => TAU * Math.floor((center(palette) - coolCenter) / TAU + .5);
const mix = (a, b, t) => a + (b - a) * t;
export const motionLimits = [.13, 1.3, .44, 1.3];

export function createColorTransition() {
  let from = null, target = null, began = 0, duration = 0, mode = 'liquid';
  let fromMotion = [0, 0, 0, 0], fromCool = 0, targetCool = 0, strength = 1;
  const sample = (now) => {
    if (!target) return null;
    const p = duration ? Math.max(0, Math.min(1, (now - began) / duration)) : 1;
    const eased = p * p * p * (p * (p * 6 - 15) + 10);
    const envelope = Math.sin(Math.PI * eased);
    // Keep the original liquid profile intact at 100%. Flow is the stronger
    // option; Twist combines liquid motion with a non-rigid local curl.
    const effect = mode === 'flow' ? [0, 0, 0, .65]
      : mode === 'twist' ? [.045, .65, 0, .24]
      : mode === 'pulse' ? [0, 0, .22, 0] : [.065, 0, 0, 0];
    return {
      palette: target.map((stop, i) => stop.map((value, j) => mix(from[i][j], value, eased))),
      // Retarget from the visible deformation too, rather than snapping it.
      motion: effect.map((value, i) => Math.min(motionLimits[i], fromMotion[i] * (1 - eased) + value * envelope * strength)),
      coolHueOffset: mix(fromCool, targetCool, eased),
      active: p < 1,
    };
  };
  return {
    sample,
    setTarget(palette, now, options = defaultTransition, immediate = false) {
      const current = sample(now);
      target = palette.map((stop) => [...stop]);
      if (current) {
        // A single hue shift preserves the entire gradient during morphing.
        const shift = TAU * Math.round((center(current.palette) - center(target)) / TAU);
        target.forEach((stop) => { stop[2] += shift; });
      }
      from = current?.palette ?? target;
      fromMotion = current?.motion ?? [0, 0, 0, 0];
      fromCool = current?.coolHueOffset ?? coolOffset(target);
      targetCool = coolOffset(target);
      began = now;
      duration = !current || immediate ? 0 : options.duration * 1000;
      mode = options.mode;
      strength = Math.max(0, Math.min(2, options.strength ?? 1));
    },
    finish() { duration = 0; fromMotion = [0, 0, 0, 0]; },
  };
}

// Small, bounded deformations; no scaling outside the existing safe scene.
export const transitionGLSL = `
uniform vec4 uColorMotion;
vec2 colorMorph(vec2 p) {
  // The core turns more than the rim; the additional spatial curl makes
  // Twist wind and unwind as liquid instead of rotating the whole canvas.
  float radius2 = dot(p, p);
  float curl = 0.25 + 0.75 * exp(-radius2 * 2.5)
    + 0.14 * sin(p.x * 3.1) * cos(p.y * 2.3);
  float angle = uColorMotion.y * curl;
  float c = cos(angle), s = sin(angle);
  p = mat2(c, -s, s, c) * p;
  float wave = sin(p.x * 2.8) * sin(p.y * 2.3 + 0.6);
  float originalLiquid = 1.0 + uColorMotion.z + uColorMotion.x * wave * 0.5;
  // Reserve the original edge margin when intensity exceeds 100%.
  originalLiquid += max(uColorMotion.x - 0.065, 0.0) * 0.5;
  p *= originalLiquid;

  float r = length(p);
  vec2 direction = p / max(r, 0.0001);
  float lobes = 0.32 * (2.0 * direction.x * direction.y)
    + 0.20 * (direction.x * direction.x * direction.x - 3.0 * direction.x * direction.y * direction.y);
  float flow = 0.85 * (1.0 - exp(-max(uColorMotion.w, 0.0) / 0.85));
  // Positive radial gain preserves a connected form. The 0.52 bias keeps
  // all lobes inside the safe canvas bounds, even at 200% or on retargeting.
  return p * exp(flow * (0.52 + lobes) * smoothstep(0.0, 0.25, r));
}
`;
