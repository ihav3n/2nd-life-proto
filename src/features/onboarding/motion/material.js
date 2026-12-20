import { opalLightGLSL } from '../../../entity/opal-light.js';
import { reflectionInteriorGLSL } from '../../../entity/reflection-interior.js';
import { plasmaVolumeGLSL } from '../../../entity/plasma-volume.js';
import { size } from './shapes.js';

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=p;gl_Position=vec4(2.*p-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform float time;
uniform float pos;

`;

// The practice renderer's volume pass. A small linear texture lets the folds
// keep moving while the contour and type stay at device resolution.
const matter =
  fragment +
  `
const vec4 uMatter=vec4(1.);
const vec4 uBehavior=vec4(0.);
const vec3 uEmotion=vec3(0.);
const float uEmotionColor=0.;
const vec2 uFeelingEdge=vec2(0.);
float feelingFormGain(){return 0.;}
vec3 emotionalVolumePosition(vec3 p){return p;}
float emotionalVolumeContour(vec3 p){return 0.;}
` +
  plasmaVolumeGLSL +
  `
void main(){
 float face=1.-smoothstep(.0,1.,abs(pos-1.));
 float mirror=smoothstep(3.,4.,pos);
 float gold=smoothstep(2.,3.,pos)*(1.-mirror);
 vec3 pigment=mix(vec3(.27,.38,.67),vec3(.26,.15,.61),face);
 vec3 light=mix(vec3(1.,.89,.73),vec3(.98,.64,.46),face);
 vec3 depth=mix(vec3(.068,.11,.26),vec3(.04,.31,.64),face);
 pigment=mix(pigment,vec3(.32,.19,.62),gold);
 light=mix(light,vec3(1.,.82,.76),gold);
 pigment=mix(pigment,vec3(.039,.38,.83),mirror);
 light=mix(light,vec3(.77,1.,1.),mirror);
 depth=mix(depth,vec3(.012,.07,.43),mirror);
 vec2 p=uv*2.-1.;
 float a=atan(p.y,p.x+.00001);
 float phase=.68*time;
 p*=1.-(.072*sin(3.*a+phase)+.065*cos(2.*a-phase)+.05*sin(5.*a+phase))*smoothstep(.05,.6,length(p));
 vec4 v=plasmaVolume(p,pigment,light,depth,phase,.87,vec4(1.6,2.38,.68,.077),vec3(-.55,-.24,.35),.64);
 frag=vec4(plasmaEncode(plasmaToneMap(v.rgb)),v.a);
}`;

const shape =
  fragment +
  `
uniform highp sampler2DArray atlas;
uniform highp sampler2D cloud;
uniform vec4 leftDrop,rightDrop;
uniform vec2 voiceLight,camera;
float dist(vec2 p,float k){
 return texture(atlas,vec3(p,k)).r;
}

vec2 voiceLocal(vec2 p, vec4 body, float side) {
 float tilt = mix(mix(-.38,.33,side),mix(-.17,.10,side),smoothstep(2.,3.,pos));
 float angle = tilt + .11 * sin(time * .62 + 2. * side);
 vec2 d = p - body.xy;
 vec2 v = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * d / body.zw;
 v.y += mix(-1., 1., side) * (.20 * v.x * v.x - .10);
 v.y *= 1. + .24 * v.x * mix(1., -1., side);
 return v;
}

float voiceContour(vec2 p) {
 float angle = atan(p.y, p.x + .00001);
 return .14 * (1. - length(p) + .039 * cos(3. * angle));
}

vec3 voiceBody(vec2 v, float side, float accent) {
 float wave = .5 + .5 * sin(2.9 * v.x - 2.1 * v.y + sin(v.y * 3.6 + time * .72) + time * .48 + side);
 vec3 shadow = mix(vec3(.25,.22,.33), vec3(.14,.25,.42), side);
 vec3 color = mix(vec3(.69,.60,.73), vec3(.51,.65,.82), side);
 vec3 light = mix(vec3(1.,.92,.88), vec3(.88,.96,1.), side);
 vec3 volume = texture(cloud, .5 + .34 * v * vec2(.80,.93) + vec2(.14 * accent,0.)).rgb;
 vec3 body = mix(shadow, color, .17 + .64 * wave) * .68 + volume * .33;
 float reflection = v.y + .21 * sin(2.85 * v.x + time * .59 + side * 2.) + .19;
 float highlight = exp(-12. * reflection * reflection - 1.5 * (v.x + .13) * (v.x + .13));
 float glow = exp(-3. * dot(v + vec2(.35 - .7 * accent,-.27), v + vec2(.35 - .7 * accent,-.27)));
 return mix(body, light, min(.94, (.36 + .38 * accent) * highlight + (.30 + .16 * accent) * glow));
}

${opalLightGLSL}
${reflectionInteriorGLSL}
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
void main(){
 vec2 pt=vec2(uv.x,1.-uv.y);
 if(camera.x>=.999){
   vec3 light=reflectionInterior((pt-.5)*camera.y,time);
   frag=vec4(light+(hash(gl_FragCoord.xy)-.5)*.009,1.);
   return;
 }
 float t=time;
 float morph=sin(fract(pos)*3.14159265);
 float face=max(0.,1.-abs(pos-1.));
 float dialog=smoothstep(1.,2.,pos);
 float reflection=smoothstep(3.,4.,pos)*(1.-smoothstep(4.,5.,pos));
 float intro=1.-smoothstep(.0,1.,pos);
 float sunrise=smoothstep(4.,5.,pos);
 float voices=dialog*(1.-sunrise);
 vec2 p=pt;
 vec2 d=p-.5;

 float a=atan(d.y,d.x+.00001);
 vec2 flow=vec2(sin(8.*p.y+t*.91)+cos(12.*p.x-t*.51),cos(10.*p.x+t*.7)+sin(7.*p.y-t*.61));
 p+=flow*(.002+.006*intro+.001*reflection+.010*morph*(1.-voices));
 p.y+=.009*sin(t*1.28+pos)*(.24+.76*(1.-dialog));
 p+=d*intro*(.048*sin(3.*a-t*.62)+.039*cos(2.*a+.61*t)+.025*cos(5.*a+t*.83)+.038*sin(1.39*t));
 vec2 l=voiceLocal(p,leftDrop,0.);
 vec2 r=voiceLocal(p,rightDrop,1.);
 vec2 turn=vec2(voiceContour(l),voiceContour(r));
 float field;
 if(pos<1.)field=mix(dist(p,0.),dist(p,1.),pos);
 else field=mix(dist(p,1.),max(turn.x,turn.y),dialog);
 field=mix(field,dist(p,0.),sunrise);
 field+=.021*morph*(1.-voices);
 float westFace=exp(-abs(p.x-.29)*9.)*face;
 field+=.005*westFace*sin(29.*p.y+1.8*t);
 // The dense body resolves separately from the soft ambient light.
 float feather=max(.8*fwidth(field),mix(.013+.010*intro+.012*morph,.011+.012*reflection,voices));
 float skin=smoothstep(-feather,feather,field);
 float halo=exp(-max(0.,-field)*mix(25.,15.,intro));
 float edge=smoothstep(0.,.045+.05*camera.x,min(min(pt.x,1.-pt.x),min(pt.y,1.-pt.y)));

 vec2 q=p-.5;
 q.y+=.08*reflection;
 float angle=.32*sin(t*.48)+pos*.87;
 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
 vec2 tex=q*(1.02+.35*reflection+.12*intro);
 vec3 ink=texture(cloud,.5+tex).rgb*(1.-smoothstep(.37,.5,length(tex)));
 vec2 waves=opalWaves(p,t);
 float fold=waves.x, mist=waves.y;
 float shine=exp(-sqrt(field*field+.000037)*32.);
 vec3 pearl=vec3(.86,.92,1.);
 vec3 blue=vec3(.19,.55,1.);
 vec3 violet=vec3(.48,.33,.92);
 vec3 peach=vec3(1.,.55,.36);
 vec3 base=mix(blue,violet,mist);
 base=mix(base,peach,fold*fold*.76);
 base=mix(base,blue,reflection*.8);
 vec3 gas=ink*(.74+.29*fold)+base*(.09+.29*mist);
 gas=mix(gas,pearl,.27*smoothstep(.61,.99,fold)*mist);
 vec3 body=gas;
 // A second contour of light travels through the temple.
 float inner=dist(p+vec2(.086+.014*sin(t*.7),-.026),1.);
 float edgeLight=exp(-sqrt(inner*inner+.000012)*28.);
 body+=face*(.25*edgeLight*pearl+.36*vec3(.75,.41,.18)*smoothstep(-.05,.06,-inner));
 vec3 tint=base;
 if(voices>0.){
   float side=smoothstep(-.044,.044,turn.y-turn.x);
   tint=mix(voiceBody(l,0.,voiceLight.x),voiceBody(r,1.,voiceLight.y),side);
   body=mix(body,tint,voices);
 }
 body=mix(body,mix(vec3(.18,.5,.98),peach,mist),sunrise*.65);
 vec3 bloom=mix(base,tint,voices);
 vec3 col=body*skin+shine*mix(.048+.10*fold,.023,voices)*mix(pearl,bloom,.48)+bloom*halo*(1.-skin)*.18;
 if(camera.x>0.){
   float dive=smoothstep(.17,.9,camera.x)*smoothstep(-.072,.081,field);
   col=mix(col,reflectionInterior((pt-.5)*camera.y*(1.92-.92*camera.x),time),dive);
 }
 vec3 opal=opalLight(p,t,ink,base,fold,mist,skin);
 vec3 opalHalo=mix(ink,base,.26)*halo*(1.-skin)*.24;
 col=mix(col,opal*skin+opalHalo,intro*.80);
 col=mix(col,col*(.82+.23*fold),face*.82);
 float grain=hash(gl_FragCoord.xy)-.5;
 col+=grain*mix(.026,.009,camera.x)*smoothstep(.02,.2,length(col));
 frag=vec4(col*edge,1.);
}`;

export function webglRenderer(gl, fields, maxResolution) {
  const programs = [];
  let atlas, cloud, fbo;

  function destroy() {
    gl.useProgram(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (fbo) gl.deleteFramebuffer(fbo);
    if (cloud) gl.deleteTexture(cloud);
    if (atlas) gl.deleteTexture(atlas);
    for (const id of programs) gl.deleteProgram(id);
  }

  function program(src) {
    const id = gl.createProgram();
    if (!id) throw new Error('Cannot create WebGL program');
    programs.push(id);
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, src],
    ]) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Cannot create shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(id) || 'Cannot link WebGL program');
    }
    const u = name => gl.getUniformLocation(id, name);
    return { id, u, time: u('time'), pos: u('pos') };
  }

  const resolution = Math.min(160, maxResolution);
  try {
    const source = program(matter);
    const display = program(shape);
    atlas = gl.createTexture();
    cloud = gl.createTexture();
    fbo = gl.createFramebuffer();
    if (!atlas || !cloud || !fbo) throw new Error('Cannot allocate WebGL buffers');

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.R16F, size, size, fields.length);
    fields.forEach((field, i) => {
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RED, gl.FLOAT, field);
    });
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, cloud);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, resolution, resolution);
    for (const target of [gl.TEXTURE_2D, gl.TEXTURE_2D_ARRAY]) {
      gl.activeTexture(target === gl.TEXTURE_2D ? gl.TEXTURE1 : gl.TEXTURE0);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cloud, 0);
    if (
      gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE ||
      gl.getError() !== gl.NO_ERROR
    ) {
      throw new Error('Cannot initialize WebGL textures');
    }
    gl.useProgram(source.id);
    gl.uniformMatrix3fv(source.u('uCloudView'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
    gl.useProgram(display.id);
    gl.uniform1i(display.u('cloud'), 1);
    gl.uniform1i(display.u('atlas'), 0);
    return { draw: createDraw(gl, source, display, fbo, resolution), destroy };
  } catch (error) {
    destroy();
    throw error;
  }
}

function createDraw(gl, source, display, fbo, resolution) {
  const left = display.u('leftDrop'),
    right = display.u('rightDrop');
  const voiceLight = display.u('voiceLight');
  const camera = display.u('camera');
  const rotate = source.u('uCloudRotation');
  function use(pass, buffer, w, h, t, p) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, w, h);
    gl.useProgram(pass.id);
    gl.uniform1f(pass.time, t);
    gl.uniform1f(pass.pos, p);
  }
  let last = -1,
    step = -1;
  return (p, t, state) => {
    if (Math.abs(t - last) > 0.031 || Math.abs(step - p) > 0.08) {
      use(source, fbo, resolution, resolution, t, p);
      gl.uniform3f(rotate, 0.26 * Math.cos(t * 0.64), t * 0.3 + p * 0.55, 0.21 * Math.sin(t * 0.46));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      last = t;
      step = p;
    }
    use(display, null, gl.drawingBufferWidth, gl.drawingBufferHeight, t, p);
    gl.uniform4fv(left, state.left);
    gl.uniform4fv(right, state.right);
    gl.uniform2fv(voiceLight, state.light);
    gl.uniform2f(camera, state.depth, state.scale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
