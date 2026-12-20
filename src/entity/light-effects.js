export const lightEffectPresets = [
  { id: 'off', label: 'Выключены' },
  { id: 'starburst', label: 'Рассеивающая линза' },
  { id: 'prismatic', label: 'Призматическая линза' },
  { id: 'bloom', label: 'Анаморфная линза' },
  { id: 'circular', label: 'Круговое рассеивание' },
];

export const defaultLighting = { style: 'off', intensity: 1, size: .8, dispersion: .7, rotation: 0 };
export const lightingControls = [
  { id: 'intensity', label: 'Сила эффекта линзы', min: 0, max: 2, step: .05 },
  { id: 'size', label: 'Рассеивание света', min: .3, max: 1, step: .05 },
  { id: 'dispersion', label: 'Дисперсия (Dispersion)', min: 0, max: 1, step: .05 },
  { id: 'rotation', label: 'Угол линзы', min: 0, max: 180, step: 1 },
];

export function parseLighting(value) {
  if (value === undefined) return { ...defaultLighting };
  if (!value || !lightEffectPresets.some((preset) => preset.id === value.style)) {
    throw new Error('Неизвестный световой эффект. Выберите другой пресет');
  }
  const lighting = { style: value.style };
  for (const control of lightingControls) {
    const number = value[control.id];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < control.min || number > control.max) {
      throw new Error(`Некорректная настройка света: ${control.label}. Выберите другой пресет`);
    }
    lighting[control.id] = number;
  }
  return lighting;
}

export function createLightEffectsUniforms(gl, program) {
  const fx = gl.getUniformLocation(program, 'uLightEffects');
  const angle = gl.getUniformLocation(program, 'uLightEffectsAngle');
  return (settings) => {
    gl.uniform4f(fx, lightEffectPresets.findIndex((preset) => preset.id === settings.style), settings.intensity, settings.size, settings.dispersion);
    gl.uniform1f(angle, settings.rotation * Math.PI / 180);
  };
}


