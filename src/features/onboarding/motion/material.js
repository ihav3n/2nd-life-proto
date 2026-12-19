import { plasmaVolumeGLSL } from '../../../entity/plasma-volume.js';
import { size, conversation } from './shapes.js';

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
uniform vec4 drift;
uniform vec4 leftDrop,rightDrop,fx;
uniform vec4 ghosts[5];
uniform vec2 camera;
float dist(vec2 p,float k){
 return texture(atlas,vec3(p,k)).r;
}
vec2 conversationFields(vec2 p){
 return vec2(dist(p-drift.xy,2.),dist(p-drift.zw,3.));
}

// Each shape samples the same Color Drop volume in local coordinates.
// The internal light moves with the contour, like the temple on the previous page.
vec3 bubble(vec2 p,float lower,float field){
 vec2 center=mix(vec2(.344,.332)+drift.xy,vec2(.678,.678)+drift.zw,lower);
 vec2 local=(p-center)/mix(vec2(.241,.218),vec2(.212,.191),lower);
 local.x*=1.-2.*lower;
 float phase=.94*time+1.7*lower;
 float a=.52+.51*sin(.77*time+lower*2.1);
 vec2 uv=mat2(cos(a),sin(a),-sin(a),cos(a))*local;
 vec3 cloudLight=texture(cloud,.5+.32*uv).rgb;
 float veil=.5+.5*sin(3.1*local.x+1.55*local.y+1.4*sin(phase+2.3*local.y)+.69*time);
 float facing=smoothstep(-.8,.85,local.x-.5*local.y);
 // Keep the soft contour and narrow tails at a steady luminance.
 // Use the volume for depth, with a separate pigment for each speaker.
 float density=dot(cloudLight,vec3(.25,.56,.19));
 float core=smoothstep(.002,.071,field);
 vec3 shade=mix(vec3(.435,.255,.40),vec3(.165,.32,.525),lower);
 vec3 tint=mix(vec3(.976,.636,.58),vec3(.44,.779,.867),lower);
 vec3 light=mix(vec3(1.,.954,.88),vec3(.91,.997,1.),lower);
 float lum=.64*density+.32*veil+.18*facing-.045;
 vec3 body=mix(shade,tint,smoothstep(.14,.76,lum));
 body=mix(body,light,smoothstep(.59,1.,lum));
 vec2 arc=local+vec2(.34+.14*sin(phase),-.15+.1*cos(phase));
 float glint=exp(-17.*pow(abs(length(arc)-.91),2.))*facing;
 body=mix(body,light,.46*glint);
 vec3 edge=mix(tint,light,.18+.15*facing)*(.72+.19*facing);
 return mix(edge,body,.1+.9*core);
}

float contour(vec2 v,float offset){
 float a=atan(v.y,v.x+.00001);
 float t=time*.82+offset;
 return .171*(1.-length(v)+.081*sin(3.*a+t)+.064*cos(2.*a-.78*t)+.031*sin(5.*a-.66*t));
}
vec3 pigment(vec2 v,float side,float field){
 float a=side*2.15+.6*sin(.54*time+side);
 vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*v;
 vec3 cloudLight=texture(cloud,.5+.32*q).rgb;
 float fold=.5+.5*sin(3.8*q.x-2.7*q.y+1.55*sin(3.1*q.y+.67*time)+.55*time);
 float ridge=length(q+vec2(.38,.18*sin(.95*time)))-.94;
 float gleam=exp(-28.*ridge*ridge)*smoothstep(-.35,.7,q.x-.52*q.y);
 float rim=exp(-abs(field-.012)*26.);
 float sweep=.5+.5*sin(3.*v.y+v.x+.33*time);
 float dye=smoothstep(.04,.96,fx.w*1.66-.55+.46*sweep-.28*abs(v.x));
 float cool=mix(side,1.-side,dye);
 vec3 deep=mix(vec3(.29,.065,.245),vec3(.042,.11,.37),cool);
 vec3 tint=mix(vec3(1.,.40,.305),vec3(.21,.55,1.),cool);
 vec3 pearl=mix(vec3(1.,.875,.74),vec3(.68,.95,1.),cool);
 vec3 color=mix(deep,tint,.18+.67*fold);
 color=mix(color,cloudLight,.32)+.14*cloudLight;
 return mix(color,pearl,clamp(.61*gleam+.41*rim+.25*fold,0.,1.));
}

