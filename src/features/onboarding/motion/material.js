import { opalLightGLSL } from '../../../entity/opal-light.js';
import { reflectionInteriorGLSL } from '../../../entity/reflection-interior.js';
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
uniform vec3 uIntro[4],uMind[4];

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
 float opening=1.-smoothstep(.0,1.,pos);
 float dialogue=smoothstep(1.,2.,pos);
 vec3 pigment=mix(mix(vec3(.27,.38,.67),uIntro[0],opening),uMind[0],face);
 vec3 light=mix(mix(vec3(1.,.89,.73),uIntro[2],opening),uMind[2],face);
 vec3 depth=mix(mix(vec3(.068,.11,.26),uIntro[3],opening),uMind[3],face);
 pigment=mix(pigment,vec3(.26,.15,.61),dialogue);
 light=mix(light,vec3(.98,.64,.46),dialogue);
 depth=mix(depth,vec3(.04,.31,.64),dialogue);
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
uniform vec4 leftDrop,rightDrop;
uniform vec2 voiceLight;
uniform vec2 camera;
uniform float merge;
float dist(vec2 p,float k){
 return texture(atlas,vec3(p,k)).r;
}
vec2 conversationFields(vec2 p){
 return vec2(dist(p-drift.xy,2.),dist(p-drift.zw,3.));
}

${opalLightGLSL}

uniform vec3 uQuestion[4],uAnswer[4],uFirstDrop[4],uSecondDrop[4];
vec3 bubbleColor(int stop, float tone){
 vec3 start=mix(uQuestion[stop],uAnswer[stop],tone);
 vec3 end=mix(uFirstDrop[stop],uSecondDrop[stop],tone);
 return mix(start,end,smoothstep(2.,3.,pos));
}

// Sample the same transmitted light as the profile silhouette. The broad
// fold crosses the entire shape, including the thin end of the speech tail.
vec3 bubble(vec2 local, float side, float accent, float speech, float contourLight){
 float t=time*.55+side*2.1;
 float a=.86+.28*sin(.48*t)-1.4*side;
 vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*local;
 vec3 ink=texture(cloud,.5+.28*q).rgb;
 vec2 waves=opalWaves(.5+.22*q,t);
 float fold=.5+.5*sin(2.6*q.y+1.1*sin(2.1*q.x+t*.56)+t*.65);
 vec3 tint=mix(bubbleColor(0,side),bubbleColor(1,side),waves.y);
 vec3 light=bubbleColor(2,side);
 vec3 shade=bubbleColor(3,side);
 float energy=dot(ink,vec3(.25,.55,.20));
 float facing=local.x*.78-local.y*.52+.20*sin(t+local.y*2.);
 float grazing=smoothstep(.32,1.02,facing);
 float level=energy*.73+fold*.42+.06*waves.x+.15*accent-.11;
 vec3 body=mix(shade,tint,smoothstep(.18,.75,level));
 body=mix(body,light,smoothstep(.65,1.08,level));
 // The moving volume carries a broad reflection. A shifted contour adds
 // the second light band, as on the silhouette on the preceding slide.
 float ribbon=q.y+.64*q.x+.22*sin(2.4*q.x+.67*t)-.18*sin(.71*t);
 float span=q.x+.12;
 float reflection=exp(-19.*ribbon*ribbon-1.5*span*span);
 float bright=smoothstep(.43,.88,energy);
 float shine=reflection*(.24+.52*bright)+contourLight*(.32+.34*grazing);
 vec3 surface=body*.77+ink*.28+light*grazing*(.26+.2*fold);
 return opalCompress(surface+speech*light*shine);
}

