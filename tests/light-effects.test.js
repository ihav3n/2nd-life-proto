import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultLighting, lightEffectPresets, parseLighting, createLightEffectsUniforms, createLensTarget, createLensPass } from '../src/entity/light-effects.js';

test('older presets receive independent disabled lighting defaults', () => {
  const first = parseLighting(undefined);
  assert.deepEqual(first, defaultLighting);
  assert.equal(first.style, 'off');
  first.intensity = 0;
  assert.equal(parseLighting(undefined).intensity, 1);
});

test('every light effect preserves adjustable settings through JSON', () => {
  for (const {id} of lightEffectPresets) {
    for (const intensity of [0,1,2]) {
      const lighting={style:id,intensity,size:1,dispersion:1,rotation:135};
      assert.deepEqual(parseLighting(JSON.parse(JSON.stringify(lighting))),lighting);
    }
  }
});

test('malformed or out-of-range lighting cannot enter the renderer', () => {
  for (const invalid of [null,{},'starburst', {...defaultLighting,style:'unknown'},
    {...defaultLighting,intensity:-1},{...defaultLighting,intensity:Infinity},
    {...defaultLighting,size:1.1},{...defaultLighting,size:.1},
    {...defaultLighting,dispersion:2},{...defaultLighting,rotation:'45'}]) {
    assert.throws(()=>parseLighting(invalid));
  }
});

test('renderers receive disabled, zero-strength and rotated lighting accurately', () => {
  const calls=[];
  const gl={getUniformLocation:(_,name)=>name,uniform4f:(...values)=>calls.push(values),uniform1f:(...values)=>calls.push(values)};
  const upload=createLightEffectsUniforms(gl,{});
  upload(defaultLighting);
  assert.equal(calls[0][1],0);
  upload({...defaultLighting,style:'starburst',intensity:0,rotation:90});
  assert.deepEqual(calls[2],['uLightEffects',1,0,.8,.7]);
  assert.equal(calls[3][1],Math.PI/2);
});

test('circular scattering has its own mode without changing legacy lens encoding', () => {
  const calls=[];
  const gl={getUniformLocation:(_,name)=>name,uniform4f:(...values)=>calls.push(values),uniform1f:()=>{}};
  const upload=createLightEffectsUniforms(gl,{});
  for(const style of ['off','starburst','prismatic','bloom','circular']) upload({...defaultLighting,style,intensity:2});
  assert.deepEqual(calls.map(call=>call[1]),[0,1,2,3,4]);
  assert.deepEqual(parseLighting({style:'circular',intensity:2,size:.8,dispersion:1,rotation:0}),
    {style:'circular',intensity:2,size:.8,dispersion:1,rotation:0});
});

function targetContext({ floating=true,rejectFloat=false,rejectAll=false }={}){
  const allocations=[],deleted=[];
  let format;
  const gl={
    TEXTURE_2D:1,FRAMEBUFFER:2,RGBA16F:3,RGBA8:4,RGBA:5,HALF_FLOAT:6,UNSIGNED_BYTE:7,
    FRAMEBUFFER_COMPLETE:8,COLOR_ATTACHMENT0:9,LINEAR:10,LINEAR_MIPMAP_LINEAR:11,
    TEXTURE_MIN_FILTER:12,TEXTURE_MAG_FILTER:13,TEXTURE_WRAP_S:14,TEXTURE_WRAP_T:15,CLAMP_TO_EDGE:16,
    createTexture:()=>({kind:'texture'}),createFramebuffer:()=>({kind:'framebuffer'}),
    getExtension:()=>floating?{}:null,bindTexture:()=>{},bindFramebuffer:()=>{},texParameteri:()=>{},
    texImage2D:(...args)=>{format=args[2];allocations.push(args);},framebufferTexture2D:()=>{},
    checkFramebufferStatus:()=>rejectAll||(rejectFloat&&format===3)?0:8,
    deleteTexture:value=>deleted.push(value.kind),deleteFramebuffer:value=>deleted.push(value.kind),
  };
  return {gl,allocations,deleted};
}

test('lens gradients retain half-float precision across allocation and resize',()=>{
  const {gl,allocations,deleted}=targetContext();
  const target=createLensTarget(gl);
  target.bind(936,936);target.bind(936,936);target.bind(444,444);
  assert.equal(allocations.length,2,'a stable viewport must not reallocate each frame');
  for(const allocation of allocations){assert.equal(allocation[2],gl.RGBA16F);assert.equal(allocation[7],gl.HALF_FLOAT);}
  assert.deepEqual(allocations.map(args=>args.slice(3,5)),[[936,936],[444,444]]);
  target.dispose();assert.deepEqual(deleted,['texture','framebuffer']);
});

test('unsupported or incomplete float targets safely retain the working 8-bit path',()=>{
  for(const options of [{floating:false},{rejectFloat:true}]){
    const {gl,allocations}=targetContext(options);
    const target=createLensTarget(gl);target.bind(936,936);target.bind(444,444);
    const last=allocations.at(-1);
    assert.equal(last[2],gl.RGBA8);assert.equal(last[7],gl.UNSIGNED_BYTE);
    assert.equal(allocations.filter(args=>args[2]===gl.RGBA16F).length,options.floating===false?0:1);
  }
  const {gl}=targetContext({rejectAll:true});
  assert.throws(()=>createLensTarget(gl).bind(10,10),/framebuffer is incomplete/);
});

test('quantization runs at native display size after capped-resolution float lens processing',()=>{
  const {gl,deleted}=targetContext();
  let program,buffer,viewport,serial=0;
  const draws=[];
  Object.assign(gl,{
    drawingBufferWidth:1248,drawingBufferHeight:1248,
    createShader:()=>({}),shaderSource:()=>{},compileShader:()=>{},getShaderParameter:()=>true,
    createProgram:()=>({id:++serial}),attachShader:()=>{},linkProgram:()=>{},deleteShader:()=>{},getProgramParameter:()=>true,
    useProgram:value=>program=value,createFramebuffer:()=>({kind:'framebuffer',id:++serial}),
    bindFramebuffer:(_,value)=>buffer=value,viewport:(...value)=>viewport=value,
    getUniformLocation:(_,name)=>name,uniform1i:()=>{},uniform2f:()=>{},uniform4f:()=>{},uniform1f:()=>{},
    activeTexture:()=>{},generateMipmap:()=>{},
    drawArrays:()=>draws.push({program,buffer,viewport}),deleteProgram:()=>deleted.push('program'),
  });
  const material={id:'material'},lens=createLensPass(gl,material);
  lens.begin({...defaultLighting,style:'circular'},936,936);gl.drawArrays();lens.end({...defaultLighting,style:'circular'});
  assert.equal(draws.length,3);
  assert.equal(draws[0].program,material);
  assert.deepEqual(draws[0].viewport,[0,0,936,936]);
  assert.deepEqual(draws[1].viewport,[0,0,936,936]);
  assert.notEqual(draws[1].buffer,draws[0].buffer);
  assert.deepEqual(draws[2].viewport,[0,0,1248,1248]);
  assert.equal(draws[2].buffer,null);
  assert.equal(program,material);
  draws.length=0;
  lens.begin(defaultLighting,444,444);gl.drawArrays();lens.end(defaultLighting);
  assert.equal(draws.length,2,'off bypasses optical processing but retains native presentation');
  lens.dispose();
  assert.equal(deleted.filter(value=>value==='texture').length,2);
  assert.equal(deleted.filter(value=>value==='framebuffer').length,2);
  assert.equal(deleted.filter(value=>value==='program').length,2);
});