// A live post-process: every optical artifact samples the entity's rendered
// radiance. There is no independent star, painted flare, or fixed white core.
const lensVertex = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const lensFragment = `#version 300 es
precision highp float;
uniform highp sampler2D uScene;
uniform float uContour;
uniform vec2 uHalo;
uniform vec2 uLensResolution;
uniform vec4 uLightEffects;
uniform float uLightEffectsAngle;
out vec4 fragColor;
vec4 source(vec2 uv) {
  vec2 edge = smoothstep(vec2(0.0), vec2(0.025), uv) * (1.0 - smoothstep(vec2(0.975), vec2(1.0), uv));
  return textureLod(uScene, clamp(uv, 0.0, 1.0), 0.0) * edge.x * edge.y;
}
vec3 emission(vec2 uv, float lod) {
  vec3 color = textureLod(uScene, clamp(uv, 0.0, 1.0), lod).rgb;
  float highlight = smoothstep(0.28, 0.9, max(color.r, max(color.g, color.b)));
  return pow(max(color, 0.0), vec3(2.2)) * highlight;
}
vec4 cubicWeights(float f){
  vec4 n=vec4(1.0,2.0,3.0,4.0)-f;
  vec4 s=n*n*n;
  float x=s.x,y=s.y-4.0*s.x,z=s.z-4.0*s.y+6.0*s.x;
  return vec4(x,y,z,6.0-x-y-z)/6.0;
}
vec3 smoothMip(vec2 uv,int level){
  vec2 size=vec2(textureSize(uScene,level));
  vec2 p=clamp(uv,0.0,1.0)*size-.5;
  vec2 cell=floor(p),f=fract(p);
  vec4 wx=cubicWeights(f.x),wy=cubicWeights(f.y);
  vec2 gx=vec2(wx.x+wx.y,wx.z+wx.w),gy=vec2(wy.x+wy.y,wy.z+wy.w);
  vec2 x=cell.x+vec2(-.5,1.5)+vec2(wx.y,wx.w)/gx;
  vec2 y=cell.y+vec2(-.5,1.5)+vec2(wy.y,wy.w)/gy;
  vec3 a=textureLod(uScene,vec2(x.x,y.x)/size,float(level)).rgb;
  vec3 b=textureLod(uScene,vec2(x.y,y.x)/size,float(level)).rgb;
  vec3 c=textureLod(uScene,vec2(x.x,y.y)/size,float(level)).rgb;
  vec3 d=textureLod(uScene,vec2(x.y,y.y)/size,float(level)).rgb;
  return mix(mix(a,b,gx.y),mix(c,d,gx.y),gy.y);
}
vec3 smoothEmission(vec2 uv,float lod){
  // Cubic reconstruction removes the square-cell imprint of heavily
  // magnified mip levels. Blend adjacent levels to keep edits continuous.
  float limit=floor(log2(max(uLensResolution.x,uLensResolution.y)));
  lod=clamp(lod,0.0,limit);
  int low=int(floor(lod)),high=min(low+1,int(limit));
  vec3 color=mix(smoothMip(uv,low),smoothMip(uv,high),fract(lod));
  float highlight=smoothstep(.28,.9,max(color.r,max(color.g,color.b)));
  return pow(max(color,0.0),vec3(2.2))*highlight;
}
void main() {
  vec2 resolution = uLensResolution;
  float nearest = min(resolution.x, resolution.y);
  vec2 p = (gl_FragCoord.xy * 2.0 - resolution) / nearest;
  float strength = uLightEffects.y;
  float spread = uLightEffects.z;
  float dispersion = uLightEffects.w;
  bool circular = uLightEffects.x > 3.5;
  float c = cos(uLightEffectsAngle), s = sin(uLightEffectsAngle);
  mat2 rotate = mat2(c, -s, s, c);
  vec2 axis = rotate * vec2(1.0, 0.0);
  vec2 toUv = nearest / (2.0 * resolution);
  float r2 = dot(p, p);
  // Lens power changes the image itself. The prism additionally introduces
  // an asymmetric bend; channel offsets create colored, moving edges.
  vec2 refracted = p * (1.0 + strength * 0.10 * r2);
  if (uLightEffects.x > 1.5 && uLightEffects.x < 2.5) {
    refracted += axis * (dot(p, vec2(-axis.y, axis.x)) * 0.055 * strength);
  }
  vec2 uv = 0.5 + refracted * toUv;
  vec2 aberration = (p * 0.012 + (circular ? vec2(0.0) : axis * 0.006)) * dispersion * strength * toUv;
  vec4 red = source(uv + aberration), green = source(uv), blue = source(uv - aberration);
  vec3 base = vec3(red.r, green.g, blue.b);
  float alpha = max(red.a, max(green.a, blue.a));
  // Keep the lens dispersion inside the drop. At the cut edge all three
  // channels must follow the same coverage to avoid a coloured fringe.
  float edge = uContour * smoothstep(.015, .12, abs(red.a - blue.a));
  base = mix(base, green.rgb, edge);
  alpha = mix(alpha, green.a, edge);
  // Only the base image survives outside the halo. Skip the disk and mip taps.
  float radius = length(p);
  if (radius >= .98) {
    fragColor = vec4(min(base, vec3(alpha)), alpha);
    return;
  }

  // Filter the actual image pyramid rather than accumulating sparse image
  // copies. Trilinear mip filtering gives a continuous defocused light field.
  float blurLod = max(0.0, log2(nearest * (0.008 + spread * 0.065)));
  vec3 scatter = smoothEmission(uv, blurLod) * 0.65 + smoothEmission(uv, max(0.0, blurLod - 1.2)) * 0.35;
  vec3 energy;
  if(circular){
    // Integrate over a disk, rather than overlaying directional streaks.
    // Overlapping mip-filtered footprints avoid spokes and image copies.
    float reach=.18+spread*.5;
    float diskLod=max(1.0,log2(nearest*reach*.045));
    vec3 disk=vec3(0.0);
    float total=0.0;
    for(int i=0;i<64;i++){
      float area=(float(i)+.5)/64.0;
      float angle=float(i)*2.39996323;
      vec2 offset=vec2(cos(angle),sin(angle))*sqrt(area)*reach*toUv;
      float weight=exp(-area*3.0);
      disk+=emission(uv+offset,diskLod)*weight;
      total+=weight;
    }
    energy=scatter*.35+disk/total*1.6;
  }else{
    float streakLod = max(1.0, log2(nearest * 0.014));
    vec3 streak = vec3(0.0);
    // Preserve the existing one-axis anamorphic lens and legacy modes.
    for (int i = -10; i <= 10; i++) {
      float offset = float(i) / 10.0;
      vec2 sampleUv = uv + axis * offset * (0.18 + spread * 0.5) * toUv;
      streak += emission(sampleUv, streakLod) * exp(-abs(offset) * 2.8);
    }
    streak /= 7.0;
    float anamorphic = step(2.5, uLightEffects.x);
    energy = scatter * mix(0.55, 0.22, anamorphic) + streak * mix(0.12, 0.65, anamorphic);
  }
  if (uLightEffects.x > 1.5 && uLightEffects.x < 2.5) {
    // Displaced, defocused internal reflections retain the source's colors
    // and silhouette, changing whenever the entity or palette changes.
    vec2 ghostUv = 0.5 - p * 0.7 * toUv + axis * 0.17 * toUv;
    vec3 ghost = vec3(emission(ghostUv + aberration * 4.0, blurLod).r,
                      emission(ghostUv, blurLod).g, emission(ghostUv - aberration * 4.0, blurLod).b);
    energy += ghost * dispersion * 0.08;
  }
  vec3 bloom = 1.0 - exp(-energy * strength * 1.8);
  // Keep the material's depth and chroma readable at 200% lens strength.
  // Scatter lives mostly around the body, while its center stays intact.
  if(circular)bloom*=1.0-.82*smoothstep(.3,.9,green.a);
  // C2-continuous fade belongs only to the halo. It removes the curvature
  // break where light meets black without filtering the entity image.
  float fade=clamp((radius-.83)/(.98-.83),0.0,1.0);
  float support=1.0-fade*fade*fade*(fade*(fade*6.0-15.0)+10.0);
  if (uContour > 0.) {
    // Enlarge only the defocused image behind the drop. The material and
    // its coverage still use the original coordinates.
    float limit = floor(log2(nearest));
    float haloLod = clamp(log2(max(1., nearest * .095 * uHalo.y)), 0., limit);
    int level = int(haloLod);
    vec2 haloUv = .5 + (uv - .5) * .89;
    vec3 halo = mix(smoothMip(haloUv, level), smoothMip(haloUv, min(level + 1, int(limit))), fract(haloLod));
    halo *= min(1.25, strength * 1.18) * uHalo.x;
    bloom = mix(bloom, halo, uContour * (1. - green.a));
  }
  bloom *= support;
  vec3 color = 1.0 - (1.0 - base) * (1.0 - bloom);
  float coverage = max(bloom.r, max(bloom.g, bloom.b));
  alpha = alpha + (1.0 - alpha) * coverage;
  fragColor=vec4(min(color,vec3(alpha)),alpha);
}`;

