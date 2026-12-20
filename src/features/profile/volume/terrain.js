import { createHeatField, heatColor } from './heat-field.js';
export { axis, step } from './heat-field.js';

function smoothStep(x) {
  const t = Math.max(0, Math.min(1, x));
  return t*t*(3-2*t);
}

// Bake the same field for the light scattered between grains in close-up.
const lightSize = 192;
function makeLightField(sample) {
  const field = new Float32Array(lightSize * lightSize * 3);
  for (let row=0; row<lightSize; row++) {
    const y = row / (lightSize-1) * 2 - 1;
    for (let column=0; column<lightSize; column++) {
      const x = column / (lightSize-1) * 2 - 1;
      field.set(heatColor(sample(x,y)), (row*lightSize+column)*3);
    }
  }
  return field;
}

// Project the six heat sources into a relief of fine luminous grains. The same
// orthographic camera projects the base grid, the particles and the hit targets.
export function createTerrain(axes, { transparent = false } = {}) {
  const { peak, sample, summit, radius } = createHeatField(axes);
  let lighting;
  let seed = 2137;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const points = [];
  // Stack a fine grain surface over a diffuse layer and horizontal contours.
  for (let n = 0; n < 78000; n++) {
    const x = random()*2-1, y = random()*2-1;
    const edge = Math.max(Math.abs(x)*1.1547,Math.abs(y)+Math.abs(x)*.57735);
    if (edge > .98) continue;
    // Fold the slopes while keeping the six measured points fixed.
    const fold = smoothStep(Math.abs(Math.hypot(x,y)-radius)/.22);
    const tx = x + fold*(.047*Math.sin(8*y+4*x) + .026*Math.sin(14*y-5*x));
    const ty = y + fold*.05*Math.cos(8*x-4*y);
    const heat = sample(tx,ty);
    const filament = Math.sin(x*9+y*5)*Math.sin(y*6-3*x);
    const skin = summit(heat) + .09*filament*fold;
    const depth = random() ** 3;
    const z = skin - depth * (.2+.35*heat);
    const cut = n%4 === 0;
    const height = cut ? Math.round(z*19)/19 : z;
    const opacity = Math.min(1, (.98-edge)*6) * (.36 + random()**3 * 1.6) * (1-.6*depth);
    const intensity = opacity * (.65 + 3.3*heat**3 + (cut ? .14 : 0));
    const phase = x*4 + y*3 + filament;
    const [r,g,b] = heatColor(heat);
    points.push(x,y,height,intensity,Math.sin(phase)*fold,Math.cos(phase)*fold,r,g,b);
  }
  const grains = Float32Array.from(points);
  const soft = document.createElement('canvas');
  const blur = soft.getContext('2d',{alpha:transparent});
  const layer = document.createElement('canvas');
  const ink = layer.getContext('2d',{alpha:transparent});
  let image, pixels, glow, density, scratch;
  // Separable box filters give each point a continuous falloff on both renderers.
  function smooth(input, output, width, height, stride, row, r) {
    const k = 1/(r*2+1);
    for (let y=0;y<height;y++) {
      let red=0,green=0,blue=0;
      for(let x=-r;x<width;x++) {
        const i = y*row+x*stride, a=i+r*stride,b=i-(r+1)*stride;
        if(x+r<width) {red+=input[a];green+=input[a+1];blue+=input[a+2];}
        if(x>r) {red-=input[b];green-=input[b+1];blue-=input[b+2];}
        if(x>=0) {output[i]=red*k;output[i+1]=green*k;output[i+2]=blue*k;}
      }
    }
  }
  function draw(ctx, camera, time) {
    const {c,s,tilt,lift,scale,cx,cy,w,h,zoom,near} = camera;
    const d = Math.min(1.75, 560/w);
    const width = Math.round(w*d), height = Math.round(h*d);
    if (layer.width !== width || layer.height !== height) {
      layer.width = width; layer.height = height;
      soft.width = Math.ceil(width/5);
      soft.height = Math.ceil(height/5);
      glow = blur.createImageData(soft.width,soft.height);
      density = new Float32Array(glow.data.length);
      scratch = new Float32Array(glow.data.length);
      image = ink.createImageData(width,height);
      pixels = image.data;
    }
    pixels.fill(0);
    density.fill(0);
    const sw=soft.width,sh=soft.height;
    const wave = Math.sin(time)*.042, ripple = Math.cos(time)*.042;
    const strength = Math.min(1.45, .58*scale/140);
    const unit = scale*d, ox = cx*d, oy = cy*d;
    for (let i=0; i<grains.length; i+=9) {
      const x = grains[i], y = grains[i+1];
      const z = grains[i+2] + wave*grains[i+4] + ripple*grains[i+5];
      const lateral = c*x-s*y;
      const facing = s*x+c*y;
      const vertical = facing*tilt - z*lift;
      const u = (ox + lateral*unit) | 0;
      const v = (oy + vertical*unit) | 0;
      if (u<0 || v<0 || u>=width || v>=height) continue;
      const j = (v*width+u)*4;
      pixels[j+3] = 255;
      // As the camera moves in, keep the selected crest in the foreground.
      const exposure = zoom ? 1 - zoom * .78 * smoothStep((.39-facing+Math.abs(lateral)*.94)/.75) : 1;
      // Colour travels with the grain. Only brightness responds to the camera.
      const power = grains[i+3]*exposure;
      const r=grains[i+6]*power, g=grains[i+7]*power, b=grains[i+8]*power;
      const light = strength*(.92+.3*facing);
      const q = (((v/5)|0)*sw+((u/5)|0))*4;
      density[q]+=r;
      density[q+1]+=g;
      density[q+2]+=b;
      pixels[j] += r*light;
      pixels[j+1] += g*light;
      pixels[j+2] += b*light;
    }
    ink.putImageData(image,0,0);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const stride = sw*4;
    smooth(density,scratch,sw,sh,4,stride,2);
    smooth(scratch,density,sh,sw,stride,4,2);
    smooth(density,scratch,sw,sh,4,stride,2);
    smooth(scratch,density,sh,sw,stride,4,2);
    const gain = (unit/255)**2*.26;
    for (let j=0; j<density.length; j+=4) {
      const norm=gain/(1+.0036*gain*Math.max(density[j],density[j+1],density[j+2]));
      glow.data[j]=density[j]*norm;
      glow.data[j+1]=density[j+1]*norm;
      glow.data[j+2]=density[j+2]*norm;
      // Keep the same additive light over black without painting a black
      // rectangle over the moving artwork behind a transparent preview.
      const alpha = transparent ? Math.max(glow.data[j],glow.data[j+1],glow.data[j+2]) : 255;
      glow.data[j+3]=alpha;
      if (alpha && alpha < 255) {
        for (let k=0; k<3; k++) glow.data[j+k] *= 255/alpha;
      }
    }
    // Inside the cloud the grains are far apart. Scatter the same light
    // between them, then let the projected density take over as we leave.
    if (near > 0) {
      lighting ??= makeLightField(sample);
      const haze = .89*smoothStep(near);
      for (let y=0; y<sh; y++) {
        const facing = ((y+.5)*h/sh-cy)/(scale*tilt);
        for (let x=0; x<sw; x++) {
          const lateral = ((x+.5)*w/sw-cx)/scale;
          const dx = c*lateral+s*facing;
          const dy = c*facing-s*lateral;
          const col = Math.max(0,Math.min(lightSize-1, ((dx+1)*(lightSize-1)*.5)|0));
          const row = Math.max(0,Math.min(lightSize-1, ((dy+1)*(lightSize-1)*.5)|0));
          const tint = (row*lightSize+col)*3;
          const energy = .92*haze;
          const j = (y*sw+x)*4;
          for (let k=0; k<3; k++) {
            glow.data[j+k] = glow.data[j+k]*(1-haze) + energy*lighting[tint+k];
          }
        }
      }
    }
    blur.putImageData(glow,0,0);
    ctx.globalAlpha = camera.fill ?? 1;
    ctx.drawImage(soft,0,0,w,h);
    ctx.globalAlpha *= .32;
    ctx.drawImage(layer,0,0,w,h);
    ctx.restore();
    return soft;
  }
  return {peak, draw};
}
