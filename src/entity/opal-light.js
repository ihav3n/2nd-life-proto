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
`;