// Only this inexpensive resolve runs at the display's native pixel ratio.
// All spatial resampling happens in float BEFORE the final quantization.
const presentationFragment = `#version 300 es
precision highp float;
uniform highp sampler2D uImage;
uniform vec2 uOutputResolution;
uniform bool uDither;
out vec4 fragColor;
float noiseAt(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec4 image=textureLod(uImage,gl_FragCoord.xy/uOutputResolution,0.0);
  if(!uDither){fragColor=image;return;}
  vec3 color=clamp(min(image.rgb,vec3(image.a)),0.0,1.0);
  float noise=(noiseAt(gl_FragCoord.xy)+noiseAt(gl_FragCoord.xy+vec2(37.0,91.0))-1.0)/255.0;
  vec3 body=clamp(color+vec3(noise)*min(1.0,image.a*255.0),0.0,1.0);
  // Two physical-pixel cells keep first-code coverage alive through a
  // fractional compositor translation. Exact black never receives noise.
  float threshold=noiseAt(floor(gl_FragCoord.xy*.5));
  vec3 faint=floor(color*255.0+threshold)/255.0;
  float halo=(1.0-smoothstep(.04,.22,image.a))
    *(1.0-smoothstep(.02,.12,max(color.r,max(color.g,color.b))));
  color=mix(body,faint,halo);
  float alpha=max(image.a,max(color.r,max(color.g,color.b)));
  fragColor=vec4(color,alpha);
}`;

