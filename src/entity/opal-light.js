// Light from the opening card, sampled in local drop coordinates.
export const opalLightGLSL = `
vec2 opalWaves(vec2 p, float t) {
 float fold=.5+.5*sin(11.*p.x-8.*p.y+1.7*sin(8.*p.y+t*.66)+1.6*sin(7.*p.x-t*.55)+.46*t);
 float mist=.5+.5*cos(10.*p.y+4.*p.x+sin(8.*p.x+.69*t)-.68*t);
 return vec2(fold, mist);
}

vec3 opalLight(vec2 p, float t, vec3 ink, vec3 base, float fold, float mist, float skin) {
 vec3 opal=ink*(.76+.28*fold)+base*(.09+.22*mist)*skin;
 opal+=vec3(.28,.17,.065)*exp(-46.*pow(abs(p.y-.68+.2*sin(5.*p.x-.68*t)),2.))*skin;
 return opal;
}

vec3 opalSurface(vec3 pearl, vec2 uv, vec2 cloud, float phase, float thickness, vec2 parallax, float brightness) {
  // Longer paths through the center carry more light than the thin edges.
  float shade = .58 + .42 * thickness + .18 * dot(uv, vec2(.37, .93));
  vec2 fold = uv - .18 * parallax;
  float ridge = fold.y - .36 + .64 * fold.x * fold.x + .21 * fold.x;
  float span = exp(-3. * fold.x * fold.x);
  float shadow = exp(-11. * ridge * ridge) * span;
  float scatter = exp(-55. * (ridge - .19) * (ridge - .19)) * span;
  vec3 surface = pearl * shade * (1. - vec3(.39,.32,.17) * shadow);
  // Light catches the overlapping folds at different depths.
  vec2 warm = cloud + vec2(.38 * cos(phase), .39 * sin(phase + .8));
  warm.y += .14 * sin(4. * warm.x + phase);
  float flare = exp(-dot(warm * vec2(23., 58.), warm));
  vec2 cool = cloud - vec2(.39 * sin(phase + .4), .42 * cos(phase + .2));
  float glint = exp(-dot(cool, cool) * 84.);
  surface += thickness * (vec3(.23,.25,.32) * scatter
    + brightness * (vec3(1.12,.84,.68) * flare + vec3(.54,.46,.58) * glint));
  return surface;
}

vec3 opalCompress(vec3 pearl) {
  vec3 peak = max(pearl - .83, 0.);
  return min(pearl, .83) + .17 * (1. - exp(-peak / .17));
}

float opalFeather(float radius, float pixelWidth) {
  return max(.028 * radius, 1.05 * pixelWidth);
}
`;