// Successive sheets of refracted light drift at different depths.
vec3 interior(vec2 v){
 float t=time*.41;
 vec2 q=v+vec2(.035*sin(t),.04*cos(.84*t));
 float glow=exp(-dot(q,q)*5.);
 vec3 color=mix(vec3(.72,.89,.98),vec3(.985,1.,1.),glow);
 for(int i=0;i<4;i++){
   float n=float(i);
   float angle=n*1.93+.32*sin(t*.61+n);
   vec2 l=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
   l.y+=.12*cos(3.*l.x+t+n);
   l.x+=.055*sin(4.2*l.y-t+n);
   float shell=length(l*vec2(.81,1.24))-(.27+.092*n+.067*sin(t+n));
   float strength=.28+.72*smoothstep(-.15,.4,l.x);
   float blue=exp(-34.*shell*shell)*strength;
   float white=exp(-144.*pow(abs(shell+.09),2.))*strength;
   color=mix(color,vec3(.19,.63,.94),.58*blue);
   color=mix(color,vec3(.98,1.,1.),.89*white);
 }
 return mix(color,vec3(.862,.937,.98),.86*smoothstep(.16,1.12,v.y));
}
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
void main(){
 vec2 pt=vec2(uv.x,1.-uv.y);
 if(camera.x>=.999){
   vec3 light=interior((pt-.5)*camera.y);
   frag=vec4(light+(hash(gl_FragCoord.xy)-.5)*.009,1.);
   return;
 }
 float t=time;
 float morph=sin(fract(pos)*3.14159265);
 float face=max(0.,1.-abs(pos-1.));
 float dialog=smoothstep(1.,2.,pos);
 float reply=smoothstep(2.,3.,pos);
 float exchange=dialog*(1.-reply);
 float reflection=smoothstep(3.,4.,pos)*(1.-smoothstep(4.,5.,pos));
 float intro=1.-smoothstep(.0,1.,pos);
 float sunrise=smoothstep(4.,5.,pos);
 vec2 p=pt;
 vec2 d=p-.5;

 float a=atan(d.y,d.x+.00001);
 vec2 flow=vec2(sin(8.*p.y+t*.91)+cos(12.*p.x-t*.51),cos(10.*p.x+t*.7)+sin(7.*p.y-t*.61));
 p+=flow*(.002+.006*intro+.001*reflection+.016*morph*(1.-reply));
 p.y+=.009*sin(t*1.28+pos)*(.24+.76*(1.-dialog));
 p+=d*intro*(.048*sin(3.*a-t*.62)+.039*cos(2.*a+.61*t)+.025*cos(5.*a+t*.83)+.038*sin(1.39*t));
 vec2 pair=pos>=1.&&pos<3.?conversationFields(p):vec2(0.);
 float bubbles=max(pair.x,pair.y);
 vec2 l=(p-leftDrop.xy)/leftDrop.zw;
 vec2 r=(p-rightDrop.xy)/rightDrop.zw;
 vec2 drops=vec2(0.);
 if(pos>2.)drops=vec2(contour(l,.1),contour(r,2.3));
 vec2 turn=mix(pair,drops,reply);
 float field;
 if(pos<1.)field=mix(dist(p,0.),dist(p,1.),pos);
 else if(pos<2.)field=mix(dist(p,1.),bubbles,pos-1.);
 else{
   float bridge=max(0.,1.-abs(turn.y-turn.x)/.145);
   field=max(turn.x,turn.y)+.046*bridge*bridge*fx.z;
   if(pos>4.)field=mix(field,dist(p,4.),sunrise);
 }
 field+=.031*morph*(1.-reply);
 float westFace=exp(-abs(p.x-.29)*9.)*face;
 field+=.005*westFace*sin(29.*p.y+1.8*t);
 float feather=mix(.023+.075*intro+.023*morph+.007*dialog+.007*exchange,.029+.014*reflection+.009*sunrise,reply);
 float skin=smoothstep(-feather,feather,field);
 float halo=exp(-max(0.,-field)*mix(25.,15.,intro));
 float edge=smoothstep(0.,.045+.05*camera.x,min(min(pt.x,1.-pt.x),min(pt.y,1.-pt.y)));

 vec2 q=p-.5;
 q.y+=.08*reflection;
 float angle=.32*sin(t*.48)+pos*.87;
 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
 vec2 tex=q*(1.02+.35*reflection+.12*intro);
 vec3 ink=texture(cloud,.5+tex).rgb*(1.-smoothstep(.37,.5,length(tex)));
 float fold=.5+.5*sin(11.*p.x-8.*p.y+1.7*sin(8.*p.y+t*.66)+1.6*sin(7.*p.x-t*.55)+.46*t);
 float mist=.5+.5*cos(10.*p.y+4.*p.x+sin(8.*p.x+.69*t)-.68*t);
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
 float blendWidth=.085+.21*morph;
 float lower=smoothstep(-blendWidth,blendWidth,turn.y-turn.x);
 vec3 silk=exchange>0.?bubble(p,lower,field):base;
 vec3 tint=silk;
 if(reply>0.){
   float width=.026+.108*fx.z;
   float side=smoothstep(-width,width,turn.y-turn.x);
   vec3 liquid=mix(pigment(l,0.,field),pigment(r,1.,field),side);
   float contact=exp(-dot((p-.5)*vec2(9.,5.),(p-.5)*vec2(9.,5.)));
   liquid=mix(liquid,pearl,.69*contact*fx.z);
   silk=mix(silk,liquid,reply);
   tint=silk;
 }
 body=mix(body,silk,dialog);
 body=mix(body,mix(vec3(.18,.5,.98),peach,mist),sunrise*.65);
 vec3 bloom=mix(base,tint,dialog);
 vec3 col=body*skin+shine*mix(.09+.18*fold,.085,dialog)*mix(pearl,bloom,.48)+bloom*halo*(1.-skin)*.21;
 if(fx.y>0.){
   vec2 trail=vec2(0.);
   for(int i=0;i<5;i++){
     vec2 radii=vec2(length(p-ghosts[i].xy),length(p-ghosts[i].zw));
     vec2 x=(radii-vec2(.17,.158))*44.;
     trail+=exp(-x*x)*(.21-.036*float(i));
   }
   col+=fx.y*reply*(1.-skin)*(trail.x*vec3(.98,.54,.44)+trail.y*vec3(.41,.69,1.));
 }
 if(fx.x>0.){
   vec2 flash=(p-vec2(.55,.53))*vec2(13.,5.);
   col+=reply*fx.x*exp(-dot(flash,flash))*.54*pearl;
 }
 if(camera.x>0.){
   float dive=smoothstep(.17,.9,camera.x)*smoothstep(-.072,.081,field);
   col=mix(col,interior((pt-.5)*camera.y*(1.92-.92*camera.x)),dive);
 }
 vec3 opal=ink*(.76+.28*fold)+base*(.09+.22*mist)*skin;
 opal+=vec3(.28,.17,.065)*exp(-46.*pow(abs(p.y-.68+.2*sin(5.*p.x-.68*t)),2.))*skin;
 col=mix(col,opal*(.2+.8*skin),intro*.80);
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
  const drift = display.u('drift');
  const left = display.u('leftDrop'),
    right = display.u('rightDrop');
  const fx = display.u('fx'),
    ghosts = display.u('ghosts[0]'),
    camera = display.u('camera');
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
  return (p, t, state, questionTime) => {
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
    gl.uniform4fv(ghosts, state.ghosts);
    gl.uniform4fv(fx, state.fx);
    gl.uniform2f(camera, state.depth, state.scale);
    gl.uniform4f(drift, ...conversation(questionTime));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