// Float storage keeps dark gradients intact through the image pyramid.
// Capability AND framebuffer checks retain the existing 8-bit path on
// devices that cannot render half-float targets.
export function createLensTarget(gl, { mipmaps=true }={}) {
  const texture=gl.createTexture(), buffer=gl.createFramebuffer();
  let floating=Boolean(gl.getExtension('EXT_color_buffer_float'));
  let width=0,height=0;
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmaps?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return {
    texture,
    bind(w,h){
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      if(width===w && height===h)return;
      const allocate=()=>{
        gl.texImage2D(gl.TEXTURE_2D,0,floating?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,floating?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        return gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      };
      let complete=allocate();
      if(!complete && floating){floating=false;complete=allocate();}
      if(!complete)throw new Error('Lens framebuffer is incomplete');
      width=w;height=h;
    },
    dispose(){gl.deleteTexture(texture);gl.deleteFramebuffer(buffer);},
  };
}

export function createLensPass(gl, materialProgram) {
  const compile = (type, text) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const createProgram = (source) => {
    const program=gl.createProgram();
    const vertex=compile(gl.VERTEX_SHADER,lensVertex),fragment=compile(gl.FRAGMENT_SHADER,source);
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    gl.deleteShader(vertex);gl.deleteShader(fragment);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    return program;
  };
  const program=createProgram(lensFragment),presentation=createProgram(presentationFragment);
  const target=createLensTarget(gl),processed=createLensTarget(gl,{mipmaps:false});
  const push=createLightEffectsUniforms(gl,program);
  const resolution=gl.getUniformLocation(program,'uLensResolution');
  const scene=gl.getUniformLocation(program,'uScene');
  const contour=gl.getUniformLocation(program,'uContour');
  const halo=gl.getUniformLocation(program,'uHalo');
  const image=gl.getUniformLocation(presentation,'uImage');
  const output=gl.getUniformLocation(presentation,'uOutputResolution');
  const dither=gl.getUniformLocation(presentation,'uDither');
  let width=0,height=0,enabled=false,samplingMipmaps=true;
  return {
    begin(settings,w,h){
      enabled=settings.style!=='off'&&settings.intensity>0;
      width=w;height=h;
      gl.useProgram(materialProgram);
      target.bind(w,h);gl.viewport(0,0,w,h);
    },
    end(settings,focus=0,density=1,blur=1){
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target.texture);
      if (samplingMipmaps !== enabled) {
        samplingMipmaps = enabled;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, enabled ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      }
      if(enabled){
        gl.generateMipmap(gl.TEXTURE_2D);
        processed.bind(width,height);
        gl.viewport(0,0,width,height);gl.useProgram(program);
        gl.bindTexture(gl.TEXTURE_2D,target.texture);
        gl.uniform1f(contour,focus);
        gl.uniform2f(halo,density,blur);
        gl.uniform1i(scene,0);gl.uniform2f(resolution,width,height);push(settings);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.useProgram(presentation);
      gl.bindTexture(gl.TEXTURE_2D,enabled?processed.texture:target.texture);
      gl.uniform1i(image,0);gl.uniform1i(dither,enabled?1:0);
      gl.uniform2f(output,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.useProgram(materialProgram);
    },
    dispose(){target.dispose();processed.dispose();gl.deleteProgram(program);gl.deleteProgram(presentation);},
  };
}
