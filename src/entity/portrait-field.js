export const portraitFieldGLSL = `
uniform float uPortrait;
uniform float uPortraitScores[6];
uniform float uHasPortrait;

vec3 portraitRamp(float k) {
  vec3 c0 = vec3(.022, .047, .10), c1 = vec3(.076, .14, .29);
  vec3 c2 = vec3(.42, .12, .28), c3 = vec3(.84, .19, .10), c4 = vec3(1., .84, .20);
  if (k < .33) return mix(c0, c1, k / .33);
  if (k < .52) return mix(c1, c2, (k - .33) / .19);
  if (k < .72) return mix(c2, c3, (k - .52) / .20);
  return mix(c3, c4, clamp((k - .72) / .28, 0., 1.));
}

vec4 portraitField(vec2 p) {
  float density = 0., total = 0., value = 0., radius = length(p);
  for (int i = 0; i < 6; i++) {
    float a = 1.570796327 - float(i) * 1.047197551;
    vec2 axis = vec2(cos(a), sin(a));
    float score = uPortraitScores[i];
    float spread = mix(.43, score * .777, uPortrait);
    vec2 d = p - axis * spread;
    float along = dot(d, axis), tangent = dot(d, vec2(axis.y, -axis.x));
    float core = exp(-12. * along * along - 20. * tangent * tangent);
    float bridge = exp(-6.5 * (along + spread * .52) * (along + spread * .52) - 25. * tangent * tangent);
    float weight = core + .40 * bridge;
    density += weight;
    total += weight;
    value += weight * score;
  }
  float alpha = smoothstep(.16, 1.38, density) * (1. - smoothstep(.84, 1.04, radius)) * uHasPortrait;
  float k = value / max(total, .0001) * smoothstep(.20, .84, density);
  return vec4(portraitRamp(k) * alpha, alpha);
}

vec2 portraitWarp(vec2 p) {
  float angle = atan(p.y, p.x + 1e-6);
  float influence = 0., shape = 0.;
  for (int i = 0; i < 6; i++) {
    float a = 1.570796327 - float(i) * 1.047197551;
    float weight = pow(.5 + .5 * cos(angle - a), 14.);
    influence += weight;
    shape += mix(.53, 1.30, uPortraitScores[i]) * weight;
  }
  return p / mix(1., shape / max(.001, influence), uPortrait);
}
`;
