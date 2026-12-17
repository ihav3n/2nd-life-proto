import ShaderPad from 'shaderpad';

// Project the two visible faces back to card coordinates. The light stays
// in the room while the surface turns underneath it.
const fragment = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform vec4 bounds;
uniform vec4 leftFace;
uniform vec4 rightFace;
out vec4 color;

float reflection(vec2 point, vec4 face) {
  if (face.w <= 0.) return 0.;
  point.x -= face.x;
  float c = cos(face.y);
  float k = c - point.x * sin(face.y) / (3. * bounds.z);
  vec2 uv = point * vec2(1., c) / (k * face.z * bounds.zw);
  vec2 margin = .5 - abs(uv);
  float edge = min(margin.x, margin.y);
  if (edge <= 0.) return 0.;

  float band = uv.x - .52 * uv.y + .61 + 2.2 * sin(face.y);
  float softbox = exp(-7. * band * band);
  float strip = exp(-120. * band * band);
  float rim = exp(-180. * edge);
  float tilt = abs(sin(face.y));
  return face.w * smoothstep(0., .009, edge) *
    ((.046 + .10 * tilt) * softbox + .026 * strip + .12 * rim * softbox);
}

void main() {
  vec2 p = (v_uv - .5) * bounds.xy;
  float shine = reflection(p, leftFace) + reflection(p, rightFace);
  color = vec4(.91, .95, 1., 1.) * shine;
}`;

const blank = [0, 0, 1, 0];

export function createCardGloss(track) {
  const canvas = document.createElement('canvas');
  canvas.className = 'onboarding-gloss';
  canvas.setAttribute('aria-hidden', 'true');
  if (!canvas.getContext('webgl2', { antialias: false })) return;
  const shader = new ShaderPad(fragment, { canvas });
  shader.initializeUniform('bounds', 'float', [1, 1, 1, 1]);
  shader.initializeUniform('leftFace', 'float', blank);
  shader.initializeUniform('rightFace', 'float', blank);
  track.append(canvas);
  return {
    resize(width, height) {
      // Low frequencies only. One pass at half CSS resolution, no idle loop.
      const w = track.clientWidth;
      const h = track.clientHeight;
      canvas.width = Math.ceil(w / 2);
      canvas.height = Math.ceil(h / 2);
      shader.updateUniforms({ bounds: [w, h, width, height] });
    },
    draw([leftFace = blank, rightFace = blank]) {
      shader.updateUniforms({ leftFace, rightFace });
      shader.draw();
    },
    destroy() {
      shader.destroy();
      canvas.remove();
    },
  };
}