float contour(vec2 v,float offset){
 float a=atan(v.y,v.x+.00001);
 float t=time*.39+offset;
 return .171*(1.-length(v)+.052*sin(3.*a+t)+.043*cos(2.*a-.78*t)+.018*sin(5.*a-.66*t));
}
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
 float reply=smoothstep(2.,3.,pos);
 float focused=dialog*(1.-smoothstep(3.,4.,pos));
 float reflection=smoothstep(3.,4.,pos)*(1.-smoothstep(4.,5.,pos));
 float intro=1.-smoothstep(.0,1.,pos);
 float sunrise=smoothstep(4.,5.,pos);
 vec2 p=pt;
 vec2 d=p-.5;

 float a=atan(d.y,d.x+.00001);
 vec2 flow=vec2(sin(8.*p.y+t*.91)+cos(12.*p.x-t*.51),cos(10.*p.x+t*.7)+sin(7.*p.y-t*.61));
 p+=flow*(.002+.006*intro+.001*reflection+.016*morph*(1.-dialog));
 p.y+=.009*sin(t*1.28+pos)*(.24+.76*(1.-dialog));
 p+=d*intro*(.048*sin(3.*a-t*.62)+.039*cos(2.*a+.61*t)+.025*cos(5.*a+t*.83)+.038*sin(1.39*t));
 vec2 pair=pos>=1.&&pos<3.?conversationFields(p):vec2(0.);
 float bubbles=max(pair.x,pair.y);
 vec2 l=(p-leftDrop.xy)/leftDrop.zw;
 vec2 r=(p-rightDrop.xy)/rightDrop.zw;
 vec2 drops=vec2(0.);
 if(pos>2.)drops=vec2(contour(l,.1),contour(r,mix(2.3,.1,merge)));
 vec2 turn=mix(pair,drops,reply);
 float field;
 if(pos<1.)field=mix(dist(p,0.),dist(p,1.),pos);
 else if(pos<2.)field=mix(dist(p,1.),bubbles,pos-1.);
 else{
   // Smooth union only at contact. By the end both contours coincide.
   float bridge=max(0.,1.-abs(turn.x-turn.y)/.115);
   field=max(turn.x,turn.y)+.115*bridge*bridge*merge*(1.-merge);
   if(pos>4.)field=mix(field,dist(p,0.),sunrise);
 }
 field+=.031*morph*(1.-dialog);
 float westFace=exp(-abs(p.x-.29)*9.)*face;
 field+=.005*westFace*sin(29.*p.y+1.8*t);
 // The dense body resolves separately from the soft ambient light.
 float pixelWidth=fwidth(field);
 float feather=max(.75*pixelWidth,mix(.013+.010*intro+.015*morph+.006*dialog,
   .018+.012*reflection+.007*sunrise,reply));
 feather=mix(feather,opalFeather(mix(.21,.171,reply),pixelWidth),focused);
 // Keep the speech silhouette within one antialiased pixel. Ambient light
 // uses the original distance field independently, including around the tail.
 feather=mix(feather,max(.0002,.65*pixelWidth),dialog*(1.-reply));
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
 vec3 violet=mix(vec3(.48,.33,.92),uIntro[1],intro);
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
 body+=face*(.25*edgeLight*pearl+.36*uMind[1]*smoothstep(-.05,.06,-inner));
 vec3 bloom=base;
 vec3 speechHalo=vec3(0.);
 if(dialog>0.){
   float width=mix(.085,.04,reply);
   float side=smoothstep(-width,width,turn.y-turn.x);
   // Let the two colours flow across one surface as the separate fields coincide.
   side=mix(side,smoothstep(-.26,.26,d.x+.26*d.y),smoothstep(0.,.55,merge));
   vec2 center=mix(vec2(.344,.332)+drift.xy,vec2(.678,.678)+drift.zw,side);
   vec2 radii=mix(vec2(.241,.218),vec2(.212,.191),side);
   vec2 local=mix((p-center)/radii,mix(l,r,side),reply);
   float accent=mix(voiceLight.x,voiceLight.y,side)*reply;
   float speech=1.-reply;
   float reflectedContour=0.;
   if(speech>0.){
     vec2 offset=vec2(-.075+.018*sin(.65*t+side*2.4),.052);
     vec2 litFields=conversationFields(p+offset);
     reflectedContour=exp(-44.*abs(mix(litFields.x,litFields.y,side)));
   }
   vec3 silk=bubble(local,side,accent,speech,reflectedContour);
   float spread=exp(-29.*max(0.,-field));
   speechHalo=bubbleColor(2,side)*spread*(.065+.18*reflectedContour)*dialog*speech;
   body=mix(body,silk,dialog);
   bloom=mix(base,bubbleColor(0,side),dialog);
 }
 body=mix(body,mix(vec3(.18,.5,.98),peach,mist),sunrise*.65);
 vec3 rim=shine*mix(.048+.10*fold,.068,dialog)*mix(pearl,bloom,.48);
 vec3 col=body*skin+rim*(1.-focused)+(bloom*halo*.21+speechHalo)*(1.-skin);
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
  const drift = display.u('drift');
  const merge = display.u('merge');
  const left = display.u('leftDrop'),
    right = display.u('rightDrop');
  const voiceLight = display.u('voiceLight'),
    camera = display.u('camera');
  const rotate = source.u('uCloudRotation');
  function use(pass, buffer, w, h, t, p) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, w, h);
    gl.useProgram(pass.id);
    gl.uniform1f(pass.time, t);
    gl.uniform1f(pass.pos, p);
  }
  const sourceColors = [source.u('uIntro[0]'), source.u('uMind[0]')];
  const displayColors = ['uIntro', 'uMind', 'uQuestion', 'uAnswer', 'uFirstDrop', 'uSecondDrop', 'uSky']
    .map(name => display.u(name + '[0]'));
  let uploaded;
  let last = -1,
    step = -1;
  return (p, t, state, questionTime) => {
    if (uploaded !== state.palettes) {
      uploaded = state.palettes;
      const { intro, mind, question, answer, firstDrop, secondDrop, introSky } = uploaded;
      const colors = [intro, mind, question, answer, firstDrop, secondDrop, introSky]
        .map(palette => palette.flat().map(channel => channel / 255));
      gl.useProgram(source.id);
      sourceColors.forEach((location, i) => gl.uniform3fv(location, colors[i]));
      gl.useProgram(display.id);
      displayColors.forEach((location, i) => gl.uniform3fv(location, colors[i]));
      last = -1;
    }
    if (Math.abs(t - last) > 0.031 || Math.abs(step - p) > 0.08) {
      use(source, fbo, resolution, resolution, t, p);
      gl.uniform3f(rotate, 0.26 * Math.cos(t * 0.64), t * 0.3 + p * 0.55, 0.21 * Math.sin(t * 0.46));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      last = t;
      step = p;
    }
    use(display, null, gl.drawingBufferWidth, gl.drawingBufferHeight, t, p);
    gl.uniform1f(merge, state.merge);
    gl.uniform4fv(left, state.left);
    gl.uniform4fv(right, state.right);
    gl.uniform2fv(voiceLight, state.light);
    gl.uniform2f(camera, state.depth, state.scale);
    gl.uniform4f(drift, ...conversation(questionTime));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
